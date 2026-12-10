const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlMonitoringLogRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async appendLog({
    userId = null,
    productId,
    retailerId = null,
    alertId = null,
    eventType,
    previousPricePaise = null,
    currentPricePaise = null,
    message,
    dataSource = 'sample',
    createdAt = new Date(),
  }) {
    const [res] = await this.uow.getRunner().query(
      `INSERT INTO monitoring_logs (
        user_id, product_id, retailer_id, alert_id,
        event_type, previous_price_paise, current_price_paise,
        currency, message, data_source, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, ?)`,
      [
        userId,
        productId,
        retailerId,
        alertId,
        eventType,
        previousPricePaise,
        currentPricePaise,
        message,
        dataSource,
        toMysqlDate(createdAt),
      ],
    );

    return Number(res.insertId);
  }

  async listForUser({ userId, productId, eventType, page = 1, limit = 30 }) {
    const conditions = ['(ml.user_id = ? OR ml.user_id IS NULL)'];
    const params = [userId];

    if (productId !== undefined) {
      conditions.push('ml.product_id = ?');
      params.push(productId);
    }

    if (eventType) {
      conditions.push('ml.event_type = ?');
      params.push(eventType);
    }

    const whereClause = conditions.join(' AND ');
    const [countRows] = await this.uow
      .getRunner()
      .query(`SELECT COUNT(*) AS total FROM monitoring_logs ml WHERE ${whereClause}`, params);
    const total = Number(countRows[0].total);

    const offset = (page - 1) * limit;
    const [rows] = await this.uow.getRunner().query(
      `SELECT
        ml.id,
        ml.user_id,
        ml.product_id,
        p.name AS product_name,
        p.model_number,
        ml.retailer_id,
        r.name AS retailer_name,
        ml.alert_id,
        ml.event_type,
        ml.previous_price_paise,
        ml.current_price_paise,
        ml.currency,
        ml.message,
        ml.data_source,
        ml.created_at
       FROM monitoring_logs ml
       JOIN products p ON p.id = ml.product_id
       LEFT JOIN retailers r ON r.id = ml.retailer_id
       WHERE ${whereClause}
       ORDER BY ml.created_at DESC, ml.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      items: rows.map((row) => ({
        id: row.id,
        productId: row.product_id,
        productName: row.product_name,
        modelNumber: row.model_number,
        retailerId: row.retailer_id,
        retailerName: row.retailer_name,
        alertId: row.alert_id,
        eventType: row.event_type,
        previousPricePaise:
          row.previous_price_paise !== null ? Number(row.previous_price_paise) : null,
        currentPricePaise:
          row.current_price_paise !== null ? Number(row.current_price_paise) : null,
        currency: row.currency,
        message: row.message,
        dataSource: row.data_source,
        createdAt: toIsoUtc(row.created_at),
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }
}

module.exports = {
  MysqlMonitoringLogRepository,
};
