const { toIsoUtc, toMysqlDate } = require('../utils/moneyAndTime');

class MysqlAuthRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async findUserByEmail(email) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, name, email, password_hash, notifications_enabled, is_active, created_at, updated_at
       FROM users
       WHERE LOWER(email) = LOWER(?)`,
      [email.trim()],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      notificationsEnabled: row.notifications_enabled === 1,
      isActive: row.is_active === 1,
      createdAt: toIsoUtc(row.created_at),
      updatedAt: toIsoUtc(row.updated_at),
    };
  }

  async findUserById(userId) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, name, email, notifications_enabled, is_active, created_at, updated_at
       FROM users
       WHERE id = ? AND is_active = 1`,
      [userId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      notificationsEnabled: row.notifications_enabled === 1,
      isActive: row.is_active === 1,
      createdAt: toIsoUtc(row.created_at),
      updatedAt: toIsoUtc(row.updated_at),
    };
  }

  async createUser({ id, name, email, passwordHash }) {
    const now = toMysqlDate();
    await this.uow.getRunner().query(
      `INSERT INTO users (id, name, email, password_hash, created_at, updated_at)
       VALUES (?, ?, LOWER(?), ?, ?, ?)`,
      [id, name.trim(), email.trim(), passwordHash, now, now],
    );
    return this.findUserById(id);
  }

  async updatePreferences(userId, { name, notificationsEnabled }) {
    const updates = [];
    const params = [];

    if (name !== undefined) {
      updates.push('name = ?');
      params.push(name.trim());
    }
    if (notificationsEnabled !== undefined) {
      updates.push('notifications_enabled = ?');
      params.push(notificationsEnabled ? 1 : 0);
    }

    if (updates.length > 0) {
      updates.push('updated_at = ?');
      params.push(toMysqlDate(), userId);
      await this.uow.getRunner().query(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    return this.findUserById(userId);
  }

  async createSession({ userId, tokenHash, expiresAt }) {
    await this.uow.getRunner().query(
      'INSERT INTO user_sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)',
      [userId, tokenHash, toMysqlDate(expiresAt)],
    );
  }

  async findSessionUser(tokenHash, currentDate = new Date()) {
    const [rows] = await this.uow.getRunner().query(
      `SELECT u.id, u.name, u.email, u.notifications_enabled, u.is_active, u.created_at, u.updated_at
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.is_active = 1`,
      [tokenHash, toMysqlDate(currentDate)],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      notificationsEnabled: row.notifications_enabled === 1,
      isActive: row.is_active === 1,
      createdAt: toIsoUtc(row.created_at),
      updatedAt: toIsoUtc(row.updated_at),
    };
  }

  async deleteSession(tokenHash) {
    const [res] = await this.uow
      .getRunner()
      .query('DELETE FROM user_sessions WHERE token_hash = ?', [tokenHash]);
    return res.affectedRows > 0;
  }
}

module.exports = {
  MysqlAuthRepository,
};
