/**
 * Pure alert state-machine transition helper + repository orchestrator.
 *
 * State machine:
 * - active + no in-stock price               -> active (no-op)
 * - active + lowestInStock > target          -> active (no-op)
 * - active + lowestInStock <= target         -> triggered (create notification with event_key="alert:{id}:obs:{obsId}")
 * - triggered + no in-stock price            -> triggered (no-op)
 * - triggered + lowestInStock <= target      -> triggered (no-op; deduplicated)
 * - triggered + lowestInStock > target       -> active (re-armed for future drops)
 * - paused                                   -> paused (user-controlled only)
 */
function decideAlertTransition({ currentStatus, targetPricePaise, lowestInStockPricePaise }) {
  if (currentStatus === 'paused') {
    return 'NO_OP';
  }
  if (lowestInStockPricePaise === null || lowestInStockPricePaise === undefined) {
    return 'NO_OP';
  }

  if (currentStatus === 'active' && lowestInStockPricePaise <= targetPricePaise) {
    return 'TRIGGER';
  }

  if (currentStatus === 'triggered' && lowestInStockPricePaise > targetPricePaise) {
    return 'REARM';
  }

  return 'NO_OP';
}

class AlertService {
  constructor({ alertRepo, notificationRepo, monitoringLogRepo }) {
    this.alertRepo = alertRepo;
    this.notificationRepo = notificationRepo;
    this.monitoringLogRepo = monitoringLogRepo;
  }

  async evaluateProductAlerts({
    productId,
    productName,
    lowestInStock,
    previousLowestPricePaise,
    evaluatedAt,
  }) {
    const alerts = await this.alertRepo.listActiveOrTriggeredForProduct(productId);
    const triggeredAlertIds = [];
    const rearmedAlertIds = [];
    let notificationsCreated = 0;

    for (const alert of alerts) {
      const transition = decideAlertTransition({
        currentStatus: alert.status,
        targetPricePaise: alert.target_price_paise,
        lowestInStockPricePaise: lowestInStock ? lowestInStock.pricePaise : null,
      });

      if (transition === 'TRIGGER' && lowestInStock) {
        const eventKey = `alert:${alert.id}:obs:${lowestInStock.obsId}`;
        const prevPrice = previousLowestPricePaise ?? lowestInStock.pricePaise;
        const targetRupees = Math.round(alert.target_price_paise / 100);
        const currRupees = Math.round(lowestInStock.pricePaise / 100);

        await this.alertRepo.markTriggered(alert.id, lowestInStock.pricePaise, evaluatedAt);
        triggeredAlertIds.push(alert.id);

        const insertedId = await this.notificationRepo.insertIfUnique({
          userId: alert.user_id,
          alertId: alert.id,
          productId,
          retailerId: lowestInStock.retailerId,
          priceHistoryId: lowestInStock.obsId,
          previousPricePaise: prevPrice,
          currentPricePaise: lowestInStock.pricePaise,
          title: 'Price Drop Alert',
          message: `${productName} dropped to ₹${currRupees.toLocaleString('en-IN')} on ${lowestInStock.retailerName} (target: ₹${targetRupees.toLocaleString('en-IN')}).`,
          eventKey,
          createdAt: evaluatedAt,
        });

        if (insertedId !== null) {
          notificationsCreated += 1;
        }

        await this.monitoringLogRepo.appendLog({
          userId: alert.user_id,
          productId,
          retailerId: lowestInStock.retailerId,
          alertId: alert.id,
          eventType: 'ALERT_TRIGGERED',
          previousPricePaise: prevPrice,
          currentPricePaise: lowestInStock.pricePaise,
          message: `Alert #${alert.id} triggered on ${lowestInStock.retailerName} at ₹${currRupees.toLocaleString('en-IN')} (target ₹${targetRupees.toLocaleString('en-IN')}).`,
          dataSource: lowestInStock.dataSource,
          createdAt: evaluatedAt,
        });
      } else if (transition === 'REARM' && lowestInStock) {
        await this.alertRepo.rearm(alert.id, evaluatedAt);
        rearmedAlertIds.push(alert.id);

        await this.monitoringLogRepo.appendLog({
          userId: alert.user_id,
          productId,
          retailerId: lowestInStock.retailerId,
          alertId: alert.id,
          eventType: 'ALERT_REARMED',
          previousPricePaise: alert.last_triggered_price_paise,
          currentPricePaise: lowestInStock.pricePaise,
          message: `Alert #${alert.id} re-armed because lowest price rose above target.`,
          dataSource: lowestInStock.dataSource,
          createdAt: evaluatedAt,
        });
      }
    }

    return {
      triggeredAlertIds,
      rearmedAlertIds,
      notificationsCreated,
    };
  }
}

module.exports = {
  decideAlertTransition,
  AlertService,
};
