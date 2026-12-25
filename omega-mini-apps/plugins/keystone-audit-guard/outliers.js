// audit_outliers: multi-method consensus so extreme synthetic charges cannot
// stretch a single parametric baseline (mean/std) to hide real anomalies.
import { text, validateArgs } from './util.js';

export async function auditOutliers(args) {
  validateArgs(args, ['values']);
  const values = args.values;
  if (!Array.isArray(values) || values.length < 8 || values.length > 10000) throw new Error('values must be an array of 8 to 10000 numbers');
  for (const v of values) if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('every value must be a finite number');
  const sorted = values.slice().sort(function (a, b) { return a - b; });
  const medianOf = function (arr) { const m = Math.floor(arr.length / 2); return arr.length % 2 ? arr[m] : (arr[m - 1] + arr[m]) / 2; };
  const quantile = function (q) {
    const pos = (sorted.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
  };
  const med = medianOf(sorted);
  const mad = medianOf(sorted.map(function (x) { return Math.abs(x - med); }).sort(function (a, b) { return a - b; }));
  const mean = values.reduce(function (a, b) { return a + b; }, 0) / values.length;
  const std = Math.sqrt(values.reduce(function (a, x) { return a + (x - mean) * (x - mean); }, 0) / values.length);
  const q1 = quantile(0.25), q3 = quantile(0.75), iqr = q3 - q1;
  const flagged = [];
  const counts = { zscore: 0, mad: 0, iqr: 0, consensus: 0 };
  values.forEach(function (x, i) {
    const methods = [];
    if (std > 0 && Math.abs((x - mean) / std) > 3) methods.push('zscore');
    const mz = mad === 0 ? (x === med ? 0 : Infinity) : 0.6745 * (x - med) / mad;
    if (Math.abs(mz) > 3.5) methods.push('mad');
    if (x < q1 - 1.5 * iqr || x > q3 + 1.5 * iqr) methods.push('iqr');
    for (const m of methods) counts[m]++;
    if (methods.length >= 2) counts.consensus++;
    if (methods.length) flagged.push({ index: i, value: x, methods, consensus: methods.length >= 2 });
  });
  return text({
    success: true,
    n: values.length,
    stats: { median: med, mad, mean, std, q1, q3, iqr, lowerFence: q1 - 1.5 * iqr, upperFence: q3 + 1.5 * iqr },
    thresholds: { zscore: '|z| > 3', mad: '|modified z| > 3.5', iqr: 'outside [Q1-1.5*IQR, Q3+1.5*IQR]', consensus: '>= 2 of 3 methods' },
    counts,
    flagged,
    note: 'MAD/IQR are robust to outlier flooding; classic Z-score is not — consensus (>=2 methods) is the confirmation rule. Calibrate thresholds on historical backtests before enforcement.',
  });
}
