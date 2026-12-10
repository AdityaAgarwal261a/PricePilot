const { toMysqlDate } = require('../utils/moneyAndTime');

class PriceObservationService {
  constructor({ unitOfWork, historyRepo, alertService, monitoringLogRepo }) {
    this.unitOfWork = unitOfWork;
    this.historyRepo = historyRepo;
    this.alertService = alertService;
    this.monitoringLogRepo = monitoringLogRepo;
  }

  /**
   * Records one or more retailer observations for a tracked product inside a single
   * atomic MySQL transaction: history insert -> listing upsert -> log append -> alert evaluation.
   */
  async recordObservations({ productId, observations, actorUserId = null }) {
    const observedAt = toMysqlDate();

    return this.unitOfWork.runInTransaction(async () => {
      const runner = this.unitOfWork.getRunner();

      const [prodRows] = await runner.query(
        'SELECT id, name FROM products WHERE id = ? AND is_active = 1',
        [productId],
      );
      const product = prodRows[0];
      if (!product) {
        return null;
      }

      const [prevLowestRows] = await runner.query(
        `SELECT price_paise
         FROM product_listings
         WHERE product_id = ? AND is_active = 1 AND availability != 'out_of_stock'
         ORDER BY price_paise ASC
         LIMIT 1`,
        [productId],
      );
      const previousLowestPricePaise =
        prevLowestRows[0] !== undefined ? Number(prevLowestRows[0].price_paise) : null;

      const insertedHistoryIds = [];

      for (const obs of observations) {
        let retailer = null;
        if (obs.retailerId) {
          const [rRows] = await runner.query('SELECT id, name FROM retailers WHERE id = ?', [
            obs.retailerId,
          ]);
          retailer = rRows[0] ?? null;
        } else if (obs.retailerSlug) {
          await runner.query(
            `INSERT IGNORE INTO retailers (name, slug, website_url, adapter_key)
             VALUES (?, ?, 'https://example.invalid', ?)`,
            [obs.retailerName || obs.retailerSlug, obs.retailerSlug, obs.retailerSlug],
          );
          const [rRows] = await runner.query('SELECT id, name FROM retailers WHERE slug = ?', [
            obs.retailerSlug,
          ]);
          retailer = rRows[0] ?? null;
        }

        if (!retailer) continue;

        const [existingRows] = await runner.query(
          'SELECT id, price_paise FROM product_listings WHERE product_id = ? AND retailer_id = ?',
          [productId, retailer.id],
        );
        const existingListing = existingRows[0];
        const oldPricePaise = existingListing ? Number(existingListing.price_paise) : null;
        const originalPricePaise =
          obs.originalPricePaise && obs.originalPricePaise >= obs.pricePaise
            ? obs.originalPricePaise
            : obs.pricePaise;
        const availability = obs.availability || 'in_stock';
        const dataSource = obs.dataSource === 'verified_api' ? 'verified_api' : 'sample';

        await runner.query(
          `INSERT INTO product_listings (
            product_id, retailer_id, retailer_sku, seller_name,
            price_paise, original_price_paise, currency, availability,
            product_url, data_source, last_checked_at, updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            price_paise = VALUES(price_paise),
            original_price_paise = VALUES(original_price_paise),
            availability = VALUES(availability),
            product_url = VALUES(product_url),
            data_source = VALUES(data_source),
            last_checked_at = VALUES(last_checked_at),
            updated_at = VALUES(updated_at)`,
          [
            productId,
            retailer.id,
            obs.retailerSku ?? null,
            obs.sellerName || retailer.name,
            obs.pricePaise,
            originalPricePaise,
            availability,
            obs.productUrl || 'https://example.invalid',
            dataSource,
            observedAt,
            observedAt,
          ],
        );

        const [savedRows] = await runner.query(
          'SELECT id FROM product_listings WHERE product_id = ? AND retailer_id = ?',
          [productId, retailer.id],
        );
        const savedListingId = savedRows[0].id;

        const historyId = await this.historyRepo.insertObservation({
          productId,
          retailerId: retailer.id,
          listingId: savedListingId,
          pricePaise: obs.pricePaise,
          originalPricePaise,
          availability,
          dataSource,
          recordedAt: observedAt,
        });
        insertedHistoryIds.push({
          historyId,
          retailerId: retailer.id,
          retailerName: retailer.name,
          pricePaise: obs.pricePaise,
          availability,
          dataSource,
        });

        let eventType = 'PRICE_CHECKED';
        if (oldPricePaise !== null && obs.pricePaise < oldPricePaise) {
          eventType = 'PRICE_DROPPED';
        } else if (oldPricePaise !== null && obs.pricePaise > oldPricePaise) {
          eventType = 'PRICE_INCREASED';
        }

        await this.monitoringLogRepo.appendLog({
          userId: actorUserId,
          productId,
          retailerId: retailer.id,
          eventType,
          previousPricePaise: oldPricePaise,
          currentPricePaise: obs.pricePaise,
          message:
            eventType === 'PRICE_DROPPED'
              ? `${retailer.name} price dropped from ₹${Math.round(oldPricePaise / 100)} to ₹${Math.round(obs.pricePaise / 100)}.`
              : eventType === 'PRICE_INCREASED'
                ? `${retailer.name} price increased from ₹${Math.round(oldPricePaise / 100)} to ₹${Math.round(obs.pricePaise / 100)}.`
                : `Checked ${retailer.name}: unchanged at ₹${Math.round(obs.pricePaise / 100)}.`,
          dataSource,
          createdAt: observedAt,
        });
      }

      const [lowestRows] = await runner.query(
        `SELECT pl.retailer_id, r.name AS retailer_name, pl.price_paise, pl.data_source
         FROM product_listings pl
         JOIN retailers r ON r.id = pl.retailer_id
         WHERE pl.product_id = ? AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
         ORDER BY pl.price_paise ASC
         LIMIT 1`,
        [productId],
      );
      const lowestListing = lowestRows[0];

      let lowestInStock = null;
      if (lowestListing) {
        const [latestObsRows] = await runner.query(
          `SELECT id FROM price_history
           WHERE product_id = ? AND retailer_id = ?
           ORDER BY recorded_at DESC, id DESC
           LIMIT 1`,
          [productId, lowestListing.retailer_id],
        );

        if (latestObsRows[0]) {
          lowestInStock = {
            retailerId: lowestListing.retailer_id,
            retailerName: lowestListing.retailer_name,
            pricePaise: Number(lowestListing.price_paise),
            obsId: latestObsRows[0].id,
            dataSource: lowestListing.data_source,
          };
        }
      }

      const evalResult = await this.alertService.evaluateProductAlerts({
        productId,
        productName: product.name,
        lowestInStock,
        previousLowestPricePaise,
        evaluatedAt: observedAt,
      });

      return {
        productId,
        priceHistoryId: insertedHistoryIds[0]?.historyId ?? null,
        observationsRecorded: insertedHistoryIds.length,
        triggeredAlertIds: evalResult.triggeredAlertIds,
        rearmedAlertIds: evalResult.rearmedAlertIds,
        notificationsCreated: evalResult.notificationsCreated,
      };
    });
  }
}

module.exports = {
  PriceObservationService,
};
