/**
 * Safely converts a rupee numeric input to integer paise without floating-point drift.
 */
function rupeesToPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees) || rupees < 0) {
    throw new Error(`Invalid rupee amount: ${rupees}`);
  }
  return Math.round(rupees * 100);
}

/**
 * Converts integer paise to rupees for display/debugging only.
 */
function paiseToRupees(paise) {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new Error(`Invalid integer paise amount: ${paise}`);
  }
  return paise / 100;
}

/**
 * Returns the current UTC timestamp in ISO 8601 format (e.g., 2026-12-10T16:22:00.000Z).
 */
function nowIsoUtc() {
  return new Date().toISOString();
}

/**
 * Converts a Date or ISO string to a UTC Date instance for MySQL DATETIME(3) parameters.
 */
function toMysqlDate(value = new Date()) {
  if (value instanceof Date) return value;
  return new Date(value);
}

/**
 * Formats a MySQL DATETIME(3) value (Date or string) to canonical ISO 8601 UTC string.
 */
function toIsoUtc(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const str = String(value);
  if (str.endsWith('Z')) return new Date(str).toISOString();
  return new Date(`${str.replace(' ', 'T')}Z`).toISOString();
}

/**
 * Calculates whole-number discount percentage safely from paise integers.
 */
function calculateDiscountPercent(pricePaise, originalPricePaise) {
  if (originalPricePaise <= 0 || pricePaise >= originalPricePaise) {
    return 0;
  }
  return Math.round(((originalPricePaise - pricePaise) / originalPricePaise) * 100);
}

/**
 * Produces a normalized canonical variant key from structured product attributes.
 */
function buildVariantKey(parts) {
  const segments = [];

  if (parts.ramGb !== undefined && parts.ramGb !== null) {
    segments.push(`ram:${parts.ramGb}`);
  }
  if (parts.storageGb !== undefined && parts.storageGb !== null) {
    segments.push(`storage:${parts.storageGb}`);
  }
  if (parts.screenSizeInches !== undefined && parts.screenSizeInches !== null) {
    segments.push(`size:${parts.screenSizeInches}`);
  }
  if (parts.color) {
    segments.push(`color:${parts.color.trim().toLowerCase().replace(/\s+/g, '_')}`);
  }
  if (parts.extra) {
    segments.push(`spec:${parts.extra.trim().toLowerCase().replace(/\s+/g, '_')}`);
  }

  return segments.length > 0 ? segments.join('|') : 'standard';
}

module.exports = {
  rupeesToPaise,
  paiseToRupees,
  nowIsoUtc,
  toMysqlDate,
  toIsoUtc,
  calculateDiscountPercent,
  buildVariantKey,
};
