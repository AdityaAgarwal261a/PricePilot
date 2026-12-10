const {
  buildVariantKey,
  calculateDiscountPercent,
  nowIsoUtc,
  paiseToRupees,
  rupeesToPaise,
} = require('../src/utils/moneyAndTime');

describe('Money, Discount, Variant Key, and Timestamp Utilities', () => {
  it('converts rupees <-> paise integers without floating-point precision loss', () => {
    expect(rupeesToPaise(599.5)).toBe(59950);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(65000)).toBe(6500000);
    expect(paiseToRupees(5999000)).toBe(59990);
    expect(() => rupeesToPaise(-1)).toThrow();
    expect(() => paiseToRupees(10.5)).toThrow();
  });

  it('computes discount percentages accurately from integer paise', () => {
    expect(calculateDiscountPercent(6000000, 7500000)).toBe(20);
    expect(calculateDiscountPercent(7500000, 7500000)).toBe(0);
    expect(calculateDiscountPercent(8000000, 7500000)).toBe(0);
  });

  it('builds distinct normalized variant keys for different hardware specs', () => {
    const v16 = buildVariantKey({ ramGb: 16, storageGb: 512, color: 'Arctic Grey' });
    const v8 = buildVariantKey({ ramGb: 8, storageGb: 512, color: 'Arctic Grey' });
    expect(v16).toBe('ram:16|storage:512|color:arctic_grey');
    expect(v8).toBe('ram:8|storage:512|color:arctic_grey');
    expect(v16).not.toBe(v8);
  });

  it('generates valid ISO 8601 UTC timestamps', () => {
    expect(nowIsoUtc()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
