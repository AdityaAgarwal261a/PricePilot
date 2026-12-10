const { toIsoUtc } = require('../utils/moneyAndTime');

class MysqlProductRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async search(filter) {
    const conditions = ['p.is_active = 1'];
    const params = [];

    if (filter.q) {
      const pattern = `%${filter.q.trim()}%`;
      conditions.push(
        '(p.name LIKE ? OR p.brand LIKE ? OR p.model_number LIKE ? OR p.variant_label LIKE ?)',
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    if (filter.categorySlug) {
      conditions.push('c.slug = ?');
      params.push(filter.categorySlug);
    }

    if (filter.brand) {
      conditions.push('LOWER(p.brand) = LOWER(?)');
      params.push(filter.brand.trim());
    }

    if (filter.trendingOnly) {
      conditions.push('p.is_trending = 1');
    }

    const baseWhere = conditions.join(' AND ');
    const priceHavingConditions = [];
    const havingParams = [];

    if (filter.minPricePaise !== undefined) {
      priceHavingConditions.push('lowest_price_paise >= ?');
      havingParams.push(filter.minPricePaise);
    }
    if (filter.maxPricePaise !== undefined) {
      priceHavingConditions.push('lowest_price_paise <= ?');
      havingParams.push(filter.maxPricePaise);
    }

    const whereAfterSubquery =
      priceHavingConditions.length > 0 ? `WHERE ${priceHavingConditions.join(' AND ')}` : '';

    const orderBy = (() => {
      switch (filter.sort) {
        case 'price_asc':
          return 'COALESCE(lowest_price_paise, 9223372036854775807) ASC, id ASC';
        case 'price_desc':
          return 'COALESCE(lowest_price_paise, -1) DESC, id ASC';
        case 'discount_desc':
          return `CASE WHEN original_price_paise > 0 AND lowest_price_paise IS NOT NULL
            THEN ((original_price_paise - lowest_price_paise) * 100.0 / original_price_paise)
            ELSE 0 END DESC, id ASC`;
        case 'trending':
        default:
          return 'is_trending DESC, id ASC';
      }
    })();

    const innerSelect = `
      SELECT
        p.id,
        p.category_id,
        c.name AS category_name,
        c.slug AS category_slug,
        p.name,
        p.brand,
        p.model_number,
        p.mpn,
        p.variant_label,
        p.variant_key,
        p.image_url,
        p.description,
        p.is_trending,
        p.data_source,
        (
          SELECT pl.price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_price_paise,
        (
          SELECT pl.original_price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS original_price_paise,
        (
          SELECT r.name
          FROM product_listings pl
          JOIN retailers r ON r.id = pl.retailer_id
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_retailer_name
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE ${baseWhere}
    `;

    const allParams = [...params, ...havingParams];
    const [countRows] = await this.uow.getRunner().query(
      `SELECT COUNT(*) AS total FROM (${innerSelect}) AS product_with_best ${whereAfterSubquery}`,
      allParams,
    );
    const total = Number(countRows[0].total);

    const offset = (filter.page - 1) * filter.limit;
    const [rows] = await this.uow.getRunner().query(
      `SELECT * FROM (${innerSelect}) AS product_with_best
       ${whereAfterSubquery}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
      [...allParams, filter.limit, offset],
    );

    const items = rows.map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categorySlug: row.category_slug,
      name: row.name,
      brand: row.brand,
      modelNumber: row.model_number,
      mpn: row.mpn,
      variantLabel: row.variant_label,
      variantKey: row.variant_key,
      imageUrl: row.image_url,
      description: row.description,
      isTrending: row.is_trending === 1,
      dataSource: row.data_source,
      lowestPricePaise: row.lowest_price_paise !== null ? Number(row.lowest_price_paise) : null,
      originalPricePaise:
        row.original_price_paise !== null ? Number(row.original_price_paise) : null,
      lowestRetailerName: row.lowest_retailer_name,
    }));

    return {
      items,
      total,
      page: filter.page,
      limit: filter.limit,
      totalPages: Math.max(1, Math.ceil(total / filter.limit)),
    };
  }

  async suggest(query, limit) {
    const trimmed = query.trim();
    if (!trimmed) {
      return [];
    }
    const pattern = `%${trimmed}%`;
    const [rows] = await this.uow.getRunner().query(
      `SELECT p.id, p.name, p.model_number, p.variant_label, p.brand, c.name AS category
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = 1
         AND (p.name LIKE ? OR p.brand LIKE ? OR p.model_number LIKE ?)
       ORDER BY p.is_trending DESC, p.name ASC
       LIMIT ?`,
      [pattern, pattern, pattern, limit],
    );

    return rows.map((r) => ({
      id: r.id,
      label: `${r.name} (${r.model_number} • ${r.variant_label})`,
      brand: r.brand,
      category: r.category,
    }));
  }

  async findById(productId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT
        p.id,
        p.category_id,
        c.name AS category_name,
        c.slug AS category_slug,
        p.name,
        p.brand,
        p.model_number,
        p.mpn,
        p.ram_gb,
        p.storage_gb,
        p.screen_size_inches,
        p.color,
        p.variant_label,
        p.variant_key,
        p.specifications_json,
        p.image_url,
        p.description,
        p.is_trending,
        p.data_source,
        (
          SELECT pl.price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_price_paise,
        (
          SELECT pl.original_price_paise
          FROM product_listings pl
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS original_price_paise,
        (
          SELECT r.name
          FROM product_listings pl
          JOIN retailers r ON r.id = pl.retailer_id
          WHERE pl.product_id = p.id AND pl.is_active = 1 AND pl.availability != 'out_of_stock'
          ORDER BY pl.price_paise ASC
          LIMIT 1
        ) AS lowest_retailer_name
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.id = ? AND p.is_active = 1`,
      [productId],
    );

    const row = rows[0];
    if (!row) return null;

    return {
      id: row.id,
      categoryId: row.category_id,
      categoryName: row.category_name,
      categorySlug: row.category_slug,
      name: row.name,
      brand: row.brand,
      modelNumber: row.model_number,
      mpn: row.mpn,
      ramGb: row.ram_gb,
      storageGb: row.storage_gb,
      screenSizeInches: row.screen_size_inches !== null ? Number(row.screen_size_inches) : null,
      color: row.color,
      variantLabel: row.variant_label,
      variantKey: row.variant_key,
      specifications: JSON.parse(row.specifications_json),
      imageUrl: row.image_url,
      description: row.description,
      isTrending: row.is_trending === 1,
      dataSource: row.data_source,
      lowestPricePaise: row.lowest_price_paise !== null ? Number(row.lowest_price_paise) : null,
      originalPricePaise:
        row.original_price_paise !== null ? Number(row.original_price_paise) : null,
      lowestRetailerName: row.lowest_retailer_name,
    };
  }

  async listListings(productId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT
        pl.id,
        pl.product_id,
        pl.retailer_id,
        r.name AS retailer_name,
        r.slug AS retailer_slug,
        pl.retailer_sku,
        pl.seller_name,
        pl.price_paise,
        pl.original_price_paise,
        pl.currency,
        pl.availability,
        pl.product_url,
        pl.data_source,
        pl.last_checked_at
       FROM product_listings pl
       JOIN retailers r ON r.id = pl.retailer_id
       WHERE pl.product_id = ? AND pl.is_active = 1 AND r.is_active = 1
       ORDER BY
         CASE WHEN pl.availability = 'out_of_stock' THEN 1 ELSE 0 END ASC,
         pl.price_paise ASC`,
      [productId],
    );

    return rows.map((row) => ({
      id: row.id,
      productId: row.product_id,
      retailerId: row.retailer_id,
      retailerName: row.retailer_name,
      retailerSlug: row.retailer_slug,
      retailerSku: row.retailer_sku,
      sellerName: row.seller_name,
      pricePaise: Number(row.price_paise),
      originalPricePaise: Number(row.original_price_paise),
      currency: row.currency,
      availability: row.availability,
      productUrl: row.product_url,
      dataSource: row.data_source,
      lastCheckedAt: toIsoUtc(row.last_checked_at),
    }));
  }
}

module.exports = {
  MysqlProductRepository,
};
