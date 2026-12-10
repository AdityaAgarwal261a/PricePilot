const {
  buildVariantKey,
  calculateDiscountPercent,
  nowIsoUtc,
  rupeesToPaise,
} = require('../utils/moneyAndTime');

class SearchAdapterError extends Error {
  constructor(code, message, retryAfterSeconds = null) {
    super(message);
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const EPHEMERAL_CATALOG = [
  {
    externalKey: 'asus-tuf-a15-fa507nu',
    categorySlug: 'laptops',
    name: 'ASUS TUF Gaming A15 (2024)',
    brand: 'ASUS',
    modelNumber: 'FA507NU-LP082W',
    mpn: '90NR0EB5-M007F0',
    ramGb: 16,
    storageGb: 512,
    screenSizeInches: 15.6,
    color: 'Mecha Gray',
    variantLabel: 'Ryzen 7 7735HS / 16GB / 512GB / RTX 4050',
    specifications: {
      Processor: 'AMD Ryzen 7 7735HS',
      GPU: 'NVIDIA GeForce RTX 4050 6GB',
      RAM: '16GB DDR5',
      Storage: '512GB PCIe 4.0 SSD',
      Display: '15.6-inch FHD 144Hz',
    },
    imageUrl: '/images/laptop-lenovo-16.png',
    description: 'MIL-STD-810H gaming laptop with Ryzen 7, RTX 4050, and 144Hz Adaptive-Sync display.',
    listings: [
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0C8JJWS7R', priceRupees: 79990, originalPriceRupees: 103990, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FK-ASUSTUFA15-4050', priceRupees: 78490, originalPriceRupees: 103990, availability: 'in_stock' },
      { retailerSlug: 'croma', retailerName: 'Croma', retailerSku: 'CR-ASUSTUFA15-4050', priceRupees: 81990, originalPriceRupees: 103990, availability: 'limited_stock' },
      { retailerSlug: 'reliance_digital', retailerName: 'Reliance Digital', retailerSku: 'RD-ASUSTUFA15-4050', priceRupees: 80990, originalPriceRupees: 103990, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'asus-tuf-a15-fa506nf',
    categorySlug: 'laptops',
    name: 'ASUS TUF Gaming A15',
    brand: 'ASUS',
    modelNumber: 'FA506NF-HN005W',
    mpn: '90NR0JE7-M001R0',
    ramGb: 8,
    storageGb: 512,
    screenSizeInches: 15.6,
    color: 'Graphite Black',
    variantLabel: 'Ryzen 5 7535HS / 8GB / 512GB / RTX 2050',
    specifications: {
      Processor: 'AMD Ryzen 5 7535HS',
      GPU: 'NVIDIA GeForce RTX 2050 4GB',
      RAM: '8GB DDR5',
      Storage: '512GB NVMe SSD',
      Display: '15.6-inch FHD 144Hz',
    },
    imageUrl: '/images/laptop-lenovo-8.png',
    description: 'Entry gaming TUF A15 configuration with Ryzen 5 and RTX 2050 graphics.',
    listings: [
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0D2W4TUF2050', priceRupees: 54990, originalPriceRupees: 69990, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FK-ASUSTUFA15-2050', priceRupees: 53990, originalPriceRupees: 69990, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'lenovo-ideapad-slim5-16',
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
    specifications: {
      Processor: 'Intel Core i5-12450H',
      RAM: '16GB LPDDR5',
      Storage: '512GB NVMe SSD',
      Display: '14-inch FHD+ IPS',
    },
    imageUrl: '/images/laptop-lenovo-16.png',
    description: 'Thin and light everyday productivity laptop with 16GB RAM and anti-glare display.',
    listings: [
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FKDEMO-LEN16', priceRupees: 59990, originalPriceRupees: 78990, availability: 'in_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-LEN16', priceRupees: 61990, originalPriceRupees: 78990, availability: 'in_stock' },
      { retailerSlug: 'croma', retailerName: 'Croma', retailerSku: 'CRDEMO-LEN16', priceRupees: 63490, originalPriceRupees: 78990, availability: 'limited_stock' },
    ],
  },
  {
    externalKey: 'apple-macbook-air-m2',
    categorySlug: 'laptops',
    name: 'Apple MacBook Air M2',
    brand: 'Apple',
    modelNumber: 'A2681',
    mpn: 'MLXW3HN/A',
    ramGb: 8,
    storageGb: 256,
    screenSizeInches: 13.6,
    color: 'Space Grey',
    variantLabel: '8GB Unified / 256GB SSD / Space Grey',
    specifications: {
      Chip: 'Apple M2',
      Memory: '8GB Unified',
      Storage: '256GB SSD',
      Display: '13.6-inch Liquid Retina',
    },
    imageUrl: '/images/laptop-macbook-m2.png',
    description: 'Fanless aluminum ultrabook powered by Apple M2 silicon.',
    listings: [
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FKDEMO-MBA2', priceRupees: 85990, originalPriceRupees: 99900, availability: 'in_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-MBA2', priceRupees: 86990, originalPriceRupees: 99900, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'apple-iphone-15-128',
    categorySlug: 'smartphones',
    name: 'Apple iPhone 15',
    brand: 'Apple',
    modelNumber: 'A3090',
    mpn: 'MTP03HN/A',
    storageGb: 128,
    screenSizeInches: 6.1,
    color: 'Black',
    variantLabel: '128GB / Black',
    specifications: {
      Chip: 'A16 Bionic',
      Storage: '128GB',
      Display: '6.1-inch Super Retina XDR',
      Camera: '48MP Main',
    },
    imageUrl: '/images/phone-iphone15-128.png',
    description: 'Dynamic Island, 48MP main camera, and USB-C connectivity.',
    listings: [
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FKDEMO-IP15-128', priceRupees: 60999, originalPriceRupees: 79900, availability: 'in_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-IP15-128', priceRupees: 61999, originalPriceRupees: 79900, availability: 'in_stock' },
      { retailerSlug: 'croma', retailerName: 'Croma', retailerSku: 'CRDEMO-IP15-128', priceRupees: 64900, originalPriceRupees: 79900, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'samsung-s24-256',
    categorySlug: 'smartphones',
    name: 'Samsung Galaxy S24 5G',
    brand: 'Samsung',
    modelNumber: 'SM-S921B',
    mpn: 'SM-S921BZKCINS',
    ramGb: 8,
    storageGb: 256,
    screenSizeInches: 6.2,
    color: 'Onyx Black',
    variantLabel: '8GB RAM / 256GB / Onyx Black',
    specifications: {
      Display: '6.2-inch Dynamic AMOLED 2X 120Hz',
      RAM: '8GB',
      Storage: '256GB',
      Camera: '50MP Triple Camera',
    },
    imageUrl: '/images/phone-s24.png',
    description: 'Compact flagship smartphone with 120Hz AMOLED display.',
    listings: [
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-S24', priceRupees: 64999, originalPriceRupees: 79999, availability: 'in_stock' },
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FKDEMO-S24', priceRupees: 65999, originalPriceRupees: 79999, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'sony-wh1000xm5',
    categorySlug: 'headphones',
    name: 'Sony WH-1000XM5',
    brand: 'Sony',
    modelNumber: 'WH1000XM5',
    mpn: 'WH1000XM5/B',
    color: 'Black',
    extraVariant: 'wireless_anc',
    variantLabel: 'Wireless ANC / Black',
    specifications: {
      Driver: '30mm Carbon Fiber',
      Battery: 'Up to 30 hours',
    },
    imageUrl: '/images/headphone-sony-xm5.png',
    description: 'Flagship wireless noise-cancelling over-ear headphones.',
    listings: [
      { retailerSlug: 'reliance_digital', retailerName: 'Reliance Digital', retailerSku: 'RDDEMO-XM5', priceRupees: 25490, originalPriceRupees: 34990, availability: 'limited_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-XM5', priceRupees: 25990, originalPriceRupees: 34990, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'lg-c3-55-oled',
    categorySlug: 'televisions',
    name: 'LG C3 55-inch 4K Smart OLED TV',
    brand: 'LG',
    modelNumber: 'OLED55C3PSA',
    mpn: 'OLED55C3PSA.ATR',
    screenSizeInches: 55,
    color: 'Black',
    extraVariant: '4k_oled',
    variantLabel: '55-inch / 4K OLED / Black',
    specifications: {
      Panel: '55-inch 4K Self-Lit OLED evo',
      RefreshRate: '120Hz Native',
    },
    imageUrl: '/images/tv-lg-c3-oled.png',
    description: 'Cinema-grade 4K self-lit OLED TV with 120Hz HDMI 2.1.',
    listings: [
      { retailerSlug: 'croma', retailerName: 'Croma', retailerSku: 'CRDEMO-LGC3', priceRupees: 117990, originalPriceRupees: 169990, availability: 'in_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-LGC3', priceRupees: 119990, originalPriceRupees: 169990, availability: 'in_stock' },
    ],
  },
  {
    externalKey: 'apple-watch-s9-45',
    categorySlug: 'smartwatches',
    name: 'Apple Watch Series 9 GPS',
    brand: 'Apple',
    modelNumber: 'A2980',
    mpn: 'MR933HN/A',
    screenSizeInches: 1.9,
    color: 'Midnight',
    extraVariant: '45mm_gps',
    variantLabel: '45mm / Midnight Aluminium / GPS',
    specifications: {
      Case: '45mm Midnight Aluminium',
      Chip: 'S9 SiP',
    },
    imageUrl: '/images/watch-apple-s9.png',
    description: 'Always-On Retina smartwatch with S9 SiP and health sensors.',
    listings: [
      { retailerSlug: 'flipkart', retailerName: 'Flipkart', retailerSku: 'FKDEMO-AWS9', priceRupees: 36999, originalPriceRupees: 44900, availability: 'in_stock' },
      { retailerSlug: 'amazon_in', retailerName: 'Amazon India', retailerSku: 'B0DEMO-AWS9', priceRupees: 37900, originalPriceRupees: 44900, availability: 'in_stock' },
    ],
  },
];

function slugifyRetailer(name) {
  const lower = String(name || '').toLowerCase();
  if (lower.includes('amazon')) return 'amazon_in';
  if (lower.includes('flipkart')) return 'flipkart';
  if (lower.includes('croma')) return 'croma';
  if (lower.includes('reliance')) return 'reliance_digital';
  return lower.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'web_merchant';
}

function inferCategorySlug(query, title) {
  const text = `${query} ${title}`.toLowerCase();
  if (/(laptop|macbook|ideapad|vivobook|tuf|rog|pavilion|thinkpad|inspiron)/.test(text)) return 'laptops';
  if (/(iphone|galaxy s|oneplus|pixel|phone|smartphone|realme|redmi|xiaomi|5g)/.test(text)) {
    return 'smartphones';
  }
  if (/(headphone|earbud|airpods|xm5|wh-1000|jbl|bose)/.test(text)) return 'headphones';
  if (/(tv|oled|qled|bravia|television|smart tv)/.test(text)) return 'televisions';
  if (/(watch|smartwatch|garmin|fitbit)/.test(text)) return 'smartwatches';
  return 'laptops';
}

/**
 * Builds an ephemeral cross-store price comparison report for a product item.
 */
function attachPriceReport(product) {
  const listings = [...product.listings].sort((a, b) => a.pricePaise - b.pricePaise);
  const inStock = listings.filter((l) => l.availability !== 'out_of_stock');
  const pool = inStock.length > 0 ? inStock : listings;

  let lowestPricePaise = null;
  let highestPricePaise = null;
  let averagePricePaise = null;
  let maxSavingsPaise = 0;
  let maxDiscountPercent = 0;

  if (pool.length > 0) {
    lowestPricePaise = pool[0].pricePaise;
    highestPricePaise = pool[pool.length - 1].pricePaise;
    const sum = pool.reduce((acc, item) => acc + item.pricePaise, 0);
    averagePricePaise = Math.round(sum / pool.length);
    maxSavingsPaise = Math.max(0, highestPricePaise - lowestPricePaise);
    maxDiscountPercent = Math.max(
      ...pool.map((l) => calculateDiscountPercent(l.pricePaise, l.originalPricePaise)),
    );
  }

  return {
    ...product,
    listings,
    lowestPricePaise,
    originalPricePaise: pool[0]?.originalPricePaise ?? null,
    lowestRetailerName: pool[0]?.retailerName ?? null,
    currency: 'INR',
    priceReport: {
      lowestPricePaise,
      highestPricePaise,
      averagePricePaise,
      maxSavingsPaise,
      maxDiscountPercent,
      storeCount: listings.length,
      inStockCount: inStock.length,
    },
  };
}

function groupRawShoppingItems(query, rawItems, sourceLabel) {
  const groups = new Map();
  const observedAt = nowIsoUtc();

  for (const item of rawItems) {
    const numericPrice = Number.isFinite(item.numericPrice)
      ? item.numericPrice
      : Number(String(item.rawPrice || '').replace(/[^0-9.]/g, ''));

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      continue;
    }

    const title = String(item.title || '').trim();
    if (!title) continue;

    const brand = title.split(/\s+/)[0] || 'Generic';
    const modelMatch = title.match(/\b([A-Z0-9]{2,}-[A-Z0-9]+|[A-Z]{1,3}\d{2,}[A-Z0-9]*|A\d{2,3})\b/);
    const modelNumber = modelMatch
      ? modelMatch[1]
      : title.slice(0, 24).toUpperCase().replace(/\s+/g, '-');
    const groupKey = `${brand.toLowerCase()}::${modelNumber.toLowerCase()}`;

    const pricePaise = rupeesToPaise(numericPrice);
    const oldNumeric =
      Number.isFinite(item.numericOldPrice) && item.numericOldPrice > numericPrice
        ? item.numericOldPrice
        : numericPrice;
    const originalPricePaise = rupeesToPaise(oldNumeric);
    const retailerName = String(item.retailerName || 'Online Store').trim();
    const retailerSlug = slugifyRetailer(retailerName);

    const listing = {
      retailerSlug,
      retailerName,
      retailerSku: String(item.sku || `${retailerSlug}-${modelNumber}`),
      pricePaise,
      originalPricePaise,
      currency: 'INR',
      availability: 'in_stock',
      productUrl: String(item.link || 'https://www.google.co.in/shopping'),
      dataSource: 'verified_api',
      lastCheckedAt: observedAt,
    };

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        externalKey: groupKey,
        immersiveToken: item.immersiveToken || null,
        categorySlug: inferCategorySlug(query, title),
        name: title,
        brand,
        modelNumber,
        mpn: null,
        variantLabel: 'Live Web Listing',
        variantKey: buildVariantKey({ extra: modelNumber }),
        specifications: {
          Source: sourceLabel,
          Title: title,
        },
        imageUrl: String(item.thumbnail || '/images/laptop-lenovo-16.png'),
        description: String(item.snippet || title),
        dataSource: 'verified_api',
        listings: [listing],
      });
    } else {
      const existing = groups.get(groupKey);
      if (!existing.listings.some((l) => l.retailerSlug === retailerSlug)) {
        existing.listings.push(listing);
      }
    }
  }

  return Array.from(groups.values()).map(attachPriceReport);
}

function normalizeSerpApiResults(query, shoppingResults = []) {
  return groupRawShoppingItems(
    query,
    shoppingResults.map((item) => ({
      title: item.title,
      numericPrice: item.extracted_price,
      rawPrice: item.price,
      numericOldPrice: item.extracted_old_price,
      retailerName: item.source,
      sku: item.product_id,
      link: item.link || item.product_link,
      thumbnail: item.thumbnail,
      snippet: item.snippet,
      immersiveToken: item.immersive_product_page_token || null,
    })),
    'SerpApi Google Shopping (India)',
  );
}

function normalizeBrightDataResults(query, payload = {}) {
  const list = payload.shopping || payload.shopping_results || payload.organic || [];
  return groupRawShoppingItems(
    query,
    list.map((item) => ({
      title: item.title || item.name,
      numericPrice: typeof item.price === 'number' ? item.price : item.price_value,
      rawPrice: item.price_str || item.price,
      numericOldPrice: item.original_price,
      retailerName: item.merchant || item.source || item.seller,
      sku: item.product_id || item.id,
      link: item.link || item.url,
      thumbnail: item.image || item.thumbnail,
      snippet: item.description || item.snippet,
    })),
    'Bright Data Google Shopping (India)',
  );
}

class WebSearchAdapter {
  constructor({
    provider = 'auto',
    brightDataApiKey = '',
    brightDataZone = 'serp_api1',
    serpApiKey = '',
    cacheTtlMs = 10 * 60 * 1000,
    fetchImpl = fetch,
  } = {}) {
    this.provider = provider;
    this.brightDataApiKey = brightDataApiKey;
    this.brightDataZone = brightDataZone;
    this.serpApiKey = serpApiKey;
    this.cacheTtlMs = cacheTtlMs;
    this.fetchImpl = fetchImpl;
    this.cache = new Map();
  }

  getActiveMode() {
    if (this.provider === 'local') return 'local_ephemeral';
    if (this.provider === 'brightdata') return 'brightdata';
    if (this.provider === 'serpapi') return 'serpapi';
    if (this.brightDataApiKey) return 'brightdata';
    if (this.serpApiKey) return 'serpapi';
    return 'local_ephemeral';
  }

  getProviderChain() {
    if (this.provider === 'local') return ['local'];
    if (this.provider === 'brightdata') return ['brightdata'];
    if (this.provider === 'serpapi') return ['serpapi'];

    const chain = [];
    if (this.brightDataApiKey) chain.push('brightdata');
    if (this.serpApiKey) chain.push('serpapi');
    if (chain.length === 0) chain.push('local');
    return chain;
  }

  async searchProducts({ query, categorySlug }) {
    const normalizedQuery = String(query || '').trim();
    const cacheKey = `${normalizedQuery.toLowerCase()}::${categorySlug || ''}`;

    if (this.cacheTtlMs > 0) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return {
          ...cached.value,
          cacheHit: true,
        };
      }
    }

    const chain = this.getProviderChain();
    let lastError = null;
    let result = null;

    for (const providerName of chain) {
      try {
        if (providerName === 'brightdata') {
          result = await this.searchViaBrightData(normalizedQuery);
          break;
        }
        if (providerName === 'serpapi') {
          result = await this.searchViaSerpApi(normalizedQuery);
          break;
        }
        result = this.searchLocalEphemeral(normalizedQuery, categorySlug);
        break;
      } catch (err) {
        lastError = err;
        if (this.provider !== 'auto') {
          throw err;
        }
      }
    }

    if (!result) {
      throw (
        lastError ||
        new SearchAdapterError('UPSTREAM_UNAVAILABLE', 'All configured search providers failed.')
      );
    }

    if (this.cacheTtlMs > 0) {
      this.cache.set(cacheKey, {
        value: result,
        expiresAt: Date.now() + this.cacheTtlMs,
      });
    }

    return {
      ...result,
      cacheHit: false,
    };
  }

  async searchViaBrightData(query) {
    if (!this.brightDataApiKey) {
      throw new SearchAdapterError(
        'SEARCH_API_KEY_MISSING',
        'BRIGHTDATA_API_KEY is required when SEARCH_API_PROVIDER=brightdata.',
      );
    }

    const googleShoppingUrl = `https://www.google.co.in/search?q=${encodeURIComponent(query)}&tbm=shop&gl=in&hl=en&brd_json=1`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await this.fetchImpl('https://api.brightdata.com/request', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.brightDataApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          zone: this.brightDataZone || 'serp_api1',
          url: googleShoppingUrl,
          format: 'raw',
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        throw new SearchAdapterError('RATE_LIMITED', 'Bright Data rate limit reached.', 60);
      }
      if (!response.ok) {
        throw new SearchAdapterError(
          'UPSTREAM_UNAVAILABLE',
          `Bright Data API returned HTTP ${response.status}.`,
        );
      }

      const payload = await response.json();
      const items = normalizeBrightDataResults(query, payload);
      return {
        providerMode: 'brightdata',
        dataSource: 'verified_api',
        items,
      };
    } catch (err) {
      if (err instanceof SearchAdapterError) throw err;
      throw new SearchAdapterError(
        'UPSTREAM_UNAVAILABLE',
        err instanceof Error ? err.message : 'Failed to reach Bright Data API',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  async searchViaSerpApi(query) {
    if (!this.serpApiKey) {
      throw new SearchAdapterError(
        'SEARCH_API_KEY_MISSING',
        'SERPAPI_API_KEY is required when SEARCH_API_PROVIDER=serpapi.',
      );
    }

    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('engine', 'google_shopping');
    url.searchParams.set('q', query);
    url.searchParams.set('gl', 'in');
    url.searchParams.set('hl', 'en');
    url.searchParams.set('api_key', this.serpApiKey);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await this.fetchImpl(url.toString(), { signal: controller.signal });
      if (response.status === 429) {
        throw new SearchAdapterError('RATE_LIMITED', 'SerpApi rate limit reached.', 60);
      }
      if (!response.ok) {
        throw new SearchAdapterError(
          'UPSTREAM_UNAVAILABLE',
          `SerpApi returned HTTP ${response.status}.`,
        );
      }

      const payload = await response.json();
      if (payload.error) {
        throw new SearchAdapterError('UPSTREAM_ERROR', String(payload.error));
      }

      const items = normalizeSerpApiResults(query, payload.shopping_results || []);
      return {
        providerMode: 'serpapi',
        dataSource: 'verified_api',
        items,
      };
    } catch (err) {
      if (err instanceof SearchAdapterError) throw err;
      throw new SearchAdapterError(
        'UPSTREAM_UNAVAILABLE',
        err instanceof Error ? err.message : 'Failed to reach SerpApi',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetches all Indian store offers for a single product when the user opens
   * its Detailed Price Report (1 API call on tap, cached for SEARCH_CACHE_TTL_MS).
   */
  async fetchProductSellers(immersiveToken) {
    const token = String(immersiveToken || '').trim();
    if (!token) {
      throw new SearchAdapterError('INVALID_TOKEN', 'Immersive product token is required.');
    }
    if (!this.serpApiKey) {
      throw new SearchAdapterError(
        'SEARCH_API_KEY_MISSING',
        'SERPAPI_API_KEY is required to fetch multi-store sellers.',
      );
    }

    const cacheKey = `sellers::${token}`;
    if (this.cacheTtlMs > 0) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
        return { ...cached.value, cacheHit: true };
      }
    }

    const url = new URL('https://serpapi.com/search.json');
    url.searchParams.set('engine', 'google_immersive_product');
    url.searchParams.set('page_token', token);
    url.searchParams.set('api_key', this.serpApiKey);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await this.fetchImpl(url.toString(), { signal: controller.signal });
      if (!response.ok) {
        throw new SearchAdapterError(
          'UPSTREAM_UNAVAILABLE',
          `SerpApi immersive lookup returned HTTP ${response.status}.`,
        );
      }
      const payload = await response.json();
      const pr = payload.product_results || {};
      const rawStores = pr.stores || [];
      const observedAt = nowIsoUtc();

      const listings = rawStores
        .map((s) => {
          const num =
            typeof s.extracted_price === 'number'
              ? s.extracted_price
              : Number(String(s.price || '').replace(/[^0-9.]/g, ''));
          if (!Number.isFinite(num) || num <= 0) return null;

          const oldNum =
            typeof s.extracted_base_price === 'number' && s.extracted_base_price > num
              ? s.extracted_base_price
              : num;
          const retailerName = String(s.name || 'Online Store').trim();
          const retailerSlug = slugifyRetailer(retailerName);

          return {
            retailerSlug,
            retailerName,
            retailerSku: `${retailerSlug}-${pr.brand || 'web'}-${Math.round(num)}`,
            pricePaise: rupeesToPaise(num),
            originalPricePaise: rupeesToPaise(oldNum),
            currency: 'INR',
            availability: 'in_stock',
            productUrl: String(s.link || 'https://www.google.co.in/shopping'),
            dataSource: 'verified_api',
            lastCheckedAt: observedAt,
          };
        })
        .filter(Boolean);

      const reported = attachPriceReport({ listings });
      const specs = {};
      if (pr.brand) specs.Brand = String(pr.brand);
      if (pr.price_range) specs['Price Range'] = String(pr.price_range);
      if (pr.rating) specs.Rating = `${pr.rating} (${pr.reviews || 0} reviews)`;

      const value = {
        title: pr.title || null,
        listings: reported.listings,
        priceReport: reported.priceReport,
        lowestPricePaise: reported.lowestPricePaise,
        lowestRetailerName: reported.lowestRetailerName,
        specifications: specs,
      };

      if (this.cacheTtlMs > 0) {
        this.cache.set(cacheKey, {
          value,
          expiresAt: Date.now() + this.cacheTtlMs,
        });
      }

      return { ...value, cacheHit: false };
    } catch (err) {
      if (err instanceof SearchAdapterError) throw err;
      throw new SearchAdapterError(
        'UPSTREAM_UNAVAILABLE',
        err instanceof Error ? err.message : 'Failed to fetch multi-store sellers',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  searchLocalEphemeral(query, categorySlug) {
    const tokens = String(query || '')
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const observedAt = nowIsoUtc();

    const matched = EPHEMERAL_CATALOG.filter((item) => {
      if (categorySlug && item.categorySlug !== categorySlug) {
        return false;
      }
      if (tokens.length === 0) return true;
      const haystack = `${item.name} ${item.brand} ${item.modelNumber} ${item.variantLabel} ${item.categorySlug}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });

    const items = matched.map((item) => {
      const listings = item.listings.map((l) => ({
        retailerSlug: l.retailerSlug,
        retailerName: l.retailerName,
        retailerSku: l.retailerSku,
        pricePaise: rupeesToPaise(l.priceRupees),
        originalPricePaise: rupeesToPaise(l.originalPriceRupees),
        currency: 'INR',
        availability: l.availability,
        productUrl: `https://example.invalid/demo/${l.retailerSlug}/${l.retailerSku}`,
        dataSource: 'sample',
        lastCheckedAt: observedAt,
      }));

      return attachPriceReport({
        externalKey: item.externalKey,
        categorySlug: item.categorySlug,
        name: item.name,
        brand: item.brand,
        modelNumber: item.modelNumber,
        mpn: item.mpn,
        ramGb: item.ramGb ?? null,
        storageGb: item.storageGb ?? null,
        screenSizeInches: item.screenSizeInches ?? null,
        color: item.color ?? null,
        variantLabel: item.variantLabel,
        variantKey: buildVariantKey({
          ramGb: item.ramGb,
          storageGb: item.storageGb,
          screenSizeInches: item.screenSizeInches,
          color: item.color,
          extra: item.extraVariant,
        }),
        specifications: item.specifications,
        imageUrl: item.imageUrl,
        description: item.description,
        dataSource: 'sample',
        listings,
      });
    });

    return {
      providerMode: 'local_ephemeral',
      dataSource: 'sample',
      items,
    };
  }

  async checkProductPrice(product) {
    const query = `${product.brand} ${product.name} ${product.modelNumber}`;
    const result = await this.searchProducts({ query });
    const match =
      result.items.find(
        (item) =>
          item.modelNumber.toLowerCase() === product.modelNumber.toLowerCase() ||
          item.name.toLowerCase().includes(product.name.toLowerCase()),
      ) || result.items[0];

    if (!match || match.listings.length === 0) {
      return {
        providerMode: result.providerMode,
        dataSource: result.dataSource,
        observations: [],
      };
    }

    return {
      providerMode: result.providerMode,
      dataSource: result.dataSource,
      observations: match.listings,
    };
  }
}

module.exports = {
  WebSearchAdapter,
  SearchAdapterError,
  normalizeSerpApiResults,
  normalizeBrightDataResults,
  attachPriceReport,
};
