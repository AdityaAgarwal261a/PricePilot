const { createApp } = require('./app');
const { env } = require('./config/env');
const { openDatabase } = require('./db/connection');
const { runMigrations } = require('./db/migrator');
const { ensureSampleImages } = require('./db/sampleImages');
const { seedReferenceDataIfEmpty } = require('./db/seed');

async function bootstrap() {
  const dbHandle = await openDatabase({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
  });

  const migrationResult = await runMigrations(dbHandle.pool);
  ensureSampleImages();
  await seedReferenceDataIfEmpty(dbHandle.pool);

  const app = createApp(dbHandle, {
    nodeEnv: env.NODE_ENV,
    searchApiProvider: env.SEARCH_API_PROVIDER,
    brightDataApiKey: env.BRIGHTDATA_API_KEY,
    brightDataZone: env.BRIGHTDATA_ZONE,
    serpApiKey: env.SERPAPI_API_KEY,
    searchCacheTtlMs: env.SEARCH_CACHE_TTL_MS,
  });

  const monitorTask = app.locals.priceMonitorJob.start(env.CRON_INTERVAL);

  const server = app.listen(env.PORT, env.HOST, () => {
    console.log(
      `[PricePilot] Backend listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`,
    );
    console.log(
      `[PricePilot] MySQL ready on ${env.DB_HOST}:${env.DB_PORT}/${dbHandle.databaseName} (schema v${migrationResult.currentVersion})`,
    );
    console.log(
      `[PricePilot] Search provider mode: ${env.SEARCH_API_PROVIDER} | Cron: "${env.CRON_INTERVAL}"`,
    );
  });

  const shutdown = (signal) => {
    console.log(`\n[PricePilot] Received ${signal}. Shutting down gracefully...`);
    monitorTask.stop();
    server.close(async () => {
      await dbHandle.close();
      console.log('[PricePilot] Cron stopped, HTTP server and MySQL pool closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[PricePilot] Failed to start backend:', err);
  process.exit(1);
});
