'use strict';

function createBiasVariance(model) {
  const signal = model.originalSourcePreset('sine');
  const source = model.sourcePoints(signal);
  const samples = [];
  const fits = new Map();

  function trainingSample(index) {
    // Both degrees see the same training readings. The holdout never enters a fit.
    if (!samples[index]) {
      samples[index] = model.generate({
        source: signal, count: 80, noise: 'gaussian', scale: 0.2,
        seed: 1000 + index, split: 'random', fraction: 30,
      }).training;
    }
    return samples[index];
  }

  function compare(degree, count) {
    if (!Number.isInteger(degree) || degree < 0 || degree > 20) throw new RangeError('Choose a degree from 0 to 20.');
    if (![1, 10, 50].includes(count)) throw new RangeError('Choose 1, 10 or 50 fits.');

    if (!fits.has(degree)) fits.set(degree, []);
    const saved = fits.get(degree);
    for (let i = saved.length; i < count; i++) {
      model.fitModels({ training: trainingSample(i), test: [], degrees: [degree] },
        result => saved.push(result.curve));
    }
    const curves = saved.slice(0, count);
    // Average the full predictions before display clipping, including extreme edges.
    const mean = source.map(([x], i) => [x,
      curves.reduce((sum, curve) => sum + curve[i][1], 0) / count]);
    const spread = mean.map(([x, y], i) => [x,
      Math.sqrt(curves.reduce((sum, curve) => sum + (curve[i][1] - y) ** 2, 0) / count)]);
    const clippedCount = curves.filter(curve => curve.some(([, y]) => Math.abs(y) > 2.5)).length;
    return { degree, curves, mean, spread, clippedCount };
  }

  return { source, compare };
}

if (typeof module !== 'undefined') module.exports = { createBiasVariance };
