const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlNotificationRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async insertIfUnique({
    userId,
    alertId,
    productId,
    retailerId,
    priceHistoryId,
    previousPricePaise,
    currentPricePaise,
    title,
    message,
    eventKey,
    createdAt = new Date(),
  }) {
    const [res] = await this.uow.getRunner().query(
      `INSERT IGNORE INTO notifications (
        user_id, alert_id, product_id, retailer_id, price_history_id,
        previous_price_paise, current_price_paise, currency,
        title, message, is_read, event_key, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?, 0, ?, ?)`,
      [
        userId,
        alertId,
        productId,
        retailerId,
        priceHistoryId,
        previousPricePaise,
        currentPricePaise,
        title,
        message,
        eventKey,
        toMysqlDate(createdAt),
      ],
    );

    return res.affectedRows > 0 ? Number(res.insertId) : null;
  }

  async listForUser({ userId, unreadOnly = false, page = 1, limit = 20 }) {
    const conditions = ['n.user_id = ?'];
    const params = [userId];

    if (unreadOnly) {
      conditions.push('n.is_read = 0');
    }

    const where = conditions.join(' AND ');
    const [countRows] = await this.uow
      .getRunner()
      .query(`SELECT COUNT(*) AS total FROM notifications n WHERE ${where}`, params);
    const total = Number(countRows[0].total);

    const [unreadRows] = await this.uow
      .getRunner()
      .query('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [
        userId,
      ]);
    const unreadCount = Number(unreadRows[0].unread);

    const offset = (page - 1) * limit;
    const [rows] = await this.uow.getRunner().query(
      `SELECT
        n.id,
        n.alert_id,
        n.product_id,
        p.name AS product_name,
        p.model_number,
        p.variant_label,
        n.retailer_id,
        r.name AS retailer_name,
        n.previous_price_paise,
        n.current_price_paise,
        n.currency,
        n.title,
        n.message,
        n.is_read,
        n.read_at,
        n.event_key,
        n.created_at
       FROM notifications n
       JOIN products p ON p.id = n.product_id
       JOIN retailers r ON r.id = n.retailer_id
       WHERE ${where}
       ORDER BY n.is_read ASC, n.created_at DESC, n.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return {
      items: rows.map((row) => ({
        id: row.id,
        alertId: row.alert_id,
        productId: row.product_id,
        productName: row.product_name,
        modelNumber: row.model_number,
        variantLabel: row.variant_label,
        retailerId: row.retailer_id,
        retailerName: row.retailer_name,
        previousPricePaise: Number(row.previous_price_paise),
        currentPricePaise: Number(row.current_price_paise),
        currency: row.currency,
        title: row.title,
        message: row.message,
        isRead: row.is_read === 1,
        readAt: toIsoUtc(row.read_at),
        eventKey: row.event_key,
        createdAt: toIsoUtc(row.created_at),
      })),
      unreadCount,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async markRead(userId, notificationId) {
    const readAt = toMysqlDate();
    const [res] = await this.uow.getRunner().query(
      `UPDATE notifications
       SET is_read = 1, read_at = COALESCE(read_at, ?)
       WHERE id = ? AND user_id = ?`,
      [readAt, notificationId, userId],
    );

    if (res.affectedRows === 0) return null;
    return { id: notificationId, isRead: true, readAt: readAt.toISOString() };
  }

  async markAllRead(userId) {
    const readAt = toMysqlDate();
    const [res] = await this.uow.getRunner().query(
      `UPDATE notifications
       SET is_read = 1, read_at = COALESCE(read_at, ?)
       WHERE user_id = ? AND is_read = 0`,
      [readAt, userId],
    );

    return res.affectedRows;
  }
}

module.exports = {
  MysqlNotificationRepository,
};
