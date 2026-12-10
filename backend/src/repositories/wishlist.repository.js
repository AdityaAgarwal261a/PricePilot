const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlWishlistRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async listForUser(userId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT
        w.id AS wishlist_item_id,
        w.product_id,
        w.created_at AS added_at,
        p.name,
        p.brand,
        p.model_number,
        p.variant_label,
        p.image_url,
        p.data_source,
        (
          SELECT pl.price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_price_paise,
        (
          SELECT r.name
          FROM product_listings pl
          JOIN retailers r ON r.id = pl.retailer_id
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_retailer_name,
        (
          SELECT pa.id
          FROM price_alerts pa
          WHERE pa.product_id = p.id AND pa.user_id = w.user_id AND pa.status != 'paused'
          ORDER BY pa.created_at DESC
          LIMIT 1
        ) AS alert_id,
        (
          SELECT pa.target_price_paise
          FROM price_alerts pa
          WHERE pa.product_id = p.id AND pa.user_id = w.user_id AND pa.status != 'paused'
          ORDER BY pa.created_at DESC
          LIMIT 1
        ) AS alert_target_paise,
        (
          SELECT pa.status
          FROM price_alerts pa
          WHERE pa.product_id = p.id AND pa.user_id = w.user_id AND pa.status != 'paused'
          ORDER BY pa.created_at DESC
          LIMIT 1
        ) AS alert_status
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       WHERE w.user_id = ? AND p.is_active = 1
       ORDER BY w.created_at DESC`,
      [userId],
    );

    return rows.map((row) => ({
      wishlistItemId: row.wishlist_item_id,
      productId: row.product_id,
      name: row.name,
      brand: row.brand,
      modelNumber: row.model_number,
      variantLabel: row.variant_label,
      imageUrl: row.image_url,
      dataSource: row.data_source,
      lowestPricePaise: row.lowest_price_paise !== null ? Number(row.lowest_price_paise) : null,
      lowestRetailerName: row.lowest_retailer_name,
      currency: 'INR',
      activeAlert: row.alert_id
        ? {
            id: row.alert_id,
            targetPricePaise: Number(row.alert_target_paise),
            status: row.alert_status,
          }
        : null,
      addedAt: toIsoUtc(row.added_at),
    }));
  }

  async findItemIdForProduct(userId, productId) {
    const [rows] = await this.uow
      .getRunner()
      .query('SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?', [userId, productId]);
    return rows[0] ? rows[0].id : null;
  }

  async add(userId, productId) {
    const now = toMysqlDate();
    const [res] = await this.uow.getRunner().query(
      'INSERT INTO wishlists (user_id, product_id, created_at, updated_at) VALUES (?, ?, ?, ?)',
      [userId, productId, now, now],
    );

    return {
      wishlistItemId: Number(res.insertId),
      productId,
      createdAt: now.toISOString(),
    };
  }

  async deleteById(userId, wishlistItemId) {
    const [res] = await this.uow
      .getRunner()
      .query('DELETE FROM wishlists WHERE id = ? AND user_id = ?', [wishlistItemId, userId]);
    return res.affectedRows > 0;
  }
}

module.exports = {
  MysqlWishlistRepository,
};
