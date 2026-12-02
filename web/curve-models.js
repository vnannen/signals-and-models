// This factory can run in the same worker as polynomial regression.
function createCurveModels(interpolator = typeof require === 'function' ? require('./interpolation.js').createInterpolator : createInterpolator) {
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

  function fitNaturalSpline(points, xs, interiors) {
    const count = interiors + 2;
    if (xs.length < count) {
      throw new Error(`Use at most ${Math.max(0, xs.length - 2)} interior knots with ${xs.length} distinct training x values.`);
    }
    const left = xs[0];
    const right = xs.at(-1);
    const knots = [
      left, left, left, left,
      ...Array.from({ length: interiors }, (_, i) =>
        xs[Math.floor((i + 1) * (xs.length - 1) / (interiors + 1))]),
      right, right, right, right,
    ];
    const lastSpan = count + 1;
    const leftRatio = (knots[4] - left) / (knots[5] - left);
    const rightRatio = (right - knots[lastSpan]) / (right - knots[lastSpan - 1]);
    const weights = new Float64Array(4);

    function localBasis(x) {
      let low = 3;
      let high = lastSpan;
      while (low < high) {
        const mid = Math.ceil((low + high) / 2);
        if (x < knots[mid]) high = mid - 1;
        else low = mid;
      }
      const span = low;

      // Compute the four nonzero cubic B-splines on this knot span.
      weights[0] = 1;
      for (let degree = 1; degree <= 3; degree++) {
        let carry = 0;
        for (let i = 0; i < degree; i++) {
          const lower = x - knots[span + 1 - degree + i];
          const upper = knots[span + 1 + i] - x;
          const part = weights[i] / (lower + upper);
          weights[i] = carry + upper * part;
          carry = lower * part;
        }
        weights[degree] = carry;
      }

      // Match the two nearest derivative coefficients at each boundary,
      // which imposes zero second derivative there.
      if (span === 3) {
        weights[1] += (1 + leftRatio) * weights[0];
        weights[2] -= leftRatio * weights[0];
        weights[0] = 0;
      }
      if (span === lastSpan) {
        weights[2] += (1 + rightRatio) * weights[3];
        weights[1] -= rightRatio * weights[3];
        weights[3] = 0;
      }
      return span - 4;
    }

    const upper = Array.from({ length: count }, () => new Float64Array(4));
    const target = new Float64Array(count);
    for (const [x, y] of points) {
      // Sorted x values give rows whose support moves right. Givens rotations
      // update just those columns, keeping the QR factor banded.
      const offset = localBasis(x);
      const end = Math.min(count, offset + 4);
      let response = y;
      for (let j = Math.max(0, offset); j < end; j++) {
        const value = weights[j - offset];
        if (value === 0) continue;
        const row = upper[j];
        const norm = Math.hypot(row[0], value);
        const cosine = row[0] / norm;
        const sine = value / norm;
        row[0] = norm;
        for (let k = j + 1; k < end; k++) {
          const previous = row[k - j];
          row[k - j] = cosine * previous + sine * weights[k - offset];
          weights[k - offset] = cosine * weights[k - offset] - sine * previous;
        }
        const previous = target[j];
        target[j] = cosine * previous + sine * response;
        response = cosine * response - sine * previous;
      }
    }

    const tolerance = Math.max(...upper.map(row => row[0])) * 1e-10;
    const coefficients = new Float64Array(count);
    for (let j = count - 1; j >= 0; j--) {
      const row = upper[j];
      if (row[0] <= tolerance) {
        throw new Error(`The spline with ${interiors} interior knots is numerically unreliable for these training x values. Try fewer knots.`);
      }
      let remainder = target[j];
      for (let k = j + 1; k < Math.min(j + 4, count); k++) {
        remainder -= row[k - j] * coefficients[k];
      }
      coefficients[j] = remainder / row[0];
    }

    const leftDelta = coefficients[1] - coefficients[0];
    const rightDelta = coefficients.at(-1) - coefficients.at(-2);
    const leftValue = coefficients[0] - leftRatio * leftDelta;
    const rightValue = coefficients.at(-1) + rightRatio * rightDelta;
    const leftSlope = 3 * leftDelta / (knots[5] - left);
    const rightSlope = 3 * rightDelta / (right - knots[lastSpan - 1]);
    return x => {
      if (x <= left) return leftValue + (x - left) * leftSlope;
      if (x >= right) return rightValue + (x - right) * rightSlope;
      const offset = localBasis(x);
      let value = 0;
      for (let j = Math.max(0, offset); j < Math.min(count, offset + 4); j++) {
        value += weights[j - offset] * coefficients[j];
      }
      return value;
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
    if (!sample.length) return null;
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

  function fitCurveModels({ training, test, gapTargets = [], levels, family, period, smoothing = 'none', order = 'before' }, onFit) {
    if (!training.length) throw new Error('The split needs at least one training observation.');
    const requested = new Set(levels);
    const responses = training.map(([, y]) => y);
    const grid = Array.from({ length: 401 }, (_, i) => i / 200 - 1);

    function report(level, parameters, predict, steps) {
      if (!requested.has(level)) return;
      onFit({
        level, parameters, curve: steps ?? grid.map(x => [x, predict(x)]),
        trainingMse: meanSquaredError(training, predict),
        testMse: meanSquaredError(test, predict),
        gapMse: meanSquaredError(gapTargets, predict),
      });
    }

    if (family === 'interpolation') {
      const fitted = interpolator(training);
      const xs = fitted.xs;
      for (const level of levels) {
        const evaluate = fitted.atWidth(level, smoothing, order);
        const cache = new Map();
        const predict = x => {
          if (!cache.has(x)) cache.set(x, evaluate(x));
          return cache.get(x);
        };
        function score(sample) {
          let count = 0, sum = 0;
          for (const [x, y] of sample) {
            const value = predict(x);
            if (value === null) continue;
            count++;
            sum += (y - value) ** 2;
          }
          return { count, mse: count ? sum / count : null };
        }
        const trainScore = score(training), testScore = score(test), sourceScore = score(gapTargets);
        const display = order === 'after' && level > 0
          ? [...new Set([...grid.filter(x => x > xs[0] && x < xs.at(-1)), ...xs])].sort((a, b) => a - b) : xs;
        onFit({ level, parameters: null, curve: display.map(x => [x, predict(x)]),
          trainingMse: trainScore.mse, testMse: testScore.mse, gapMse: sourceScore.mse,
          testScored: testScore.count, sourceScored: sourceScore.count });
      }
      return;
    }
    if (family === 'tree') {
      fitTree(training, Math.max(...levels), report);
      return;
    }
    if (family === 'spline') {
      const points = training.slice().sort(([a], [b]) => a - b);
      const xs = [...new Set(points.map(([x]) => x))];
      const mean = responses.reduce((sum, y) => sum + y, 0) / responses.length;
      for (const level of levels) {
        const predict = level < 0 ? () => mean : fitNaturalSpline(points, xs, level);
        report(level, level + 2, predict);
      }
      return;
    }

    if (family === 'trigonometric' && !(period > 0 && Number.isFinite(period))) {
      throw new Error('Enter a positive period.');
    }

    for (const level of levels) {
      const basis = trigonometricBasis(level, period);
      const coefficients = leastSquares(training.map(([x]) => basis(x)), responses);
      const predict = x => basis(x).reduce((sum, feature, i) => sum + feature * coefficients[i], 0);
      report(level, coefficients.length, predict);
    }
  }

  return { fitCurveModels };
}

if (typeof module !== 'undefined') module.exports = { createCurveModels };
