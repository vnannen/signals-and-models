'use strict';

// Self-contained so the static viewer can also run this code in its fitting worker.
function createInterpolator(training) {
  const groups = [];
  for (const [x, y] of training.slice().sort((a, b) => a[0] - b[0])) {
    const last = groups.at(-1);
    if (last && last.x === x) { last.sum += y; last.count++; }
    else groups.push({ x, sum: y, count: 1 });
  }
  if (groups.length < 2) throw new Error('Linear interpolation needs two distinct training x values.');
  const xs = groups.map(g => g.x), ys = groups.map(g => g.sum / g.count);
  const end = xs.length - 1;
  const counts = [0], totals = [0], area = [0];
  for (let i = 0; i <= end; i++) {
    counts.push(counts[i] + groups[i].count);
    totals.push(totals[i] + groups[i].sum);
    if (i) area.push(area[i - 1] + (xs[i] - xs[i - 1]) * (ys[i - 1] + ys[i]) / 2);
  }

  function lower(x, inclusive = false) {
    let a = 0, b = xs.length;
    while (a < b) {
      const m = (a + b) >>> 1;
      if (xs[m] < x || (inclusive && xs[m] === x)) a = m + 1;
      else b = m;
    }
    return a;
  }

  function line(values, x) {
    if (x < xs[0] || x > xs[end]) return null;
    const i = lower(x);
    if (xs[i] === x) return values[i];
    const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
    return values[i - 1] * (1 - t) + values[i] * t;
  }

  function primitive(x) {
    if (x <= xs[0]) return 0;
    if (x >= xs[end]) return area[end];
    const i = lower(x) - 1;
    return area[i] + (x - xs[i]) * (ys[i] + line(ys, x)) / 2;
  }

  // Integrate an x-window of the polyline exactly using its trapezoid areas.
  function boxLine(x, width) {
    const a = Math.max(xs[0], x - width / 2), b = Math.min(xs[end], x + width / 2);
    return b > a ? (primitive(b) - primitive(a)) / (b - a) : line(ys, x);
  }

  // Integrate the Gaussian against each straight segment with three-point
  // Gauss–Legendre quadrature. Subdivide long segments in units of sigma.
  function gaussianLine(x, sigma) {
    const a = Math.max(xs[0], x - 8 * sigma), b = Math.min(xs[end], x + 8 * sigma);
    let sum = 0, mass = 0;
    const offset = Math.sqrt(3 / 5);
    for (let i = Math.max(0, lower(a, true) - 1); i < end && xs[i] < b; i++) {
      const start = Math.max(a, xs[i]), stop = Math.min(b, xs[i + 1]);
      const length = stop - start;
      const parts = Math.max(1, Math.ceil(length / (0.5 * sigma)));
      const half = length / (2 * parts);
      const slope = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
      for (let j = 0; j < parts; j++) {
        const mid = start + (2 * j + 1) * half, d = offset * half;
        const z = (mid - x) / sigma, dz = d / sigma;
        const left = 5 * Math.exp(-0.5 * (z - dz) ** 2);
        const center = 8 * Math.exp(-0.5 * z ** 2);
        const right = 5 * Math.exp(-0.5 * (z + dz) ** 2);
        const weight = half * (left + center + right);
        sum += weight * (ys[i] + slope * (mid - xs[i])) + half * (right - left) * slope * d;
        mass += weight;
      }
    }
    return mass ? sum / mass : line(ys, x);
  }

  function smoothReading(i, width, gaussian) {
    const x = xs[i], radius = gaussian ? 8 * width : width / 2;
    const a = lower(x - radius), b = lower(x + radius, true);
    if (!gaussian) return (totals[b] - totals[a]) / (counts[b] - counts[a]);
    let sum = 0, mass = 0;
    for (let j = a; j < b; j++) {
      const w = Math.exp(-0.5 * ((xs[j] - x) / width) ** 2);
      sum += w * groups[j].sum;
      mass += w * groups[j].count;
    }
    return sum / mass;
  }

  function atWidth(width, smoothing, order) {
    if (width === 0 || smoothing === 'none') return x => line(ys, x);
    if (!Number.isFinite(width) || width <= 0 || !['box', 'gaussian'].includes(smoothing)) {
      throw new Error('Choose a positive smoothing width and a box or Gaussian window.');
    }
    if (order === 'before') {
      const values = xs.map((_, i) => smoothReading(i, width, smoothing === 'gaussian'));
      return x => line(values, x);
    }
    if (order !== 'after') throw new Error('Choose the order of smoothing and interpolation.');
    const smooth = smoothing === 'gaussian' ? gaussianLine : boxLine;
    return x => x < xs[0] || x > xs[end] ? null : smooth(x, width);
  }
  return { xs, atWidth };
}

if (typeof module !== 'undefined') module.exports = { createInterpolator };
