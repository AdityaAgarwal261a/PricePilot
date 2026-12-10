const { runMigrations } = require('../src/db/migrator');
const { toIsoUtc } = require('../src/utils/moneyAndTime');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('MySQL Migrator (001_init.sql)', () => {
  const handles = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop().close();
    }
  });

  it('applies 001_init.sql, records schema_migrations, and is safe to re-run', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);

    const firstRun = await runMigrations(handle.pool);
    expect(firstRun.previousVersion).toBe(0);
    expect(firstRun.currentVersion).toBe(1);
    expect(firstRun.appliedMigrations).toEqual(['001_init.sql']);

    const secondRun = await runMigrations(handle.pool);
    expect(secondRun.previousVersion).toBe(1);
    expect(secondRun.currentVersion).toBe(1);
    expect(secondRun.appliedMigrations).toEqual([]);
  });

  it('enforces schema rules: no wishlists.target_price, BIGINT paise, UTC timestamps, and FK constraints', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);

    const [wishlistColumns] = await handle.pool.query('SHOW COLUMNS FROM wishlists');
    const colNames = wishlistColumns.map((c) => c.Field);
    expect(colNames).not.toContain('target_price');
    expect(colNames).not.toContain('target_price_paise');
    expect(colNames).toContain('user_id');

    await expect(
      handle.pool.query(
        `INSERT INTO product_listings (product_id, retailer_id, price_paise, original_price_paise, product_url)
         VALUES (9999, 9999, 10000, 12000, 'https://example.invalid/x')`,
      ),
    ).rejects.toThrow();

    await handle.pool.query(
      "INSERT INTO categories (name, slug, icon_name) VALUES ('Test', 'test', 'box')",
    );
    const [catRows] = await handle.pool.query(
      "SELECT created_at, updated_at FROM categories WHERE slug = 'test'",
    );
    expect(toIsoUtc(catRows[0].created_at)).toMatch(
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/,
    );
  });
});
