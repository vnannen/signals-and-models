'use strict';

const separationModel = (() => {
  // The visible ring has radius 1. Keep both sets of positions fixed when comparing sensor counts.
  const sourceRadius = 2 / 3;
  const sensorRadius = 1.25;
  const sourceAngle = Math.PI / 8;
  const maxSensors = sourceCount => 3 * sourceCount;

  function ringPositions(count, radius, offset = 0) {
    return Array.from({ length: count }, (_, i) => {
      const angle = offset + 2 * Math.PI * i / count;
      return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
    });
  }

  function gain(distance, rule) {
    if (rule === 'linear') {
      const farthest = sensorRadius + sourceRadius;
      const nearest = sensorRadius - sourceRadius;
      return Math.max(0, (farthest - distance) / (farthest - nearest));
    }
    return rule === 'inverse' ? 1 / distance : 1 / (distance * distance);
  }

  function measure(model, sources, settings) {
    const { sensorCount, count, noise, scale, seed } = settings;
    const weighting = settings.weighting ?? ({ 1: 'inverse', 2: 'inverse-square' })[settings.power];
    if (!sources.length || sources.length > 4) throw new Error('Choose 1–4 sources.');
    if (!Number.isInteger(sensorCount) || sensorCount < 1 || sensorCount > maxSensors(sources.length)) {
      throw new Error('Choose 1–' + maxSensors(sources.length) + ' sensors for this number of sources.');
    }
    if (!Number.isInteger(count) || count < 4 || count > 5000) throw new Error('Choose 4–5,000 observations per sensor.');
    if (!['linear', 'inverse', 'inverse-square'].includes(weighting) || !['none', 'gaussian', 'uniform', 'exponential', 'cauchy'].includes(noise)
        || !Number.isFinite(scale) || scale < 0 || scale > 10) throw new Error('Check the distance and noise settings.');
    if (!Number.isInteger(seed) || seed < 0 || seed > 999999) throw new Error('Enter a seed between 0 and 999999.');
    const sourcePositions = ringPositions(sources.length, sourceRadius, sourceAngle);
    const sensorPositions = ringPositions(sensorCount, sensorRadius);
    const weights = sensorPositions.map(sensor => sourcePositions.map(source =>
      gain(Math.hypot(sensor.x - source.x, sensor.y - source.y), weighting)));
    const time = Array.from({ length: count }, (_, i) => model.recordingSeconds * i / (count - 1));
    const truth = sources.map(source => time.map((_, i) => model.sourceValue(2 * i / (count - 1) - 1, source)));
    const clean = weights.map(row => time.map((_, i) => row.reduce((sum, w, j) => sum + w * truth[j][i], 0)));
    const measured = clean.map((values, j) => {
      // A sensor at the same angle keeps its noise stream when evenly spaced sensors are added.
      const angleKey = Math.round(1_000_000 * j / sensorCount);
      const draw = model.randomSequence(seed ^ Math.imul(angleKey + 1, 0x9e3779b9));
      return values.map(value => value + scale * model.sampleNoise(noise, draw));
    });
    if (measured.some(column => column.some(value => !Number.isFinite(value)))) {
      throw new Error('A mixture exceeds the available numeric range. Reduce the source amplitudes.');
    }
    return { time, truth, clean, measured, sourcePositions, sensorPositions, weights, seed };
  }

  function center(values) {
    // Subtract a common reference before averaging to retain small variations on a large offset.
    const delta = values.map(value => value - values[0]);
    const mean = delta.reduce((sum, value) => sum + value, 0) / delta.length;
    return delta.map(value => value - mean);
  }

  function dot(first, second) {
    let sum = 0;
    for (let i = 0; i < first.length; i++) sum += first[i] * second[i];
    return sum;
  }

  function magnitude(values) {
    return values.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
  }

  // Jacobi rotations on a small, real symmetric matrix. Each column of vectors is an eigenvector.
  function symmetricEigen(matrix) {
    const n = matrix.length;
    const vectors = matrix.map((_, i) => Array.from({ length: n }, (_, j) => Number(i === j)));
    const tolerance = Math.max(...matrix.map((row, i) => row[i])) * Number.EPSILON * 4;
    for (let sweep = 0; sweep < 64; sweep++) {
      let rotated = false;
      for (let p = 0; p < n; p++) {
        for (let q = p + 1; q < n; q++) {
          const cross = matrix[p][q];
          if (Math.abs(cross) <= tolerance) continue;
          rotated = true;
          const tau = (matrix[q][q] - matrix[p][p]) / (2 * cross);
          const tangent = (tau < 0 ? -1 : 1) / (Math.abs(tau) + Math.hypot(1, tau));
          const cosine = 1 / Math.hypot(1, tangent);
          const sine = tangent * cosine;
          matrix[p][p] -= tangent * cross;
          matrix[q][q] += tangent * cross;
          matrix[p][q] = matrix[q][p] = 0;
          for (let k = 0; k < n; k++) {
            if (k !== p && k !== q) {
              const kp = matrix[k][p], kq = matrix[k][q];
              matrix[k][p] = matrix[p][k] = cosine * kp - sine * kq;
              matrix[k][q] = matrix[q][k] = sine * kp + cosine * kq;
            }
            const vp = vectors[k][p], vq = vectors[k][q];
            vectors[k][p] = cosine * vp - sine * vq;
            vectors[k][q] = sine * vp + cosine * vq;
          }
        }
      }
      if (!rotated) break;
    }
    return matrix.map((row, i) => {
      const weights = vectors.map(v => v[i]);
      const largest = weights.reduce((best, w) => Math.abs(w) > Math.abs(best) ? w : best);
      return { value: row[i], weights: weights.map(w => largest < 0 ? -w : w) };
    }).sort((a, b) => b.value - a.value);
  }

  function pca(columns) {
    const n = columns[0]?.length;
    if (!Number.isInteger(n) || n < 2 || columns.some(c => c.length !== n || c.some(v => !Number.isFinite(v)))) {
      throw new Error('PCA needs at least two finite measurements at the same times for every sensor.');
    }
    const centered = columns.map(center);
    const scale = Math.max(...centered.map(magnitude));
    if (scale === 0) return [];
    const scaled = centered.map(column => column.map(v => v / scale));
    const covariance = scaled.map(a => scaled.map(b => dot(a, b) / (n - 1)));
    const eigen = symmetricEigen(covariance);
    const roundoff = eigen[0].value * columns.length * Number.EPSILON * 16;
    const values = eigen.map(e => e.value > roundoff ? e.value : 0);
    const total = values.reduce((sum, v) => sum + v, 0);
    return eigen.map(({ weights }, k) => ({
      weights,
      share: values[k] / total,
      eigenvalue: values[k] * scale * scale,
      scores: values[k] === 0 ? Array(n).fill(0) : columns[0].map((_, i) =>
        weights.reduce((sum, weight, j) => sum + weight * centered[j][i], 0)),
    }));
  }

  function correlation(a, b) {
    const x = center(a), y = center(b);
    const sx = magnitude(x), sy = magnitude(y);
    if (!sx || !sy) return null;
    const nx = x.map(v => v / sx), ny = y.map(v => v / sy);
    return Math.max(-1, Math.min(1, dot(nx, ny) / Math.sqrt(dot(nx, nx) * dot(ny, ny))));
  }

  return { maxSensors, measure, pca, correlation };
})();
if (typeof module !== 'undefined') module.exports = separationModel;
