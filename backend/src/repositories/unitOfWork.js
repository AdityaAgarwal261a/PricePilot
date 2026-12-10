const { AsyncLocalStorage } = require('async_hooks');

/**
 * Provides an async MySQL transaction boundary using AsyncLocalStorage so
 * repositories automatically run on the active transaction connection when inside
 * `runInTransaction(...)`, or on the shared pool otherwise.
 */
class MysqlUnitOfWork {
  constructor(pool) {
    this.pool = pool;
    this.als = new AsyncLocalStorage();
  }

  getRunner() {
    return this.als.getStore() ?? this.pool;
  }

  async runInTransaction(work) {
    const existingConn = this.als.getStore();
    if (existingConn) {
      return work();
    }

    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await this.als.run(conn, work);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }
}

module.exports = {
  MysqlUnitOfWork,
};
