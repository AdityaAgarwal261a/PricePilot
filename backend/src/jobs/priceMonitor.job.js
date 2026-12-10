const cron = require('node-cron');
const { SearchAdapterError } = require('../adapters/webSearch.adapter');

/**
 * Scheduled price monitoring runner.
 * Re-entrancy safe: skips a tick if the previous run is still active.
 */
function createPriceMonitorJob({
  unitOfWork,
  alertRepo,
  webSearchAdapter,
  observationService,
  monitoringLogRepo,
}) {
  let isRunning = false;

  async function runOnce(forceProductIds = null) {
    if (isRunning) {
      console.log('[PriceMonitor] Skipping run: previous check cycle is still running.');
      return { skipped: true, productsChecked: 0, alertsTriggered: 0 };
    }

    isRunning = true;
    const now = new Date();
    let productsChecked = 0;
    let alertsTriggered = 0;

    try {
      const dueProductIds = forceProductIds ?? (await alertRepo.listDueAlerts(now));

      for (const productId of dueProductIds) {
        const [rows] = await unitOfWork
          .getRunner()
          .query('SELECT id, name, brand, model_number FROM products WHERE id = ? AND is_active = 1', [
            productId,
          ]);
        const product = rows[0];
        if (!product) continue;

        try {
          const checkResult = await webSearchAdapter.checkProductPrice({
            name: product.name,
            brand: product.brand,
            modelNumber: product.model_number,
          });

          if (checkResult.observations.length > 0) {
            const outcome = await observationService.recordObservations({
              productId: product.id,
              observations: checkResult.observations,
            });
            alertsTriggered += outcome?.triggeredAlertIds.length ?? 0;
          } else {
            await monitoringLogRepo.appendLog({
              productId: product.id,
              eventType: 'PRICE_CHECKED',
              message: `Scheduled check found no new listings for ${product.name}.`,
              dataSource: checkResult.dataSource,
              createdAt: now,
            });
          }

          await alertRepo.advanceCheckScheduleForProduct(product.id, new Date());
          productsChecked += 1;
        } catch (err) {
          const eventType =
            err instanceof SearchAdapterError && err.code === 'RATE_LIMITED'
              ? 'CHECK_BLOCKED'
              : 'ERROR';
          await monitoringLogRepo.appendLog({
            productId: product.id,
            eventType,
            message: err instanceof Error ? err.message : 'Scheduled check failed',
            dataSource: 'sample',
            createdAt: new Date(),
          });
          await alertRepo.advanceCheckScheduleForProduct(product.id, new Date());
        }
      }

      if (productsChecked > 0) {
        console.log(
          `[PriceMonitor] Checked ${productsChecked} product(s), triggered ${alertsTriggered} alert(s).`,
        );
      }

      return { skipped: false, productsChecked, alertsTriggered };
    } finally {
      isRunning = false;
    }
  }

  function start(cronExpression) {
    return cron.schedule(cronExpression, () => {
      void runOnce();
    });
  }

  return {
    runOnce,
    start,
  };
}

module.exports = {
  createPriceMonitorJob,
};
