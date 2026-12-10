const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlPriceHistoryRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async listForProduct(options) {
    const conditions = ['ph.product_id = ?'];
    const params = [options.productId];

    if (options.sinceIsoUtc) {
      conditions.push('ph.recorded_at >= ?');
      params.push(toMysqlDate(options.sinceIsoUtc));
    }

    if (options.retailerId !== undefined) {
      conditions.push('ph.retailer_id = ?');
      params.push(options.retailerId);
    }

    if (options.verifiedOnly) {
      conditions.push("ph.data_source = 'verified_api'");
    }

    const [rows] = await this.uow.getRunner().query(
      `SELECT
        ph.id,
        ph.product_id,
        ph.retailer_id,
        r.name AS retailer_name,
        ph.listing_id,
        ph.price_paise,
        ph.original_price_paise,
        ph.currency,
        ph.availability,
        ph.data_source,
        ph.recorded_at
       FROM price_history ph
       JOIN retailers r ON r.id = ph.retailer_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY ph.recorded_at ASC, ph.id ASC`,
      params,
    );

    return rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      retailerId: row.retailer_id,
      retailerName: row.retailer_name,
      listingId: row.listing_id,
      pricePaise: Number(row.price_paise),
      originalPricePaise: Number(row.original_price_paise),
      currency: row.currency,
      availability: row.availability,
      dataSource: row.data_source,
      recordedAt: toIsoUtc(row.recorded_at),
    }));
  }

  async insertObservation(input) {
    const [res] = await this.uow.getRunner().query(
      `INSERT INTO price_history (
        product_id, retailer_id, listing_id,
        price_paise, original_price_paise, currency,
        availability, data_source, recorded_at
      )
      VALUES (?, ?, ?, ?, ?, 'INR', ?, ?, ?)`,
      [
        input.productId,
        input.retailerId,
        input.listingId,
        input.pricePaise,
        input.originalPricePaise,
        input.availability,
        input.dataSource,
        toMysqlDate(input.recordedAt),
      ],
    );

    return Number(res.insertId);
  }
}

module.exports = {
  MysqlPriceHistoryRepository,
};
