const { Router } = require('express');
const { z } = require('zod');
const { AppError } = require('../middleware/errorHandler');

const addWishlistSchema = z.object({
  productId: z.number().int().positive(),
});

const createAlertSchema = z.object({
  productId: z.number().int().positive(),
  targetPricePaise: z.number().int().positive(),
  checkIntervalMinutes: z.number().int().min(1).max(1440).optional().default(15),
});

const updateAlertSchema = z.object({
  targetPricePaise: z.number().int().positive().optional(),
  status: z.enum(['active', 'paused']).optional(),
  checkIntervalMinutes: z.number().int().min(1).max(1440).optional(),
});

const simulatePriceSchema = z.object({
  productId: z.number().int().positive(),
  retailerId: z.number().int().positive().optional(),
  retailerSlug: z.string().trim().optional(),
  pricePaise: z.number().int().min(0),
  originalPricePaise: z.number().int().min(0).optional(),
  availability: z.enum(['in_stock', 'limited_stock', 'out_of_stock']).default('in_stock'),
});

function createUserTrackingRouter({
  wishlistRepo,
  alertRepo,
  notificationRepo,
  monitoringLogRepo,
  productRepo,
  priceMonitorJob,
  authMiddleware,
}) {
  const router = Router();
  const requireAuth = authMiddleware.requireAuth;

  // Wishlist
  router.get('/wishlist', requireAuth, async (req, res, next) => {
    try {
      const items = await wishlistRepo.listForUser(req.user.id);
      res.status(200).json({ data: items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/wishlist', requireAuth, async (req, res, next) => {
    try {
      const { productId } = addWishlistSchema.parse(req.body);
      const product = await productRepo.findById(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${productId} not found`);
      }

      const existing = await wishlistRepo.findItemIdForProduct(req.user.id, productId);
      if (existing) {
        throw new AppError(409, 'ALREADY_IN_WISHLIST', 'Product is already in your wishlist');
      }

      const created = await wishlistRepo.add(req.user.id, productId);
      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/wishlist/:id', requireAuth, async (req, res, next) => {
    try {
      const wishlistItemId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(wishlistItemId) || wishlistItemId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Wishlist item ID must be a positive integer');
      }
      const deleted = await wishlistRepo.deleteById(req.user.id, wishlistItemId);
      if (!deleted) {
        throw new AppError(404, 'WISHLIST_ITEM_NOT_FOUND', `Wishlist item ${wishlistItemId} not found`);
      }
      res.status(200).json({ data: { deleted: true, wishlistItemId } });
    } catch (err) {
      next(err);
    }
  });

  // Price Alerts
  router.get('/alerts', requireAuth, async (req, res, next) => {
    try {
      const status = ['active', 'triggered', 'paused'].includes(String(req.query.status))
        ? String(req.query.status)
        : undefined;
      const alerts = await alertRepo.listForUser(req.user.id, status);
      res.status(200).json({ data: alerts });
    } catch (err) {
      next(err);
    }
  });

  router.post('/alerts', requireAuth, async (req, res, next) => {
    try {
      const body = createAlertSchema.parse(req.body);
      const product = await productRepo.findById(body.productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${body.productId} not found`);
      }

      const created = await alertRepo.create({
        userId: req.user.id,
        productId: body.productId,
        targetPricePaise: body.targetPricePaise,
        checkIntervalMinutes: body.checkIntervalMinutes,
      });

      await monitoringLogRepo.appendLog({
        userId: req.user.id,
        productId: body.productId,
        alertId: created.id,
        eventType: 'TRACKING_STARTED',
        currentPricePaise: product.lowestPricePaise,
        message: `Created alert #${created.id} for ${product.name} (check every ${body.checkIntervalMinutes}m).`,
        dataSource: product.dataSource,
      });

      res.status(201).json({ data: created });
    } catch (err) {
      next(err);
    }
  });

  router.put('/alerts/:id', requireAuth, async (req, res, next) => {
    try {
      const alertId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(alertId) || alertId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Alert ID must be a positive integer');
      }
      const patch = updateAlertSchema.parse(req.body);
      const updated = await alertRepo.update(req.user.id, alertId, patch);
      if (!updated) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert ${alertId} not found`);
      }
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/alerts/:id', requireAuth, async (req, res, next) => {
    try {
      const alertId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(alertId) || alertId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Alert ID must be a positive integer');
      }
      const deleted = await alertRepo.delete(req.user.id, alertId);
      if (!deleted) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert ${alertId} not found`);
      }
      res.status(200).json({ data: { deleted: true, id: alertId } });
    } catch (err) {
      next(err);
    }
  });

  router.post('/alerts/:id/check-now', requireAuth, async (req, res, next) => {
    try {
      const alertId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(alertId) || alertId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Alert ID must be a positive integer');
      }
      const alert = await alertRepo.findByIdForUser(req.user.id, alertId);
      if (!alert) {
        throw new AppError(404, 'ALERT_NOT_FOUND', `Alert ${alertId} not found`);
      }
      const result = await priceMonitorJob.runOnce([alert.productId]);
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  });

  // Notifications
  router.get('/notifications', requireAuth, async (req, res, next) => {
    try {
      const unreadOnly = req.query.unreadOnly === 'true';
      const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
      const result = await notificationRepo.listForUser({
        userId: req.user.id,
        unreadOnly,
        page,
        limit,
      });

      res.status(200).json({
        data: result.items,
        unreadCount: result.unreadCount,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/notifications/:id/read', requireAuth, async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Notification ID must be a positive integer');
      }
      const updated = await notificationRepo.markRead(req.user.id, id);
      if (!updated) {
        throw new AppError(404, 'NOTIFICATION_NOT_FOUND', `Notification ${id} not found`);
      }
      res.status(200).json({ data: updated });
    } catch (err) {
      next(err);
    }
  });

  router.post('/notifications/read-all', requireAuth, async (req, res, next) => {
    try {
      const updatedCount = await notificationRepo.markAllRead(req.user.id);
      res.status(200).json({ data: { updatedCount } });
    } catch (err) {
      next(err);
    }
  });

  // Monitoring Activity Logs
  router.get('/logs', requireAuth, async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(String(req.query.limit || '30'), 10) || 30));
      const productId =
        req.query.productId !== undefined ? Number.parseInt(String(req.query.productId), 10) : undefined;
      const eventType = req.query.eventType ? String(req.query.eventType) : undefined;

      const result = await monitoringLogRepo.listForUser({
        userId: req.user.id,
        productId: Number.isInteger(productId) ? productId : undefined,
        eventType,
        page,
        limit,
      });

      res.status(200).json({
        data: result.items,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          totalPages: result.totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

function createDevRouter({ observationService, authMiddleware }) {
  const router = Router();

  router.post('/simulate-price', authMiddleware.optionalAuth, async (req, res, next) => {
    try {
      const body = simulatePriceSchema.parse(req.body);
      const outcome = await observationService.recordObservations({
        productId: body.productId,
        actorUserId: req.user?.id ?? null,
        observations: [
          {
            retailerId: body.retailerId,
            retailerSlug: body.retailerSlug || (!body.retailerId ? 'flipkart' : undefined),
            pricePaise: body.pricePaise,
            originalPricePaise: body.originalPricePaise,
            availability: body.availability,
            dataSource: 'sample',
          },
        ],
      });

      if (!outcome) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${body.productId} not found`);
      }

      res.status(200).json({ data: outcome });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = {
  createUserTrackingRouter,
  createDevRouter,
};
