const { runMigrations } = require('../src/db/migrator');
const { seedDatabase } = require('../src/db/seed');
const { MysqlCategoryRepository } = require('../src/repositories/category.repository');
const { MysqlPriceHistoryRepository } = require('../src/repositories/priceHistory.repository');
const { MysqlProductRepository } = require('../src/repositories/product.repository');
const { MysqlRetailerRepository } = require('../src/repositories/retailer.repository');
const { MysqlUnitOfWork } = require('../src/repositories/unitOfWork');
const { createCleanTestDb } = require('./mysqlTestHelper');

describe('MySQL Async Repositories and UnitOfWork', () => {
  const handles = [];

  afterEach(async () => {
    while (handles.length > 0) {
      await handles.pop().close();
    }
  });

  it('searches, filters, sorts, and suggests products accurately via MySQL repositories', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);
    await seedDatabase(handle.pool);

    const uow = new MysqlUnitOfWork(handle.pool);
    const categoryRepo = new MysqlCategoryRepository(uow);
    const retailerRepo = new MysqlRetailerRepository(uow);
    const productRepo = new MysqlProductRepository(uow);
    const historyRepo = new MysqlPriceHistoryRepository(uow);

    const categories = await categoryRepo.listActive();
    const retailers = await retailerRepo.listActive();
    expect(categories).toHaveLength(5);
    expect(retailers).toHaveLength(4);

    const laptopSearch = await productRepo.search({
      categorySlug: 'laptops',
      sort: 'price_asc',
      page: 1,
      limit: 10,
    });
    expect(laptopSearch.total).toBe(2);
    expect(laptopSearch.items[0].name).toBe('Lenovo IdeaPad Slim 5');
    expect(laptopSearch.items[0].lowestPricePaise).toBe(5499000);

    const suggestions = await productRepo.suggest('iPhone', 5);
    expect(suggestions.length).toBe(1);

    const firstId = laptopSearch.items[0].id;
    const detail = await productRepo.findById(firstId);
    expect(detail).not.toBeNull();
    expect(detail.specifications.RAM).toBe('8GB LPDDR5');

    const listings = await productRepo.listListings(firstId);
    expect(listings).toHaveLength(3);
    expect(listings[listings.length - 1].availability).toBe('out_of_stock');

    const sampleHistory = await historyRepo.listForProduct({ productId: firstId });
    expect(sampleHistory.length).toBe(36);
    const verifiedHistory = await historyRepo.listForProduct({
      productId: firstId,
      verifiedOnly: true,
    });
    expect(verifiedHistory).toHaveLength(0);
  });

  it('rolls back UnitOfWork transaction cleanly on error', async () => {
    const handle = await createCleanTestDb();
    handles.push(handle);
    await runMigrations(handle.pool);
    await seedDatabase(handle.pool);

    const uow = new MysqlUnitOfWork(handle.pool);
    const historyRepo = new MysqlPriceHistoryRepository(uow);
    const before = await historyRepo.listForProduct({ productId: 1 });

    await expect(
      uow.runInTransaction(async () => {
        await historyRepo.insertObservation({
          productId: 1,
          retailerId: 1,
          listingId: 1,
          pricePaise: 5000000,
          originalPricePaise: 7899000,
          availability: 'in_stock',
          dataSource: 'sample',
          recordedAt: new Date(),
        });
        throw new Error('Simulated failure after insert');
      }),
    ).rejects.toThrow('Simulated failure after insert');

    const after = await historyRepo.listForProduct({ productId: 1 });
    expect(after).toHaveLength(before.length);
  });
});
