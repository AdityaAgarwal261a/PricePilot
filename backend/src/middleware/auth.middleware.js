const { AppError } = require('./errorHandler');

function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const [scheme, token] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token) return null;
  return token.trim();
}

function createAuthMiddleware(authService) {
  async function requireAuth(req, _res, next) {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication required. Please log in.');
      }

      const user = await authService.authenticateToken(token);
      if (!user) {
        throw new AppError(401, 'INVALID_SESSION', 'Session expired or invalid. Please log in.');
      }

      req.user = user;
      req.authToken = token;
      next();
    } catch (err) {
      next(err);
    }
  }

  async function optionalAuth(req, _res, next) {
    try {
      const token = extractBearerToken(req);
      if (token) {
        req.user = await authService.authenticateToken(token);
        req.authToken = token;
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  return { requireAuth, optionalAuth };
}

/**
 * Lightweight self-hosted sliding-window rate limiter (no external Redis/API needed).
 */
function createRateLimiter({ windowMs, maxRequests }) {
  const buckets = new Map();

  return (req, _res, next) => {
    const key = req.ip || 'unknown';
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (buckets.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= maxRequests) {
      next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please wait a moment and try again.'));
      return;
    }

    timestamps.push(now);
    buckets.set(key, timestamps);
    next();
  };
}

module.exports = {
  createAuthMiddleware,
  createRateLimiter,
};
