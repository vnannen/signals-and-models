// This factory can run in the same worker as polynomial regression.
function createCurveModels() {
  function leastSquares(rows, responses) {
    // Householder QR avoids squaring the condition number of the design matrix.
    const columns = rows[0].length;
    const count = rows.length;
    if (count < columns) throw new Error('Use a simpler model or generate more training observations.');
    const target = responses.slice();
    for (let j = 0; j < columns; j++) {
      const vector = rows.slice(j).map(row => row[j]);
      const norm = Math.hypot(...vector);
      if (norm < 1e-10) {
        throw new Error('The training sample cannot identify all coefficients. Try fewer terms or wider sampling coverage.');
      }
      const diagonal = vector[0] >= 0 ? -norm : norm;
      vector[0] -= diagonal;
      const vectorNorm = Math.hypot(...vector);
      for (let i = 0; i < vector.length; i++) vector[i] /= vectorNorm;

      for (let k = j + 1; k < columns; k++) {
        let projection = 0;
        for (let i = j; i < count; i++) projection += vector[i - j] * rows[i][k];
        for (let i = j; i < count; i++) rows[i][k] -= 2 * vector[i - j] * projection;
      }
      let projection = 0;
      for (let i = j; i < count; i++) projection += vector[i - j] * target[i];
      for (let i = j; i < count; i++) target[i] -= 2 * vector[i - j] * projection;
      rows[j][j] = diagonal;
    }

    const coefficients = Array(columns).fill(0);
    for (let j = columns - 1; j >= 0; j--) {
      let remainder = target[j];
      for (let k = j + 1; k < columns; k++) remainder -= rows[j][k] * coefficients[k];
      coefficients[j] = remainder / rows[j][j];
    }
    return coefficients;
  }

  function splineBasis(training, interiors) {
    if (interiors < 0) return () => [1];
    if (interiors === 0) return x => [1, x];
    const xs = [...new Set(training.map(([x]) => x))].sort((a, b) => a - b);
    if (xs.length < interiors + 2) {
      throw new Error('Use fewer knots or generate more distinct training observations.');
    }
    const left = xs[0];
    const width = xs.at(-1) - left;
    const knots = Array.from({ length: interiors + 1 }, (_, i) =>
      (xs[Math.floor(i * (xs.length - 1) / (interiors + 1))] - left) / width);
    const last = knots.at(-1);
    const cube = x => Math.max(x, 0) ** 3;
    const term = (x, knot) => (cube(x - knot) - cube(x - 1)) / (1 - knot);
    return x => {
      const t = (x - left) / width;
      // Evaluate the linear continuation explicitly to avoid cancellation.
      const curved = knots.slice(0, -1).map(knot => t >= 1
        ? (last - knot) * (2 - knot - last + 3 * (t - 1))
        : term(t, knot) - term(t, last));
      return [1, t, ...curved];
    };
  }

  function trigonometricBasis(harmonics, period) {
    return x => {
      const phase = 2 * Math.PI * x / period;
      const features = [1];
      for (let k = 1; k <= harmonics; k++) {
        features.push(Math.sin(k * phase), Math.cos(k * phase));
      }
      return features;
    };
  }

  function meanSquaredError(sample, predict) {
    return sample.reduce((sum, [x, y]) => sum + (y - predict(x)) ** 2, 0) / sample.length;
  }

  function fitTree(training, maxLeaves, emit) {
    const points = training.slice().sort(([a], [b]) => a - b);

    function leaf(start, end) {
      const count = end - start;
      let total = 0;
      for (let i = start; i < end; i++) total += points[i][1];
      const value = total / count;
      let split;
      let gain = 0;
      let sum = 0;
      for (let i = start + 1; i < end; i++) {
        sum += points[i - 1][1] - value;
        if (points[i - 1][0] === points[i][0]) continue;
        const left = i - start;
        const improvement = count * sum * sum / (left * (count - left));
        if (improvement > gain) {
          gain = improvement;
          split = i;
        }
      }
      return { start, end, value, gain, split };
    }

    const leaves = [leaf(0, points.length)];
    for (let limit = 1; limit <= maxLeaves; limit++) {
      const breaks = leaves.slice(1).map(({ start }) => (points[start - 1][0] + points[start][0]) / 2);
      const levels = leaves.map(({ value }) => value);
      const predict = x => {
        const interval = breaks.findIndex(boundary => x < boundary);
        return levels[interval < 0 ? levels.length - 1 : interval];
      };
      const steps = [[-1, levels[0]]];
      breaks.forEach((x, i) => steps.push([x, levels[i]], [x, levels[i + 1]]));
      steps.push([1, levels.at(-1)]);
      emit(limit, leaves.length, predict, steps);
      if (limit === maxLeaves) break;
      const best = leaves.reduce((a, b) => a.gain >= b.gain ? a : b);
      if (best.split !== undefined) {
        leaves.splice(leaves.indexOf(best), 1, leaf(best.start, best.split), leaf(best.split, best.end));
      }
    }
  }

  function fitCurveModels({ training, test, levels, family, period }, onFit) {
    if (!training.length || !test.length) throw new Error('Generate training and test observations first.');
    const requested = new Set(levels);
    const responses = training.map(([, y]) => y);
    const grid = Array.from({ length: 401 }, (_, i) => i / 200 - 1);

    function report(level, parameters, predict, steps) {
      if (!requested.has(level)) return;
      onFit({
        level, parameters, curve: steps ?? grid.map(x => [x, predict(x)]),
        trainingMse: meanSquaredError(training, predict),
        testMse: meanSquaredError(test, predict),
      });
    }

    if (family === 'tree') {
      fitTree(training, Math.max(...levels), report);
      return;
    }
    if (family === 'trigonometric' && !(period > 0 && Number.isFinite(period))) {
      throw new Error('Enter a positive period.');
    }

    for (const level of levels) {
      const basis = family === 'spline' ? splineBasis(training, level) : trigonometricBasis(level, period);
      const coefficients = leastSquares(training.map(([x]) => basis(x)), responses);
      const predict = x => basis(x).reduce((sum, feature, i) => sum + feature * coefficients[i], 0);
      report(level, coefficients.length, predict);
    }
  }

  return { fitCurveModels };
}

if (typeof module !== 'undefined') module.exports = { createCurveModels };
