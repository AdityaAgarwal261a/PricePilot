const { createApp } = require('../src/app');
const { runMigrations } = require('../src/db/migrator');
const { seedReferenceDataIfEmpty } = require('../src/db/seed');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('Self-Hosted Authentication API (MySQL)', () => {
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

  async function startTestServer() {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);
    await seedReferenceDataIfEmpty(handle.pool);

    const app = createApp(handle, { nodeEnv: 'test' });
    const server = app.listen(0, '127.0.0.1');
    servers.push(server);

    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const address = server.address();
    return { baseUrl: `http://127.0.0.1:${address.port}`, handle };
  }

  it('supports signup, duplicate rejection, login, protected /me, preference updates, and logout', async () => {
    const { baseUrl } = await startTestServer();

    const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
    expect(unauthRes.status).toBe(401);

    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav',
        email: 'Aarav@Example.com',
        password: 'password123',
      }),
    });
    expect(signupRes.status).toBe(201);
    const signupData = await signupRes.json();
    expect(signupData.data.user.email).toBe('aarav@example.com');
    expect(signupData.data.token).toBeTruthy();

    const dupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Aarav 2',
        email: 'aarav@example.com',
        password: 'password123',
      }),
    });
    expect(dupRes.status).toBe(409);

    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aarav@example.com', password: 'wrong' }),
    });
    expect(badLogin.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'aarav@example.com', password: 'password123' }),
    });
    expect(loginRes.status).toBe(200);
    const loginData = await loginRes.json();
    const token = loginData.data.token;

    const prefRes = await fetch(`${baseUrl}/api/auth/preferences`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ notificationsEnabled: false }),
    });
    expect(prefRes.status).toBe(200);
    const prefData = await prefRes.json();
    expect(prefData.data.user.notificationsEnabled).toBe(false);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogout = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(afterLogout.status).toBe(401);
  });
});
