const { Router } = require('express');
const { z } = require('zod');
const { AppError } = require('../middleware/errorHandler');
const { calculateDiscountPercent } = require('../utils/moneyAndTime');

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search query q is required').max(120),
  category: z.string().trim().optional(),
});

const trackBodySchema = z.object({
  product: z.object({
    categorySlug: z.string().trim().min(1).default('laptops'),
    name: z.string().trim().min(2).max(200),
    brand: z.string().trim().min(1).max(80),
    modelNumber: z.string().trim().min(1).max(80),
    mpn: z.string().trim().nullable().optional(),
    ramGb: z.number().int().positive().nullable().optional(),
    storageGb: z.number().int().positive().nullable().optional(),
    screenSizeInches: z.number().positive().nullable().optional(),
    color: z.string().trim().nullable().optional(),
    variantLabel: z.string().trim().min(1).max(120).default('Standard'),
    variantKey: z.string().trim().optional(),
    specifications: z.record(z.string()).optional().default({}),
    imageUrl: z.string().trim().optional().default('/images/laptop-lenovo-16.png'),
    description: z.string().trim().optional().default(''),
    dataSource: z.enum(['sample', 'verified_api']).default('sample'),
  }),
  listings: z
    .array(
      z.object({
        retailerSlug: z.string().trim().min(1),
        retailerName: z.string().trim().min(1),
        retailerSku: z.string().trim().nullable().optional(),
        sellerName: z.string().trim().optional(),
        pricePaise: z.number().int().min(0),
        originalPricePaise: z.number().int().min(0).optional(),
        availability: z.enum(['in_stock', 'limited_stock', 'out_of_stock']).default('in_stock'),
        productUrl: z.string().trim().optional(),
        dataSource: z.enum(['sample', 'verified_api']).default('sample'),
      }),
    )
    .min(1, 'At least one retailer listing is required to track a product'),
  targetPricePaise: z.number().int().positive('targetPricePaise must be > 0'),
  checkIntervalMinutes: z.number().int().min(1).max(1440).default(15),
  addToWishlist: z.boolean().optional().default(true),
});

