const PERIOD_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  all: null,
};

/**
 * Computes price history statistics strictly from integer paise observations.
 */
function calculateHistoryStats(points) {
  if (!points || points.length === 0) {
    return {
      currentPricePaise: null,
      previousPricePaise: null,
      lowestPricePaise: null,
      highestPricePaise: null,
      averagePricePaise: null,
    };
  }

  let lowestPricePaise = points[0].pricePaise;
  let highestPricePaise = points[0].pricePaise;
  let sumPaise = 0;

  for (const pt of points) {
    if (pt.pricePaise < lowestPricePaise) lowestPricePaise = pt.pricePaise;
    if (pt.pricePaise > highestPricePaise) highestPricePaise = pt.pricePaise;
    sumPaise += pt.pricePaise;
  }

  const currentPricePaise = points[points.length - 1].pricePaise;
  let previousPricePaise = null;
  for (let i = points.length - 2; i >= 0; i -= 1) {
    if (points[i].pricePaise !== currentPricePaise) {
      previousPricePaise = points[i].pricePaise;
      break;
    }
  }
  if (previousPricePaise === null && points.length >= 2) {
    previousPricePaise = points[points.length - 2].pricePaise;
  }

  return {
    currentPricePaise,
    previousPricePaise,
    lowestPricePaise,
    highestPricePaise,
    averagePricePaise: Math.round(sumPaise / points.length),
  };
}

class HistoryService {
  constructor(historyRepo) {
    this.historyRepo = historyRepo;
  }

  async getProductHistory({ productId, period = '30d', retailerId, verifiedOnly = false }) {
    const days = PERIOD_DAYS[period] ?? 30;
    const sinceIsoUtc =
      days !== null ? new Date(Date.now() - days * 86_400_000).toISOString() : undefined;

    const points = await this.historyRepo.listForProduct({
      productId,
      sinceIsoUtc,
      retailerId,
      verifiedOnly,
    });

    const containsSampleData = points.some((p) => p.dataSource === 'sample');
    const stats = calculateHistoryStats(points);

    return {
      productId,
      period,
      currency: 'INR',
      containsSampleData,
      stats,
      points,
    };
  }
}

module.exports = {
  calculateHistoryStats,
  HistoryService,
};
