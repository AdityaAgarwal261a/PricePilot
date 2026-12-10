const { createApp } = require('../src/app');
const { parseEnv } = require('../src/config/env');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('Phase 1 Backend Smoke Tests (MySQL)', () => {
  const handles = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop().close();
    }
  });

  it('validates environment variables and rejects invalid PORT', () => {
    const valid = parseEnv({ PORT: '4500', HOST: '0.0.0.0', DB_NAME: 'pricepilot' });
    expect(valid.PORT).toBe(4500);
    expect(valid.HOST).toBe('0.0.0.0');
    expect(valid.DB_PORT).toBe(3306);

    expect(() => parseEnv({ PORT: '99999' })).toThrow('Invalid environment configuration');
  });

  it('connects to local MySQL on port 3306 and passes health check', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);

    expect(await handle.checkHealth()).toBe(true);
  });

  it('serves GET /api/health with engine=mysql, ISO UTC timestamp, and standard 404 JSON', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);

    const app = createApp(handle);
    const server = app.listen(0, '127.0.0.1');

    await new Promise((resolve, reject) => {
      server.once('listening', () => resolve());
      server.once('error', (err) => reject(err));
    });

    try {
      const address = server.address();
      const baseUrl = `http://127.0.0.1:${address.port}`;

      const healthRes = await fetch(`${baseUrl}/api/health`);
      expect(healthRes.status).toBe(200);
      const healthBody = await healthRes.json();
      expect(healthBody.status).toBe('ok');
      expect(healthBody.database).toBe('connected');
      expect(healthBody.engine).toBe('mysql');
      expect(healthBody.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);

      const notFoundRes = await fetch(`${baseUrl}/api/does-not-exist`);
      expect(notFoundRes.status).toBe(404);
      const notFoundBody = await notFoundRes.json();
      expect(notFoundBody.error.code).toBe('NOT_FOUND');
    } finally {
      await new Promise((resolve) => server.close(() => resolve()));
    }
  });
});
