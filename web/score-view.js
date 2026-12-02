'use strict';

function rankFits(fits, key) {
  const best = fits.filter(fit => Number.isFinite(fit[key])).sort((a, b) => a[key] - b[key] || a.level - b.level).slice(0, 5);
  return new Map(best.map((fit, i) => [fit.level, i + 1]));
}

// Average on the MSE scale. Keep endpoints and the scores next to a break in the series.
function smoothErrorSeries(scores) {
  return scores.map((score, i) => {
    const left = scores[i - 1], right = scores[i + 1];
    if (![left, score, right].every(Number.isFinite)) return score;
    const largest = Math.max(left, score, right);
    return largest === 0 ? 0 : largest * ((left / largest + score / largest + right / largest) / 3);
  });
}

// The same median rule serves two independent choices: what to display and what to fit.
function medianOutliers(readings, percent) {
  if (!readings.length || !percent) return { retained: readings, excluded: new Set(), median: null };
  const ys = readings.map(([, y]) => y).sort((a, b) => a - b);
  const mid = Math.floor(ys.length / 2);
  const median = ys.length % 2 ? ys[mid] : ys[mid - 1] / 2 + ys[mid] / 2;
  const count = Math.round(readings.length * percent / 100);
  const ranked = readings.map((point, index) => ({ point, index, deviation: Math.abs(point[1] - median) }));
  ranked.sort((a, b) => b.deviation - a.deviation || a.index - b.index);
  const excluded = new Set(ranked.slice(0, count).map(entry => entry.point));
  return { median, excluded, retained: readings.filter(point => !excluded.has(point)) };
}

function scoreRange(scores, trim, log, start = scores.find(Number.isFinite)) {
  const values = scores.filter(value => Number.isFinite(value) && value >= 0);
  const smallest = Math.min(...values.filter(v => v > 0));
  const zero = Number.isFinite(smallest) ? Math.log10(smallest) - 1 : -2;
  const transform = log ? v => v === 0 ? zero : Math.log10(v) : v => v;
  const ys = values.map(transform);
  const anchor = transform(Number.isFinite(start) ? start : values[0] ?? 0);
  const min = ys.length ? Math.min(...ys) : anchor, max = ys.length ? Math.max(...ys) : anchor;
  let lower = min, upper = max;
  let radius = Infinity;
  if (trim > 0 && ys.length) {
    const distances = ys.map(y => Math.abs(y - anchor)).sort((a, b) => a - b);
    radius = distances[Math.max(0, Math.ceil(ys.length * (1 - trim / 100)) - 1)];
    lower = min < anchor ? anchor - radius : anchor;
    upper = max > anchor ? anchor + radius : anchor;
  }
  // Classify with the same subtraction that selected the cutoff, including ties.
  const side = v => {
    const y = transform(v);
    return Math.abs(y - anchor) <= radius ? 0 : y < anchor ? -1 : 1;
  };
  const below = values.filter(v => side(v) < 0).length;
  const above = values.filter(v => side(v) > 0).length;
  const span = upper - lower;
  const padding = span > 0 ? (above || below ? 0 : Math.max(Number.MIN_VALUE, span * 0.035))
    : log ? 0.15 : Math.max(Number.MIN_VALUE, Math.abs(anchor) * 0.035 || 0.05);
  let low = lower - padding, high = upper + padding;
  if (!log && lower >= 0 && !(trim && min < anchor && max > anchor)) low = Math.max(0, low);
  if (!Number.isFinite(high)) high = Number.MAX_VALUE;
  if (!Number.isFinite(low)) low = -Number.MAX_VALUE;
  const ticks = Array.from({length: 5}, (_, i) => low * (1 - i / 4) + high * (i / 4));
  return { low, high, ticks, anchor, below, above, transform, side };
}

function scoreTickLabel(tick, range, log) {
  const value = log ? 10 ** tick : tick;
  const step = (range.high - range.low) / 4;
  const relative = log ? -Math.expm1(-Math.LN10 * step) : step / (Math.abs(value) || 1);
  const digits = Math.max(3, Math.min(15, 2 - Math.floor(Math.log10(relative || 1))));
  if (value === 0) return '0';
  if (!Number.isFinite(value)) return '10^' + Number(tick.toPrecision(4));
  return Math.abs(value) < 0.001 || Math.abs(value) >= 1e5
    ? value.toExponential(digits - 1).replace(/\.?0+e/, 'e') : String(Number(value.toPrecision(digits)));
}

if (typeof module !== 'undefined') module.exports = { rankFits, medianOutliers, scoreRange, scoreTickLabel, smoothErrorSeries };
