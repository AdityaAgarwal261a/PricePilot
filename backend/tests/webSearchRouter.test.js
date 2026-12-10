const {
  WebSearchAdapter,
  attachPriceReport,
} = require('../src/adapters/webSearch.adapter');

describe('Multi-Vendor Web Search Router, Failover, Cache & Price Report', () => {
  it('computes detailed ephemeral priceReport stats accurately', () => {
    const reported = attachPriceReport({
      externalKey: 'realme-test',
      name: 'Realme GT 6T',
      listings: [
        { retailerName: 'Amazon India', pricePaise: 3099900, originalPricePaise: 3399900, availability: 'in_stock' },
        { retailerName: 'Flipkart', pricePaise: 2999900, originalPricePaise: 3399900, availability: 'in_stock' },
        { retailerName: 'Croma', pricePaise: 3299900, originalPricePaise: 3399900, availability: 'in_stock' },
        { retailerName: 'Out Store', pricePaise: 2500000, originalPricePaise: 3399900, availability: 'out_of_stock' },
      ],
    });

    expect(reported.lowestPricePaise).toBe(2999900);
    expect(reported.lowestRetailerName).toBe('Flipkart');
    expect(reported.priceReport).toEqual({
      lowestPricePaise: 2999900,
      highestPricePaise: 3299900,
      averagePricePaise: 3133233,
      maxSavingsPaise: 300000,
      maxDiscountPercent: 12,
      storeCount: 4,
      inStockCount: 3,
    });
  });

  it('normalizes Bright Data Google Shopping results and serves subsequent identical queries from 10m RAM cache', async () => {
    let fetchCalls = 0;
    const mockFetch = async (url) => {
      fetchCalls += 1;
      expect(url).toBe('https://api.brightdata.com/request');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          shopping: [
            {
              title: 'Realme 13 Pro 5G RMX3921',
              merchant: 'Flipkart',
              price: 26999,
              original_price: 30999,
              id: 'bd-1',
            },
            {
              title: 'Realme 13 Pro 5G RMX3921',
              merchant: 'Amazon.in',
              price: 27499,
              original_price: 30999,
              id: 'bd-2',
            },
          ],
        }),
      };
    };

    const adapter = new WebSearchAdapter({
      provider: 'auto',
      brightDataApiKey: 'bd-key',
      serpApiKey: 'serp-key',
      cacheTtlMs: 600_000,
      fetchImpl: mockFetch,
    });

    const first = await adapter.searchProducts({ query: 'Realme 13 Pro' });
    expect(first.providerMode).toBe('brightdata');
    expect(first.cacheHit).toBe(false);
    expect(first.dataSource).toBe('verified_api');
    expect(first.items).toHaveLength(1);
    expect(first.items[0].priceReport.storeCount).toBe(2);
    expect(first.items[0].priceReport.lowestPricePaise).toBe(2699900);

    // Second identical search must hit RAM cache (0 extra fetch calls)
    const second = await adapter.searchProducts({ query: '  realme 13 pro ' });
    expect(second.cacheHit).toBe(true);
    expect(fetchCalls).toBe(1);
  });

  it('fails over automatically from Bright Data (429) to SerpApi (200)', async () => {
    const calledUrls = [];
    const mockFetch = async (url) => {
      calledUrls.push(String(url));
      if (String(url).includes('brightdata.com')) {
        return { ok: false, status: 429, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          shopping_results: [
            {
              title: 'Lenovo Legion 5 16IRX9',
              source: 'Croma',
              extracted_price: 114990,
              product_id: 'sp-1',
            },
          ],
        }),
      };
    };

    const adapter = new WebSearchAdapter({
      provider: 'auto',
      brightDataApiKey: 'bd-key',
      serpApiKey: 'serp-key',
      fetchImpl: mockFetch,
    });

    const result = await adapter.searchProducts({ query: 'Lenovo Legion 5' });
    expect(calledUrls).toHaveLength(2);
    expect(calledUrls[0]).toContain('brightdata.com');
    expect(calledUrls[1]).toContain('serpapi.com');
    expect(result.providerMode).toBe('serpapi');
    expect(result.dataSource).toBe('verified_api');
    expect(result.items[0].lowestPricePaise).toBe(11499000);
  });

  it('fetches multi-store sellers via SerpApi immersive token and caches them in RAM', async () => {
    let calls = 0;
    const mockFetch = async () => {
      calls += 1;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          product_results: {
            title: 'Lenovo IdeaPad Slim 5',
            brand: 'Lenovo',
            price_range: '₹68,000 - ₹96,990',
            rating: 4.5,
            reviews: 120,
            stores: [
              { name: 'amazon.in', extracted_price: 76990, link: 'https://amazon.in/x' },
              { name: 'Flipkart', extracted_price: 74990, link: 'https://flipkart.com/x' },
              { name: 'Croma', extracted_price: 79990, link: 'https://croma.com/x' },
            ],
          },
        }),
      };
    };

    const adapter = new WebSearchAdapter({
      provider: 'serpapi',
      serpApiKey: 'serp-key',
      cacheTtlMs: 600_000,
      fetchImpl: mockFetch,
    });

    const first = await adapter.fetchProductSellers('tok-123');
    expect(first.cacheHit).toBe(false);
    expect(first.listings).toHaveLength(3);
    expect(first.lowestPricePaise).toBe(7499000);
    expect(first.lowestRetailerName).toBe('Flipkart');
    expect(first.priceReport.maxSavingsPaise).toBe(500000);

    const second = await adapter.fetchProductSellers('tok-123');
    expect(second.cacheHit).toBe(true);
    expect(calls).toBe(1);
  });
});
