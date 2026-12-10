const { Router } = require('express');
const { WebSearchAdapter } = require('../adapters/webSearch.adapter');
const { createHealthController } = require('../controllers/health.controller');
const { createAuthMiddleware } = require('../middleware/auth.middleware');
const { MysqlAlertRepository } = require('../repositories/alert.repository');
const { MysqlAuthRepository } = require('../repositories/auth.repository');
const { MysqlCategoryRepository } = require('../repositories/category.repository');
const { MysqlMonitoringLogRepository } = require('../repositories/monitoringLog.repository');
const { MysqlNotificationRepository } = require('../repositories/notification.repository');
const { MysqlPriceHistoryRepository } = require('../repositories/priceHistory.repository');
const { MysqlProductRepository } = require('../repositories/product.repository');
const { MysqlRetailerRepository } = require('../repositories/retailer.repository');
const { MysqlUnitOfWork } = require('../repositories/unitOfWork');
const { MysqlWishlistRepository } = require('../repositories/wishlist.repository');
const { AlertService } = require('../services/alert.service');
const { AuthService } = require('../services/auth.service');
const { HistoryService } = require('../services/history.service');
const { PriceObservationService } = require('../services/priceObservation.service');
const { TrackService } = require('../services/track.service');
const { createPriceMonitorJob } = require('../jobs/priceMonitor.job');
const { createAuthRouter } = require('./auth.routes');
const { createCatalogRouter, createSearchAndTrackRouter } = require('./catalog.routes');
const { createDevRouter, createUserTrackingRouter } = require('./tracking.routes');

function createApiRouter(dbHandle, config = {}) {
  const pool = dbHandle.pool;
  const nodeEnv = config.nodeEnv ?? 'development';

  const unitOfWork = new MysqlUnitOfWork(pool);
  const authRepo = new MysqlAuthRepository(unitOfWork);
  const categoryRepo = new MysqlCategoryRepository(unitOfWork);
  const retailerRepo = new MysqlRetailerRepository(unitOfWork);
  const productRepo = new MysqlProductRepository(unitOfWork);
  const historyRepo = new MysqlPriceHistoryRepository(unitOfWork);
  const wishlistRepo = new MysqlWishlistRepository(unitOfWork);
  const alertRepo = new MysqlAlertRepository(unitOfWork);
  const notificationRepo = new MysqlNotificationRepository(unitOfWork);
  const monitoringLogRepo = new MysqlMonitoringLogRepository(unitOfWork);

  const authService = new AuthService(authRepo);
  const authMiddleware = createAuthMiddleware(authService);
  const historyService = new HistoryService(historyRepo);
  const alertService = new AlertService({
    alertRepo,
    notificationRepo,
    monitoringLogRepo,
  });
  const observationService = new PriceObservationService({
    unitOfWork,
    historyRepo,
    alertService,
    monitoringLogRepo,
  });
  const trackService = new TrackService({
    unitOfWork,
    historyRepo,
    monitoringLogRepo,
  });

  const webSearchAdapter =
    config.webSearchAdapter ||
    new WebSearchAdapter({
      provider: config.searchApiProvider ?? 'auto',
      brightDataApiKey: config.brightDataApiKey ?? '',
      brightDataZone: config.brightDataZone ?? 'serp_api1',
      serpApiKey: config.serpApiKey ?? '',
      cacheTtlMs: config.searchCacheTtlMs ?? 10 * 60 * 1000,
    });

  const priceMonitorJob = createPriceMonitorJob({
    unitOfWork,
    alertRepo,
    webSearchAdapter,
    observationService,
    monitoringLogRepo,
  });

  const router = Router();

  router.get('/health', createHealthController(dbHandle, webSearchAdapter));
  router.use('/auth', createAuthRouter(authService, authMiddleware));
  router.use(
    createSearchAndTrackRouter({
      webSearchAdapter,
      trackService,
      authMiddleware,
    }),
  );
  router.use(
    createCatalogRouter({
      categoryRepo,
      retailerRepo,
      productRepo,
      historyService,
      wishlistRepo,
      alertRepo,
      authMiddleware,
    }),
  );
  router.use(
    createUserTrackingRouter({
      wishlistRepo,
      alertRepo,
      notificationRepo,
      monitoringLogRepo,
      productRepo,
      priceMonitorJob,
      authMiddleware,
    }),
  );

  if (nodeEnv === 'development' || nodeEnv === 'test') {
    router.use('/dev', createDevRouter({ observationService, authMiddleware }));
  }

  return { router, priceMonitorJob };
}

module.exports = {
  createApiRouter,
};
