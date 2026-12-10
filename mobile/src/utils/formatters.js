/**
 * Formats integer paise into Indian Rupee display string (e.g., 5999000 -> "₹59,990").
 */
export function formatPaiseToINR(paise) {
  if (typeof paise !== 'number' || Number.isNaN(paise)) {
    return 'Unavailable';
  }
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

/**
 * Converts a rupee input to integer paise safely without floating-point drift.
 */
export function rupeesToPaise(rupees) {
  return Math.round(rupees * 100);
}

/**
 * Calculates whole-number discount percentage from paise integers.
 */
export function calculateDiscountPercent(pricePaise, originalPricePaise) {
  if (!originalPricePaise || originalPricePaise <= 0 || pricePaise >= originalPricePaise) {
    return 0;
  }
  return Math.round(((originalPricePaise - pricePaise) / originalPricePaise) * 100);
}

/**
 * Formats an ISO 8601 UTC timestamp string into the device's local readable date/time.
 */
export function formatUtcToLocal(isoUtc) {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return isoUtc;
  }
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/**
 * Formats short day/month label for charts from ISO UTC string.
 */
export function formatShortDate(isoUtc) {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}
