const { WebSearchAdapter } = require('../src/adapters/webSearch.adapter');
const { createApp } = require('../src/app');
const { runMigrations } = require('../src/db/migrator');
const { seedReferenceDataIfEmpty } = require('../src/db/seed');
const { decideAlertTransition } = require('../src/services/alert.service');
const { calculateHistoryStats } = require('../src/services/history.service');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('Ephemeral Search, Track-on-Demand, Alert State Machine, History & Logs (MySQL)', () => {
  const handles = [];
  const servers = [];

  afterEach(async () => {
    while (servers.length > 0) {
      await new Promise((resolve) => servers.pop().close(() => resolve()));
    }
    while (handles.length > 0) {
      await handles.pop().close();
    }
  });

  async function startApp(customAdapter) {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);
    await seedReferenceDataIfEmpty(handle.pool);

    const app = createApp(handle, {
      nodeEnv: 'test',
      webSearchAdapter: customAdapter,
    });
    const server = app.listen(0, '127.0.0.1');
    servers.push(server);

    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const address = server.address();
    return { baseUrl: `http://127.0.0.1:${address.port}`, handle };
  }

  async function signupUser(baseUrl, email) {
    const res = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Tester', email, password: 'password123' }),
    });
    const body = await res.json();
    return body.data;
  }

  it('evaluates alert state machine transitions including re-arming and out-of-stock safety', () => {
    expect(
      decideAlertTransition({
        currentStatus: 'active',
        targetPricePaise: 6000000,
        lowestInStockPricePaise: 5999000,
      }),
    ).toBe('TRIGGER');

    expect(
      decideAlertTransition({
        currentStatus: 'triggered',
        targetPricePaise: 6000000,
        lowestInStockPricePaise: 5800000,
      }),
    ).toBe('NO_OP');

    expect(
      decideAlertTransition({
        currentStatus: 'triggered',
        targetPricePaise: 6000000,
        lowestInStockPricePaise: 6200000,
      }),
    ).toBe('REARM');

    expect(
      decideAlertTransition({
        currentStatus: 'triggered',
        targetPricePaise: 6000000,
        lowestInStockPricePaise: null,
      }),
    ).toBe('NO_OP');

    expect(
      decideAlertTransition({
        currentStatus: 'paused',
        targetPricePaise: 6000000,
        lowestInStockPricePaise: 5000000,
      }),
    ).toBe('NO_OP');
  });

  it('computes history statistics accurately in integer paise', () => {
    const stats = calculateHistoryStats([
      { pricePaise: 6500000 },
      { pricePaise: 6200000 },
      { pricePaise: 5999000 },
      { pricePaise: 5999000 },
    ]);
    expect(stats).toEqual({
      currentPricePaise: 5999000,
      previousPricePaise: 6200000,
      lowestPricePaise: 5999000,
      highestPricePaise: 6500000,
      averagePricePaise: 6174500,
    });
  });

  it('normalizes live SerpAPI Google Shopping India responses without writing to MySQL', async () => {
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        shopping_results: [
          {
            title: 'ASUS TUF Gaming A15 FA507NU Laptop',
            source: 'Amazon.in',
            extracted_price: 78990,
            extracted_old_price: 99990,
            product_id: 'serp-1',
            link: 'https://www.amazon.in/dp/demo',
            thumbnail: 'https://example.invalid/tuf.png',
          },
          {
            title: 'ASUS TUF Gaming A15 FA507NU Laptop',
            source: 'Flipkart',
            extracted_price: 77490,
            product_id: 'serp-2',
            link: 'https://www.flipkart.com/demo',
          },
        ],
      }),
    });

    const adapter = new WebSearchAdapter({
      provider: 'serpapi',
      serpApiKey: 'demo-key',
      fetchImpl: mockFetch,
    });

    const { baseUrl, handle } = await startApp(adapter);
    const searchRes = await fetch(`${baseUrl}/api/search/live?q=Asus+TUF+A15`);
    expect(searchRes.status).toBe(200);
    const body = await searchRes.json();
    expect(body.data.providerMode).toBe('serpapi');
    expect(body.data.dataSource).toBe('verified_api');
    expect(body.data.persistedToDatabase).toBe(false);
    expect(body.data.items).toHaveLength(1);
    expect(body.data.items[0].lowestPricePaise).toBe(7749000);
    expect(body.data.items[0].listings).toHaveLength(2);

    const [prodRows] = await handle.pool.query('SELECT COUNT(*) AS cnt FROM products');
    expect(Number(prodRows[0].cnt)).toBe(0);
  });

  it('saves on track only, triggers alerts on drop, deduplicates, re-arms, triggers again, and logs everything', async () => {
    const { baseUrl, handle } = await startApp();
    const userA = await signupUser(baseUrl, 'usera@example.com');
    const userB = await signupUser(baseUrl, 'userb@example.com');

    const searchRes = await fetch(`${baseUrl}/api/search/live?q=Asus+TUF+A15`);
    expect(searchRes.status).toBe(200);
    const searchBody = await searchRes.json();
    expect(searchBody.data.items.length).toBeGreaterThanOrEqual(1);
    const [beforeRows] = await handle.pool.query('SELECT COUNT(*) AS cnt FROM products');
    expect(Number(beforeRows[0].cnt)).toBe(0);

    const candidate = searchBody.data.items[0];

    const trackRes = await fetch(`${baseUrl}/api/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.token}`,
      },
      body: JSON.stringify({
        product: candidate,
        listings: candidate.listings,
        targetPricePaise: 7500000,
        checkIntervalMinutes: 5,
        addToWishlist: true,
      }),
    });
    expect(trackRes.status).toBe(201);
    const trackData = await trackRes.json();
    const productId = trackData.data.productId;
    const [afterRows] = await handle.pool.query('SELECT COUNT(*) AS cnt FROM products');
    expect(Number(afterRows[0].cnt)).toBe(1);

    const userBWishlist = await fetch(`${baseUrl}/api/wishlist`, {
      headers: { Authorization: `Bearer ${userB.token}` },
    });
    expect((await userBWishlist.json()).data).toHaveLength(0);

    const userAWishlist = await (
      await fetch(`${baseUrl}/api/wishlist`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    expect(userAWishlist.data).toHaveLength(1);
    expect(userAWishlist.data[0].activeAlert.targetPricePaise).toBe(7500000);

    const drop1 = await (
      await fetch(`${baseUrl}/api/dev/simulate-price`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.token}`,
        },
        body: JSON.stringify({
          productId,
          retailerSlug: 'flipkart',
          pricePaise: 7400000,
        }),
      })
    ).json();
    expect(drop1.data.triggeredAlertIds).toHaveLength(1);
    expect(drop1.data.notificationsCreated).toBe(1);

    const drop2 = await (
      await fetch(`${baseUrl}/api/dev/simulate-price`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.token}`,
        },
        body: JSON.stringify({
          productId,
          retailerSlug: 'flipkart',
          pricePaise: 7200000,
        }),
      })
    ).json();
    expect(drop2.data.notificationsCreated).toBe(0);

    for (const l of candidate.listings) {
      await fetch(`${baseUrl}/api/dev/simulate-price`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.token}`,
        },
        body: JSON.stringify({
          productId,
          retailerSlug: l.retailerSlug,
          pricePaise: 7900000,
        }),
      });
    }

    const alertsAfterRise = await (
      await fetch(`${baseUrl}/api/alerts`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    expect(alertsAfterRise.data[0].status).toBe('active');

    const drop3 = await (
      await fetch(`${baseUrl}/api/dev/simulate-price`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${userA.token}`,
        },
        body: JSON.stringify({
          productId,
          retailerSlug: 'flipkart',
          pricePaise: 7400000,
        }),
      })
    ).json();
    expect(drop3.data.notificationsCreated).toBe(1);

    const notifRes = await (
      await fetch(`${baseUrl}/api/notifications`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    expect(notifRes.data).toHaveLength(2);
    expect(notifRes.unreadCount).toBe(2);

    await fetch(`${baseUrl}/api/notifications/read-all`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${userA.token}` },
    });
    const notifAfterRead = await (
      await fetch(`${baseUrl}/api/notifications`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    expect(notifAfterRead.unreadCount).toBe(0);

    const logsRes = await (
      await fetch(`${baseUrl}/api/logs?productId=${productId}`, {
        headers: { Authorization: `Bearer ${userA.token}` },
      })
    ).json();
    const eventTypes = new Set(logsRes.data.map((l) => l.eventType));
    expect(eventTypes.has('TRACKING_STARTED')).toBe(true);
    expect(eventTypes.has('PRICE_DROPPED')).toBe(true);
    expect(eventTypes.has('ALERT_TRIGGERED')).toBe(true);
    expect(eventTypes.has('PRICE_INCREASED')).toBe(true);
    expect(eventTypes.has('ALERT_REARMED')).toBe(true);

    const verifiedHistory = await (
      await fetch(`${baseUrl}/api/products/${productId}/history?verifiedOnly=true`)
    ).json();
    expect(verifiedHistory.data.points).toHaveLength(0);
    expect(verifiedHistory.data.containsSampleData).toBe(false);
  });
});
