const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlAlertRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async listForUser(userId, status) {
    const conditions = ['pa.user_id = ?'];
    const params = [userId];

    if (status) {
      conditions.push('pa.status = ?');
      params.push(status);
    }

    const [rows] = await this.uow.getRunner().query(
      `SELECT
        pa.id,
        pa.user_id,
        pa.product_id,
        p.name AS product_name,
        p.brand,
        p.model_number,
        p.variant_label,
        pa.target_price_paise,
        pa.currency,
        pa.status,
        pa.check_interval_minutes,
        pa.next_check_at,
        pa.last_checked_at,
        pa.last_triggered_price_paise,
        pa.last_triggered_at,
        pa.created_at,
        pa.updated_at,
        (
          SELECT pl.price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS current_lowest_price_paise
       FROM price_alerts pa
       JOIN products p ON p.id = pa.product_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY pa.created_at DESC`,
      params,
    );

    return rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      productName: row.product_name,
      brand: row.brand,
      modelNumber: row.model_number,
      variantLabel: row.variant_label,
      targetPricePaise: Number(row.target_price_paise),
      currentLowestPricePaise:
        row.current_lowest_price_paise !== null ? Number(row.current_lowest_price_paise) : null,
      currency: row.currency,
      status: row.status,
      checkIntervalMinutes: row.check_interval_minutes,
      nextCheckAt: toIsoUtc(row.next_check_at),
      lastCheckedAt: toIsoUtc(row.last_checked_at),
      lastTriggeredPricePaise:
        row.last_triggered_price_paise !== null ? Number(row.last_triggered_price_paise) : null,
      lastTriggeredAt: toIsoUtc(row.last_triggered_at),
      createdAt: toIsoUtc(row.created_at),
      updatedAt: toIsoUtc(row.updated_at),
    }));
  }

  async findByIdForUser(userId, alertId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, user_id, product_id, target_price_paise, currency, status,
              check_interval_minutes, next_check_at, last_checked_at,
              last_triggered_price_paise, last_triggered_at, created_at, updated_at
       FROM price_alerts
       WHERE id = ? AND user_id = ?`,
      [alertId, userId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      userId: row.user_id,
      productId: row.product_id,
      targetPricePaise: Number(row.target_price_paise),
      currency: row.currency,
      status: row.status,
      checkIntervalMinutes: row.check_interval_minutes,
      nextCheckAt: toIsoUtc(row.next_check_at),
      lastCheckedAt: toIsoUtc(row.last_checked_at),
      lastTriggeredPricePaise:
        row.last_triggered_price_paise !== null ? Number(row.last_triggered_price_paise) : null,
      lastTriggeredAt: toIsoUtc(row.last_triggered_at),
      createdAt: toIsoUtc(row.created_at),
      updatedAt: toIsoUtc(row.updated_at),
    };
  }

  async create({ userId, productId, targetPricePaise, checkIntervalMinutes = 15 }) {
    const now = toMysqlDate();
    const nextCheckAt = new Date(Date.now() + checkIntervalMinutes * 60_000);
    const [res] = await this.uow.getRunner().query(
      `INSERT INTO price_alerts (
        user_id, product_id, target_price_paise, currency, status,
        check_interval_minutes, next_check_at, created_at, updated_at
      )
      VALUES (?, ?, ?, 'INR', 'active', ?, ?, ?, ?)`,
      [userId, productId, targetPricePaise, checkIntervalMinutes, nextCheckAt, now, now],
    );

    return this.findByIdForUser(userId, Number(res.insertId));
  }

  async update(userId, alertId, patch) {
    const updates = [];
    const params = [];

    if (patch.targetPricePaise !== undefined) {
      updates.push('target_price_paise = ?');
      params.push(patch.targetPricePaise);
    }
    if (patch.status !== undefined) {
      updates.push('status = ?');
      params.push(patch.status);
    }
    if (patch.checkIntervalMinutes !== undefined) {
      updates.push('check_interval_minutes = ?');
      params.push(patch.checkIntervalMinutes);
      updates.push('next_check_at = ?');
      params.push(new Date(Date.now() + patch.checkIntervalMinutes * 60_000));
    }

    if (updates.length === 0) {
      return this.findByIdForUser(userId, alertId);
    }

    updates.push('updated_at = ?');
    params.push(toMysqlDate(), alertId, userId);

    const [res] = await this.uow
      .getRunner()
      .query(`UPDATE price_alerts SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`, params);

    if (res.affectedRows === 0) return null;
    return this.findByIdForUser(userId, alertId);
  }

  async delete(userId, alertId) {
    const [res] = await this.uow
      .getRunner()
      .query('DELETE FROM price_alerts WHERE id = ? AND user_id = ?', [alertId, userId]);
    return res.affectedRows > 0;
  }

  async listDueAlerts(currentDate = new Date()) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT DISTINCT pa.product_id
       FROM price_alerts pa
       WHERE pa.status != 'paused' AND pa.next_check_at <= ?`,
      [toMysqlDate(currentDate)],
    );
    return rows.map((r) => r.product_id);
  }

  async listActiveOrTriggeredForProduct(productId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, user_id, product_id, target_price_paise, status,
              check_interval_minutes, last_triggered_price_paise, last_triggered_at
       FROM price_alerts
       WHERE product_id = ? AND status IN ('active', 'triggered')`,
      [productId],
    );
    return rows.map((r) => ({
      ...r,
      target_price_paise: Number(r.target_price_paise),
      last_triggered_price_paise:
        r.last_triggered_price_paise !== null ? Number(r.last_triggered_price_paise) : null,
    }));
  }

  async markTriggered(alertId, pricePaise, triggeredAt) {
    const dt = toMysqlDate(triggeredAt);
    await this.uow.getRunner().query(
      `UPDATE price_alerts
       SET status = 'triggered',
           last_triggered_price_paise = ?,
           last_triggered_at = ?,
           updated_at = ?
       WHERE id = ?`,
      [pricePaise, dt, dt, alertId],
    );
  }

  async rearm(alertId, updatedAt) {
    await this.uow.getRunner().query(
      `UPDATE price_alerts
       SET status = 'active',
           updated_at = ?
       WHERE id = ?`,
      [toMysqlDate(updatedAt), alertId],
    );
  }

  async advanceCheckScheduleForProduct(productId, checkedAt) {
    const dt = toMysqlDate(checkedAt);
    await this.uow.getRunner().query(
      `UPDATE price_alerts
       SET last_checked_at = ?,
           next_check_at = DATE_ADD(?, INTERVAL check_interval_minutes MINUTE),
           updated_at = ?
       WHERE product_id = ? AND status != 'paused'`,
      [dt, dt, dt, productId],
    );
  }
}

module.exports = {
  MysqlAlertRepository,
};