function createSearchAndTrackRouter({ webSearchAdapter, trackService, authMiddleware }) {
  const router = Router();

  router.get('/search/live', async (req, res, next) => {
    try {
      const { q, category } = searchQuerySchema.parse(req.query);
      const result = await webSearchAdapter.searchProducts({ query: q, categorySlug: category });
      res.status(200).json({
        data: {
          query: q,
          providerMode: result.providerMode,
          cacheHit: Boolean(result.cacheHit),
          dataSource: result.dataSource,
          persistedToDatabase: false,
          items: result.items,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search/suggest', async (req, res, next) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) {
        res.status(200).json({ data: [] });
        return;
      }
      const result = await webSearchAdapter.searchProducts({ query: q });
      res.status(200).json({
        data: result.items.slice(0, 6).map((item) => ({
          externalKey: item.externalKey,
          label: `${item.name} (${item.modelNumber})`,
          brand: item.brand,
          categorySlug: item.categorySlug,
        })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/search/sellers', async (req, res, next) => {
    try {
      const token = String(req.query.token || '').trim();
      if (!token) {
        throw new AppError(400, 'MISSING_TOKEN', 'Query parameter "token" is required');
      }
      const data = await webSearchAdapter.fetchProductSellers(token);
      res.status(200).json({ data });
    } catch (err) {
      next(err);
    }
  });

  router.post('/track', authMiddleware.requireAuth, async (req, res, next) => {
    try {
      const body = trackBodySchema.parse(req.body);
      const tracked = await trackService.trackProduct({
        userId: req.user.id,
        ...body,
      });
      res.status(201).json({ data: tracked });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

function createCatalogRouter({
  categoryRepo,
  retailerRepo,
  productRepo,
  historyService,
  wishlistRepo,
  alertRepo,
  authMiddleware,
}) {
  const router = Router();

  router.get('/categories', async (_req, res, next) => {
    try {
      const categories = await categoryRepo.listActive();
      res.status(200).json({ data: categories });
    } catch (err) {
      next(err);
    }
  });

  router.get('/retailers', async (_req, res, next) => {
    try {
      const retailers = await retailerRepo.listActive();
      res.status(200).json({ data: retailers });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products/suggest', async (req, res, next) => {
    try {
      const q = String(req.query.q || '');
      const limit = Math.min(20, Math.max(1, Number(req.query.limit || 6)));
      const suggestions = await productRepo.suggest(q, limit);
      res.status(200).json({ data: suggestions });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products', async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(String(req.query.page || '1'), 10) || 1);
      const limit = Math.min(50, Math.max(1, Number.parseInt(String(req.query.limit || '20'), 10) || 20));
      const minPrice = req.query.minPrice !== undefined ? Number(req.query.minPrice) : undefined;
      const maxPrice = req.query.maxPrice !== undefined ? Number(req.query.maxPrice) : undefined;

      const result = await productRepo.search({
        q: req.query.q ? String(req.query.q) : undefined,
        categorySlug: req.query.category ? String(req.query.category) : undefined,
        brand: req.query.brand ? String(req.query.brand) : undefined,
        minPricePaise: Number.isFinite(minPrice) ? minPrice : undefined,
        maxPricePaise: Number.isFinite(maxPrice) ? maxPrice : undefined,
        trendingOnly: req.query.trending === 'true',
        sort: req.query.sort ? String(req.query.sort) : 'trending',
        page,
        limit,
      });

      res.status(200).json({
        data: result.items.map((item) => ({
          ...item,
          currency: 'INR',
          discountPercent:
            item.lowestPricePaise !== null && item.originalPricePaise !== null
              ? calculateDiscountPercent(item.lowestPricePaise, item.originalPricePaise)
              : 0,
        })),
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

  router.get('/products/:id', authMiddleware.optionalAuth, async (req, res, next) => {
    try {
      const productId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(productId) || productId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Product ID must be a positive integer');
      }

      const product = await productRepo.findById(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${productId} not found`);
      }

      let wishlistItemId = null;
      let activeAlert = null;
      if (req.user) {
        wishlistItemId = await wishlistRepo.findItemIdForProduct(req.user.id, productId);
        const userAlerts = await alertRepo.listForUser(req.user.id);
        const match = userAlerts.find((a) => a.productId === productId && a.status !== 'paused');
        if (match) {
          activeAlert = {
            id: match.id,
            targetPricePaise: match.targetPricePaise,
            status: match.status,
            checkIntervalMinutes: match.checkIntervalMinutes,
          };
        }
      }

      res.status(200).json({
        data: {
          ...product,
          currency: 'INR',
          discountPercent:
            product.lowestPricePaise !== null && product.originalPricePaise !== null
              ? calculateDiscountPercent(product.lowestPricePaise, product.originalPricePaise)
              : 0,
          wishlistItemId,
          activeAlert,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products/:id/prices', async (req, res, next) => {
    try {
      const productId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(productId) || productId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Product ID must be a positive integer');
      }

      const product = await productRepo.findById(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${productId} not found`);
      }

      const listings = await productRepo.listListings(productId);
      const bestDeal = listings.find((l) => l.availability !== 'out_of_stock') || null;

      res.status(200).json({
        data: {
          productId,
          bestDealListingId: bestDeal ? bestDeal.id : null,
          currency: 'INR',
          listings: listings.map((l) => ({
            ...l,
            discountPercent: calculateDiscountPercent(l.pricePaise, l.originalPricePaise),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/products/:id/history', async (req, res, next) => {
    try {
      const productId = Number.parseInt(req.params.id, 10);
      if (!Number.isInteger(productId) || productId <= 0) {
        throw new AppError(400, 'INVALID_ID', 'Product ID must be a positive integer');
      }

      const product = await productRepo.findById(productId);
      if (!product) {
        throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${productId} not found`);
      }

      const period = ['7d', '30d', '90d', 'all'].includes(String(req.query.period))
        ? String(req.query.period)
        : '30d';
      const retailerId =
        req.query.retailerId !== undefined ? Number.parseInt(String(req.query.retailerId), 10) : undefined;
      const verifiedOnly = req.query.verifiedOnly === 'true';

      const history = await historyService.getProductHistory({
        productId,
        period,
        retailerId: Number.isInteger(retailerId) ? retailerId : undefined,
        verifiedOnly,
      });

      res.status(200).json({ data: history });
    } catch (err) {
      next(err);
    }
  });

  return router;
}

module.exports = {
  createSearchAndTrackRouter,
  createCatalogRouter,
};
