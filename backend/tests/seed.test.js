const { runMigrations } = require('../src/db/migrator');
const { seedDatabase } = require('../src/db/seed');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('MySQL Sample Seeder', () => {
  const handles = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop().close();
    }
  });

  it('seeds categories, retailers, canonical variants, and deterministic history idempotently', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);

    const first = await seedDatabase(handle.pool);
    expect(first.categoriesSeeded).toBe(5);
    expect(first.retailersSeeded).toBe(4);
    expect(first.productsSeeded).toBe(3);
    expect(first.listingsSeeded).toBe(9);
    expect(first.historyPointsInserted).toBe(108);

    const second = await seedDatabase(handle.pool);
    expect(second.categoriesSeeded).toBe(0);
    expect(second.retailersSeeded).toBe(0);
    expect(second.productsSeeded).toBe(0);
    expect(second.listingsSeeded).toBe(0);
    expect(second.historyPointsInserted).toBe(0);

    const [lenovoVariants] = await handle.pool.query(
      "SELECT variant_key FROM products WHERE brand = 'Lenovo' AND model_number = '14IAH8'",
    );
    expect(lenovoVariants).toHaveLength(2);
    expect(lenovoVariants.map((v) => v.variant_key).sort()).toEqual([
      'ram:16|storage:512|size:14|color:arctic_grey',
      'ram:8|storage:512|size:14|color:arctic_grey',
    ]);
  });
});
