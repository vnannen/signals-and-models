'use strict';

function rankFits(fits, key) {
  const best = fits.filter(fit => Number.isFinite(fit[key])).sort((a, b) => a[key] - b[key] || a.level - b.level).slice(0, 3);
  return new Map(best.map((fit, i) => [fit.level, i + 1]));
}

function scoreRange(scores, trim, log) {
  const values = scores.filter(Number.isFinite).sort((a, b) => a - b);
  const ceiling = values[Math.max(0, Math.ceil(values.length * (1 - trim / 100)) - 1)];
  const clipped = values.filter(v => v > ceiling).length;
  const positive = values.find(v => v > 0);
  // When the retained scores are all zero, keep them visible on either scale.
  const floor = positive ? Math.floor(Math.log10(positive)) - (values[0] === 0 ? 1 : 0) : -2;
  const cap = ceiling > 0 ? ceiling : (positive ? Math.max(Number.MIN_VALUE, positive / 2) : 1);
  if (!log) {
    const ticks = Array.from({length: 5}, (_, i) => cap * (i / 4));
    return { low: 0, high: cap, ticks, clipped, ceiling, transform: v => v };
  }
  const top = Math.log10(cap);
  const high = clipped || top > 308 ? top : Math.ceil(top);
  const low = Math.min(floor, high - 1);
  const step = Math.max(1, Math.ceil((high - low) / 5));
  const ticks = [low];
  for (let t = low + step; t < high - 0.2 * step; t += step) ticks.push(t);
  ticks.push(high);
  return { low, high, ticks, clipped, ceiling, transform: v => v > 0 ? Math.max(low, Math.log10(v)) : low };
}

if (typeof module !== 'undefined') module.exports = { rankFits, scoreRange };
