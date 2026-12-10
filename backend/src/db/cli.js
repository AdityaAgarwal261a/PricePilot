const { env } = require('../config/env');
const { openDatabase } = require('./connection');
const { runMigrations } = require('./migrator');
const { ensureSampleImages } = require('./sampleImages');
const { seedDatabase } = require('./seed');

function getDbConfig() {
  return {
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  };
}

async function main() {
  const [, , command, ...flags] = process.argv;

  switch (command) {
    case 'migrate': {
      const handle = await openDatabase(getDbConfig());
      try {
        const result = await runMigrations(handle.pool);
        console.log(
          `[db:migrate] v${result.previousVersion} -> v${result.currentVersion} (applied: ${
            result.appliedMigrations.length > 0 ? result.appliedMigrations.join(', ') : 'none'
          })`,
        );
      } finally {
        await handle.close();
      }
      break;
    }

    case 'seed': {
      const handle = await openDatabase(getDbConfig());
      try {
        await runMigrations(handle.pool);
        ensureSampleImages();
        const summary = await seedDatabase(handle.pool);
        console.log('[db:seed] Completed:', summary);
      } finally {
        await handle.close();
      }
      break;
    }

    case 'reset': {
      if (env.NODE_ENV === 'production') {
        throw new Error('[db:reset] Refusing to reset database when NODE_ENV=production.');
      }
      if (!flags.includes('--confirm')) {
        throw new Error(
          '[db:reset] Safety guard: pass --confirm (e.g. npm run db:reset -- --confirm) to drop & recreate the database.',
        );
      }
      const handle = await openDatabase(getDbConfig());
      try {
        await handle.pool.query(`DROP DATABASE IF EXISTS \`${handle.databaseName}\``);
        await handle.close();
        const fresh = await openDatabase(getDbConfig());
        try {
          const mig = await runMigrations(fresh.pool);
          ensureSampleImages();
          const seed = await seedDatabase(fresh.pool);
          console.log(`[db:reset] Reset complete at schema v${mig.currentVersion}.`, seed);
        } finally {
          await fresh.close();
        }
      } catch (err) {
        await handle.close();
        throw err;
      }
      break;
    }

    default:
      console.error('Usage: node src/db/cli.js <migrate|seed|reset --confirm>');
      process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
