const crypto = require('crypto');
const { AppError } = require('../middleware/errorHandler');
const {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} = require('../utils/password');

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

class AuthService {
  constructor(authRepo) {
    this.authRepo = authRepo;
  }

  async signup({ name, email, password }) {
    const existing = await this.authRepo.findUserByEmail(email);
    if (existing) {
      throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
    }

    const passwordHash = await hashPassword(password);
    const userId = crypto.randomUUID();
    const user = await this.authRepo.createUser({
      id: userId,
      name,
      email,
      passwordHash,
    });

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await this.authRepo.createSession({
      userId: user.id,
      tokenHash: hashSessionToken(token),
      expiresAt,
    });

    return { user, token, expiresAt };
  }

  async login({ email, password }) {
    const userWithHash = await this.authRepo.findUserByEmail(email);
    if (!userWithHash || !userWithHash.isActive) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isValid = await verifyPassword(password, userWithHash.passwordHash);
    if (!isValid) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const token = generateSessionToken();
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
    await this.authRepo.createSession({
      userId: userWithHash.id,
      tokenHash: hashSessionToken(token),
      expiresAt,
    });

    const user = {
      id: userWithHash.id,
      name: userWithHash.name,
      email: userWithHash.email,
      notificationsEnabled: userWithHash.notificationsEnabled,
      isActive: userWithHash.isActive,
      createdAt: userWithHash.createdAt,
      updatedAt: userWithHash.updatedAt,
    };

    return { user, token, expiresAt };
  }

  async authenticateToken(rawToken) {
    if (!rawToken) return null;
    return this.authRepo.findSessionUser(hashSessionToken(rawToken));
  }

  async logout(rawToken) {
    if (!rawToken) return false;
    return this.authRepo.deleteSession(hashSessionToken(rawToken));
  }

  async updatePreferences(userId, patch) {
    const updated = await this.authRepo.updatePreferences(userId, patch);
    if (!updated) {
      throw new AppError(404, 'USER_NOT_FOUND', 'User account not found');
    }
    return updated;
  }
}

module.exports = {
  AuthService,
};
