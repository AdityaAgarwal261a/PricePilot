const { Router } = require('express');
const { createAuthController } = require('../controllers/auth.controller');
const { createRateLimiter } = require('../middleware/auth.middleware');

function createAuthRouter(authService, authMiddleware) {
  const router = Router();
  const controller = createAuthController(authService);
  const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25 });

  router.post('/signup', authLimiter, controller.signup);
  router.post('/login', authLimiter, controller.login);
  router.post('/logout', authMiddleware.requireAuth, controller.logout);
  router.get('/me', authMiddleware.requireAuth, controller.me);
  router.patch('/preferences', authMiddleware.requireAuth, controller.updatePreferences);

  return router;
}

module.exports = {
  createAuthRouter,
};
