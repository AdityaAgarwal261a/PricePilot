const mysql = require('mysql2/promise');

function sanitizeDbName(name) {
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(`Invalid MySQL database name "${name}". Use letters, numbers, or underscores only.`);
  }
  return name;
}

/**
 * Ensures the target MySQL database exists, then creates an async mysql2 connection pool
 * configured in UTC ('Z') so all DATETIME(3) timestamps are consistent across timezones.
 */
async function openDatabase(dbConfig) {
  const dbName = sanitizeDbName(dbConfig.database);

  const bootstrapConn = await mysql.createConnection({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    timezone: 'Z',
    multipleStatements: true,
  });

  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
  } finally {
    await bootstrapConn.end();
  }

  const pool = mysql.createPool({
    host: dbConfig.host,
    port: dbConfig.port,
    user: dbConfig.user,
    password: dbConfig.password,
    database: dbName,
    timezone: 'Z',
    waitForConnections: true,
    connectionLimit: 10,
    multipleStatements: true,
    supportBigNumbers: true,
    bigNumberStrings: false,
  });

  return {
    pool,
    databaseName: dbName,
    checkHealth: async () => {
      try {
        const [rows] = await pool.query('SELECT 1 AS ok');
        return rows[0]?.ok === 1;
      } catch {
        return false;
      }
    },
    close: async () => {
      await pool.end();
    },
  };
}

module.exports = {
  openDatabase,
};
