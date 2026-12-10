const { buildVariantKey, toMysqlDate } = require('../utils/moneyAndTime');

class TrackService {
  constructor({ unitOfWork, historyRepo, monitoringLogRepo }) {
    this.unitOfWork = unitOfWork;
    this.historyRepo = historyRepo;
    this.monitoringLogRepo = monitoringLogRepo;
  }

  /**
   * Saves an ephemeral searched/custom product into MySQL ONLY when the user
   * explicitly starts tracking it with a target price & check timer.
   */
  async trackProduct({
    userId,
    product,
    listings,
    targetPricePaise,
    checkIntervalMinutes = 15,
    addToWishlist = true,
  }) {
    const now = toMysqlDate();
    const nextCheckAt = new Date(Date.now() + checkIntervalMinutes * 60_000);

    return this.unitOfWork.runInTransaction(async () => {
      const runner = this.unitOfWork.getRunner();

      const [catRows] = await runner.query('SELECT id FROM categories WHERE slug = ?', [
        product.categorySlug,
      ]);
      let categoryId = catRows[0]?.id;
      if (!categoryId) {
        const [fallbackRows] = await runner.query(
          'SELECT id FROM categories ORDER BY id ASC LIMIT 1',
        );
        categoryId = fallbackRows[0]?.id;
      }
      if (!categoryId) {
        throw new Error('No categories available in database. Run migrations/reference seed first.');
      }

      const variantKey =
        product.variantKey ||
        buildVariantKey({
          ramGb: product.ramGb,
          storageGb: product.storageGb,
          screenSizeInches: product.screenSizeInches,
          color: product.color,
          extra: product.variantLabel,
        });

      const dataSource = product.dataSource === 'verified_api' ? 'verified_api' : 'sample';

      await runner.query(
        `INSERT INTO products (
          category_id, name, brand, model_number, mpn,
          ram_gb, storage_gb, screen_size_inches, color,
          variant_label, variant_key, specifications_json,
          image_url, description, is_trending, data_source, created_at, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          specifications_json = VALUES(specifications_json),
          image_url = VALUES(image_url),
          updated_at = VALUES(updated_at)`,
        [
          categoryId,
          product.name,
          product.brand,
          product.modelNumber,
          product.mpn ?? null,
          product.ramGb ?? null,
          product.storageGb ?? null,
          product.screenSizeInches ?? null,
          product.color ?? null,
          product.variantLabel || 'Standard',
          variantKey,
          JSON.stringify(product.specifications || {}),
          product.imageUrl || '/images/laptop-lenovo-16.png',
          product.description || product.name,
          dataSource,
          now,
          now,
        ],
      );

      const [prodRows] = await runner.query(
        'SELECT id FROM products WHERE brand = ? AND model_number = ? AND variant_key = ?',
        [product.brand, product.modelNumber, variantKey],
      );
      const productId = prodRows[0].id;

      let lowestInStock = null;

      for (const item of listings) {
        const slug = item.retailerSlug || 'web_merchant';
        const name = item.retailerName || slug;

        await runner.query(
          `INSERT IGNORE INTO retailers (name, slug, website_url, adapter_key)
           VALUES (?, ?, 'https://example.invalid', ?)`,
          [name, slug, slug],
        );

        const [retRows] = await runner.query('SELECT id, name FROM retailers WHERE slug = ?', [slug]);
        const retailer = retRows[0];

        const listingSource = item.dataSource === 'verified_api' ? 'verified_api' : 'sample';
        const availability = item.availability || 'in_stock';
        const originalPrice =
          item.originalPricePaise && item.originalPricePaise >= item.pricePaise
            ? item.originalPricePaise
            : item.pricePaise;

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
            item.retailerSku ?? null,
            item.sellerName || retailer.name,
            item.pricePaise,
            originalPrice,
            availability,
            item.productUrl || 'https://example.invalid',
            listingSource,
            now,
            now,
          ],
        );

        const [listingRows] = await runner.query(
          'SELECT id FROM product_listings WHERE product_id = ? AND retailer_id = ?',
          [productId, retailer.id],
        );
        const listingId = listingRows[0].id;

        const obsId = await this.historyRepo.insertObservation({
          productId,
          retailerId: retailer.id,
          listingId,
          pricePaise: item.pricePaise,
          originalPricePaise: originalPrice,
          availability,
          dataSource: listingSource,
          recordedAt: now,
        });

        if (
          availability !== 'out_of_stock' &&
          (!lowestInStock || item.pricePaise < lowestInStock.pricePaise)
        ) {
          lowestInStock = {
            retailerId: retailer.id,
            retailerName: retailer.name,
            pricePaise: item.pricePaise,
            obsId,
            dataSource: listingSource,
          };
        }
      }

      if (addToWishlist) {
        await runner.query(
          `INSERT IGNORE INTO wishlists (user_id, product_id, created_at, updated_at)
           VALUES (?, ?, ?, ?)`,
          [userId, productId, now, now],
        );
      }

      const [alertRes] = await runner.query(
        `INSERT INTO price_alerts (
          user_id, product_id, target_price_paise, currency,
          status, check_interval_minutes, next_check_at, last_checked_at,
          created_at, updated_at
        )
        VALUES (?, ?, ?, 'INR', 'active', ?, ?, ?, ?, ?)`,
        [userId, productId, targetPricePaise, checkIntervalMinutes, nextCheckAt, now, now, now],
      );
      const alertId = Number(alertRes.insertId);

      await this.monitoringLogRepo.appendLog({
        userId,
        productId,
        retailerId: lowestInStock?.retailerId ?? null,
        alertId,
        eventType: 'TRACKING_STARTED',
        previousPricePaise: null,
        currentPricePaise: lowestInStock?.pricePaise ?? null,
        message: `Started tracking ${product.name} (${product.variantLabel || 'Standard'}) every ${checkIntervalMinutes}m. Target: ₹${Math.round(targetPricePaise / 100)}.`,
        dataSource,
        createdAt: now,
      });

      return {
        productId,
        alertId,
        targetPricePaise,
        checkIntervalMinutes,
        nextCheckAt: nextCheckAt.toISOString(),
        currentLowestPricePaise: lowestInStock?.pricePaise ?? null,
      };
    });
  }
}

module.exports = {
  TrackService,
};
