const { buildVariantKey, rupeesToPaise } = require('../utils/moneyAndTime');

function createSeededRng(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SAMPLE_CATEGORIES = [
  { name: 'Laptops', slug: 'laptops', iconName: 'laptop' },
  { name: 'Smartphones', slug: 'smartphones', iconName: 'smartphone' },
  { name: 'Headphones', slug: 'headphones', iconName: 'headphones' },
  { name: 'Televisions', slug: 'televisions', iconName: 'tv' },
  { name: 'Smartwatches', slug: 'smartwatches', iconName: 'watch' },
];

const SAMPLE_RETAILERS = [
  { name: 'Amazon India', slug: 'amazon_in', websiteUrl: 'https://www.amazon.in', adapterKey: 'amazon_in' },
  { name: 'Flipkart', slug: 'flipkart', websiteUrl: 'https://www.flipkart.com', adapterKey: 'flipkart' },
  { name: 'Croma', slug: 'croma', websiteUrl: 'https://www.croma.com', adapterKey: 'croma' },
  { name: 'Reliance Digital', slug: 'reliance_digital', websiteUrl: 'https://www.reliancedigital.in', adapterKey: 'reliance_digital' },
];

const SAMPLE_PRODUCTS = [
  {
    categorySlug: 'laptops',
    name: 'Lenovo IdeaPad Slim 5',
    brand: 'Lenovo',
    modelNumber: '14IAH8',
    mpn: '83BF0045IN',
    ramGb: 16,
    storageGb: 512,
    screenSizeInches: 14,
    color: 'Arctic Grey',
    variantLabel: '16GB RAM / 512GB SSD / Arctic Grey',
    specifications: { Processor: 'Intel Core i5-12450H', RAM: '16GB LPDDR5', Storage: '512GB NVMe SSD', Display: '14-inch FHD+ IPS' },
    imageUrl: '/images/laptop-lenovo-16.png',
    description: 'Thin and light everyday productivity laptop with 16GB RAM and anti-glare display.',
    isTrending: true,
    listings: [
      { retailerSlug: 'amazon_in', retailerSku: 'B0DEMO-LEN16', priceRupees: 61990, originalPriceRupees: 78990, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerSku: 'FKDEMO-LEN16', priceRupees: 59990, originalPriceRupees: 78990, availability: 'in_stock' },
      { retailerSlug: 'croma', retailerSku: 'CRDEMO-LEN16', priceRupees: 63490, originalPriceRupees: 78990, availability: 'limited_stock' },
      { retailerSlug: 'reliance_digital', retailerSku: 'RDDEMO-LEN16', priceRupees: 62990, originalPriceRupees: 78990, availability: 'in_stock' },
    ],
  },
  {
    categorySlug: 'laptops',
    name: 'Lenovo IdeaPad Slim 5',
    brand: 'Lenovo',
    modelNumber: '14IAH8',
    mpn: '83BF0046IN',
    ramGb: 8,
    storageGb: 512,
    screenSizeInches: 14,
    color: 'Arctic Grey',
    variantLabel: '8GB RAM / 512GB SSD / Arctic Grey',
    specifications: { Processor: 'Intel Core i5-12450H', RAM: '8GB LPDDR5', Storage: '512GB NVMe SSD', Display: '14-inch FHD+ IPS' },
    imageUrl: '/images/laptop-lenovo-8.png',
    description: 'Base 8GB configuration of the IdeaPad Slim 5 14IAH8 for student and office workloads.',
    isTrending: false,
    listings: [
      { retailerSlug: 'amazon_in', retailerSku: 'B0DEMO-LEN08', priceRupees: 54990, originalPriceRupees: 69990, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerSku: 'FKDEMO-LEN08', priceRupees: 55490, originalPriceRupees: 69990, availability: 'in_stock' },
      { retailerSlug: 'croma', retailerSku: 'CRDEMO-LEN08', priceRupees: 56990, originalPriceRupees: 69990, availability: 'out_of_stock' },
    ],
  },
  {
    categorySlug: 'smartphones',
    name: 'Apple iPhone 15',
    brand: 'Apple',
    modelNumber: 'A3090',
    mpn: 'MTP03HN/A',
    storageGb: 128,
    screenSizeInches: 6.1,
    color: 'Black',
    variantLabel: '128GB / Black',
    specifications: { Chip: 'A16 Bionic', Storage: '128GB', Display: '6.1-inch Super Retina XDR' },
    imageUrl: '/images/phone-iphone15-128.png',
    description: 'Dynamic Island, 48MP main camera, and USB-C connectivity.',
    isTrending: true,
    listings: [
      { retailerSlug: 'amazon_in', retailerSku: 'B0DEMO-IP15-128', priceRupees: 61999, originalPriceRupees: 79900, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerSku: 'FKDEMO-IP15-128', priceRupees: 60999, originalPriceRupees: 79900, availability: 'in_stock' },
    ],
  },
];

const DEFAULT_SEED_ANCHOR_UTC_MS = Date.UTC(2026, 11, 10, 12, 0, 0, 0);

async function seedReferenceDataIfEmpty(pool) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const cat of SAMPLE_CATEGORIES) {
      await conn.query(
        'INSERT IGNORE INTO categories (name, slug, icon_name) VALUES (?, ?, ?)',
        [cat.name, cat.slug, cat.iconName],
      );
    }
    for (const ret of SAMPLE_RETAILERS) {
      await conn.query(
        'INSERT IGNORE INTO retailers (name, slug, website_url, adapter_key) VALUES (?, ?, ?, ?)',
        [ret.name, ret.slug, ret.websiteUrl, ret.adapterKey],
      );
    }
    await conn.query(
      "INSERT IGNORE INTO user_preferences (id, display_name, notifications_enabled) VALUES (1, 'Local Shopper', 1)",
    );
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function seedDatabase(pool, anchorUtcMs = DEFAULT_SEED_ANCHOR_UTC_MS) {
  const rng = createSeededRng(20261210);
  const anchorDate = new Date(anchorUtcMs);
  const summary = {
    categoriesSeeded: 0,
    retailersSeeded: 0,
    productsSeeded: 0,
    listingsSeeded: 0,
    historyPointsInserted: 0,
  };

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const cat of SAMPLE_CATEGORIES) {
      const [res] = await conn.query(
        'INSERT IGNORE INTO categories (name, slug, icon_name) VALUES (?, ?, ?)',
        [cat.name, cat.slug, cat.iconName],
      );
      summary.categoriesSeeded += res.affectedRows;
    }

    for (const ret of SAMPLE_RETAILERS) {
      const [res] = await conn.query(
        'INSERT IGNORE INTO retailers (name, slug, website_url, adapter_key) VALUES (?, ?, ?, ?)',
        [ret.name, ret.slug, ret.websiteUrl, ret.adapterKey],
      );
      summary.retailersSeeded += res.affectedRows;
    }

    await conn.query(
      "INSERT IGNORE INTO user_preferences (id, display_name, notifications_enabled) VALUES (1, 'Local Shopper', 1)",
    );

    for (const prod of SAMPLE_PRODUCTS) {
      const [catRows] = await conn.query('SELECT id FROM categories WHERE slug = ?', [prod.categorySlug]);
      const catId = catRows[0].id;
      const variantKey = buildVariantKey({
        ramGb: prod.ramGb,
        storageGb: prod.storageGb,
        screenSizeInches: prod.screenSizeInches,
        color: prod.color,
      });

      const [prodInsert] = await conn.query(
        `INSERT IGNORE INTO products (
          category_id, name, brand, model_number, mpn,
          ram_gb, storage_gb, screen_size_inches, color,
          variant_label, variant_key, specifications_json,
          image_url, description, is_trending, data_source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'sample')`,
        [
          catId,
          prod.name,
          prod.brand,
          prod.modelNumber,
          prod.mpn,
          prod.ramGb ?? null,
          prod.storageGb ?? null,
          prod.screenSizeInches ?? null,
          prod.color ?? null,
          prod.variantLabel,
          variantKey,
          JSON.stringify(prod.specifications),
          prod.imageUrl,
          prod.description,
          prod.isTrending ? 1 : 0,
        ],
      );
      summary.productsSeeded += prodInsert.affectedRows;

      const [prodRows] = await conn.query(
        'SELECT id FROM products WHERE brand = ? AND model_number = ? AND variant_key = ?',
        [prod.brand, prod.modelNumber, variantKey],
      );
      const productId = prodRows[0].id;

      for (const listing of prod.listings) {
        const [retRows] = await conn.query('SELECT id FROM retailers WHERE slug = ?', [listing.retailerSlug]);
        const retailerId = retRows[0].id;
        const pricePaise = rupeesToPaise(listing.priceRupees);
        const originalPricePaise = rupeesToPaise(listing.originalPriceRupees);
        const demoUrl = `https://example.invalid/demo/${listing.retailerSlug}/${listing.retailerSku}`;

        const [listingInsert] = await conn.query(
          `INSERT IGNORE INTO product_listings (
            product_id, retailer_id, retailer_sku, seller_name,
            price_paise, original_price_paise, currency, availability,
            product_url, data_source, last_checked_at
          ) VALUES (?, ?, ?, 'Official / Featured (Sample)', ?, ?, 'INR', ?, ?, 'sample', ?)`,
          [productId, retailerId, listing.retailerSku, pricePaise, originalPricePaise, listing.availability, demoUrl, anchorDate],
        );
        summary.listingsSeeded += listingInsert.affectedRows;

        const [listingRows] = await conn.query(
          'SELECT id FROM product_listings WHERE product_id = ? AND retailer_id = ?',
          [productId, retailerId],
        );
        const listingId = listingRows[0].id;

        await conn.query(
          `INSERT IGNORE INTO product_matches (retailer_id, retailer_sku, product_id, confidence, status, match_source)
           VALUES (?, ?, ?, 1.0, 'confirmed', 'manual')`,
          [retailerId, listing.retailerSku, productId],
        );

        const [histCount] = await conn.query(
          "SELECT COUNT(*) AS cnt FROM price_history WHERE product_id = ? AND retailer_id = ? AND data_source = 'sample'",
          [productId, retailerId],
        );
        if (histCount[0].cnt === 0) {
          const dayOffsets = [90, 75, 60, 45, 30, 21, 14, 10, 6, 3, 1, 0];
          for (const daysAgo of dayOffsets) {
            const pointDate = new Date(anchorUtcMs - daysAgo * 86_400_000);
            let pointPaise = pricePaise;
            if (daysAgo > 0) {
              const factor = 0.94 + rng() * 0.14;
              const rawRupees = Math.round((listing.priceRupees * factor) / 10) * 10;
              const boundedRupees = Math.min(rawRupees, listing.originalPriceRupees);
              pointPaise = rupeesToPaise(Math.max(100, boundedRupees));
            }
            const pointAvail = daysAgo === 0 ? listing.availability : 'in_stock';
            await conn.query(
              `INSERT INTO price_history (
                product_id, retailer_id, listing_id,
                price_paise, original_price_paise, currency,
                availability, data_source, recorded_at
              ) VALUES (?, ?, ?, ?, ?, 'INR', ?, 'sample', ?)`,
              [productId, retailerId, listingId, pointPaise, originalPricePaise, pointAvail, pointDate],
            );
            summary.historyPointsInserted += 1;
          }
        }
      }
    }

    await conn.commit();
    return summary;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = {
  seedReferenceDataIfEmpty,
  seedDatabase,
};
