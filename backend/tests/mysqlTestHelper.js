const { env } = require('../src/config/env');
const { openDatabase } = require('../src/db/connection');

const TEST_DB_NAME = 'pricepilot_test';

async function createCleanTestDb() {
  const handle = await openDatabase({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: TEST_DB_NAME,
  });

  await handle.pool.query(`DROP DATABASE IF EXISTS \`${TEST_DB_NAME}\``);
  await handle.close();

  return openDatabase({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: TEST_DB_NAME,
  });
}

module.exports = {
  createCleanTestDb,
  TEST_DB_NAME,
};
