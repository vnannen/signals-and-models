function createModel(makeSources = createSources) {
  function randomSequence(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  const sources = makeSources(randomSequence);
  const { sourceValue } = sources;

  function freshSeed(used, draw = Math.random) {
    const limit = 1000000;
    if (used.size === limit) used.clear();
    let seed;
    do {
      seed = Math.floor(draw() * limit);
    } while (used.has(seed));
    return seed;
  }

  function inRegion(x, [from, to]) {
    return x >= from && x <= to;
  }

  function applyMissingData(observations, pattern = 'none', percentage = 10) {
    const positions = observations.map(([x]) => x).sort((a, b) => a - b);
    const regions = regionsForReadings(positions, pattern, percentage);
    const available = regions.length ? observations.filter(([x]) => !regions.some(region => inRegion(x, region))) : observations;
    return { observations: available, regions };
  }

  function gapReference(source, regions) {
    const width = regions.reduce((total, [from, to]) => total + (to - from), 0);
    if (!width) return [];
    // Sample uniformly in x across the union, even when bands have different widths.
    let band = 0, offset = 0;
    return Array.from({ length: 600 }, (_, i) => {
      const position = (i + 0.5) * width / 600;
      while (band < regions.length - 1 && position >= offset + (regions[band][1] - regions[band][0])) {
        offset += regions[band][1] - regions[band][0];
        band++;
      }
      const x = regions[band][0] + (position - offset);
      return [x, sourceValue(x, source)];
    });
  }

  function sampleNoise(law, noiseDraw) {
    // The half-unit offset keeps the inverse CDFs away from their endpoints.
    const v = (noiseDraw() * 4294967296 + 0.5) / 4294967296;
    let noise = 0;
    if (law === 'uniform') noise = 2 * v - 1;
    if (law === 'gaussian') {
      noise = Math.sqrt(-2 * Math.log(v)) * Math.cos(2 * Math.PI * noiseDraw());
    }
    if (law === 'exponential') {
      noise = -Math.sign(v - 0.5) * Math.log(1 - 2 * Math.abs(v - 0.5));
    }
    if (law === 'cauchy') noise = Math.tan(Math.PI * (v - 0.5));
    return noise;
  }

  function measure(settings) {
    if (!Number.isFinite(settings.scale) || settings.scale < 0 || settings.scale > 10) {
      throw new Error('Enter a noise value from 0 to 10.');
    }
    const xDraw = randomSequence(settings.seed);
    const noiseDraw = randomSequence(settings.seed ^ 0x9e3779b9);
    const observations = Array.from({ length: settings.count }, () => {
      let x = 2 * xDraw() - 1;
      // Older named sampling recipes retain their original seeded samples.
      if (settings.coverage === 'gap') x = (x < 0 ? -1 : 1) * (0.25 + 0.75 * Math.abs(x));
      if (settings.coverage === 'clustered' && xDraw() < 0.8) x *= 0.3;

      return [x, sourceValue(x, settings.source) + settings.scale * sampleNoise(settings.noise, noiseDraw)];
    });
    return { observations };
  }

  function positionCuts(positions) {
    // A cut records how many readings lie to its left. Equal x values stay together.
    const cuts = [{ count: 0, x: -1 }];
    for (let i = 1; i < positions.length; i++) {
      if (positions[i] === positions[i - 1]) continue;
      const middle = (positions[i - 1] + positions[i]) / 2;
      const short = Number(middle.toFixed(6));
      cuts.push({ count: i, x: short > positions[i - 1] && short < positions[i] ? short : middle });
    }
    cuts.push({ count: positions.length, x: 1 });
    return cuts;
  }

  function closestCountBand(cuts, wanted, centerDistance) {
    let bestCount = Infinity, bestDistance = Infinity, band;
    let right = 1;
    for (let left = 0; left < cuts.length - 1; left++) {
      right = Math.max(left + 1, right);
      while (right < cuts.length - 1 && cuts[right].count - cuts[left].count < wanted) right++;
      for (let end = Math.max(left + 1, right - 1); end <= right; end++) {
        const difference = Math.abs(cuts[end].count - cuts[left].count - wanted);
        const distance = centerDistance(cuts[left], cuts[end]);
        if (difference < bestCount || (difference === bestCount && distance < bestDistance)) {
          bestCount = difference;
          bestDistance = distance;
          band = [cuts[left], cuts[end]];
        }
      }
    }
    return band;
  }

  function nearestCut(cuts, rank) {
    let best = 0;
    for (let i = 1; i < cuts.length; i++) {
      if (Math.abs(cuts[i].count - rank) < Math.abs(cuts[best].count - rank)) best = i;
    }
    return best;
  }

  function regionsForReadings(positions, pattern, percentage) {
    if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) throw new Error('Enter a percentage from 0 to 100.');
    const n = positions.length;
    const wanted = Math.round(n * percentage / 100);
    if (pattern === 'none' || !wanted) return [];
    if (wanted === n) return [[-1, 1]];
    const cuts = positionCuts(positions);
    if (pattern === 'edges') {
      const [left, right] = closestCountBand(cuts, n - wanted, (a, b) => Math.abs(a.count + b.count - n));
      if (Math.abs(right.count - left.count - (n - wanted)) > n - wanted) return [[-1, 1]];
      return [[-1, left.x], [right.x, 1]].filter(([a, b]) => a < b);
    }
    const blocks = { center: 1, three: 3, ten: 10 }[pattern];
    if (!blocks) throw new Error('Choose a supported region pattern.');
    const regions = [];
    let first = 0, assigned = 0;
    for (let block = 1; block <= blocks; block++) {
      const end = nearestCut(cuts, Math.round(n * block / blocks));
      const startRank = cuts[first].count, endRank = cuts[end].count;
      // Round cumulative quotas so even a small sample has one total across patterns.
      const quota = Math.min(endRank - startRank, Math.round(endRank * percentage / 100) - assigned);
      if (quota > 0) {
        const [left, right] = closestCountBand(cuts.slice(first, end + 1), quota,
          (a, b) => Math.abs(a.count + b.count - startRank - endRank));
        const size = right.count - left.count;
        // An indivisible group of identical coordinates can make an empty band closer.
        if (Math.abs(size - quota) <= quota) {
          assigned += size;
          const previous = regions.at(-1);
          if (previous && previous[1] === left.x) previous[1] = right.x;
          else regions.push([left.x, right.x]);
        }
      }
      first = end;
    }
    return regions;
  }

  function bandForPercentage(positions, current, percentage, basis) {
    if (!(percentage > 0 && percentage <= 100)) throw new Error('Choose a percentage above zero and up to 100.');
    const center = (current[0] + current[1]) / 2;
    if (basis === 'width') {
      const width = 2 * percentage / 100;
      const left = Math.max(-1, Math.min(1 - width, center - width / 2));
      return [Number(left.toFixed(12)), Number((left + width).toFixed(12))];
    }
    if (!positions.length) throw new Error('There are no available readings to select.');
    const wanted = Math.max(1, Math.round(positions.length * percentage / 100));
    return closestCountBand(positionCuts(positions), wanted,
      (a, b) => Math.abs((a.x + b.x) / 2 - center)).map(cut => cut.x);
  }

  function splitObservations(observations, settings) {
    const multiple = settings.split === 'three' || settings.split === 'ten';
    const n = observations.length;
    let testCount;
    if (multiple || settings.split === 'random') {
      if (!(settings.fraction > 0 && settings.fraction < 100)) throw new Error('Choose a test percentage between 0 and 100.');
      if (n < 2) throw new Error('This split needs at least two available readings.');
      testCount = Math.max(1, Math.min(n - 1, Math.round(n * settings.fraction / 100)));
    }
    if (settings.split !== 'random') {
      const band = multiple ? null : settings.band ?? (settings.split === 'middle' ? [-0.24, 0.24] : [0.58, 1]);
      const bands = multiple ? regionsForReadings(observations.map(([x]) => x).sort((a, b) => a - b),
        settings.split, 100 * testCount / n) : [band];
      if (bands.some(([from, to]) => !(Number.isFinite(from) && Number.isFinite(to) && -1 <= from && from < to && to <= 1))) {
        throw new Error('Choose a test region from a smaller x to a larger x within −1 and 1.');
      }
      const training = [];
      const test = [];
      for (const point of observations) (bands.some(b => inRegion(point[0], b)) ? test : training).push(point);
      return { training, test, band, bands };
    }

    const points = observations.slice();
    const splitDraw = randomSequence(settings.seed ^ 0x85ebca6b);
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(splitDraw() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return { training: points.slice(testCount), test: points.slice(0, testCount), band: null, bands: [] };
  }

  function generate(settings) {
    const sample = applyMissingData(measure(settings).observations, settings.missing, settings.missingPercentage);
    return splitObservations(sample.observations, settings);
  }

  function medianTrainingDistance(training, test) {
    if (!training.length || !test.length) return null;
    const positions = points => points.map(([x]) => x).sort((a, b) => a - b);
    const trainX = positions(training);
    let nearest = 0;
    const distances = positions(test).map(x => {
      while (nearest + 1 < trainX.length && Math.abs(x - trainX[nearest + 1]) <= Math.abs(x - trainX[nearest])) nearest++;
      return Math.abs(x - trainX[nearest]);
    }).sort((a, b) => a - b);
    const middle = Math.floor(distances.length / 2);
    return (distances[middle] + distances[Math.floor((distances.length - 1) / 2)]) / 2;
  }

  function fitModels({ training, test, gapTargets = [], degrees }, onFit = () => {}) {
    const maxDegree = Math.max(...degrees);
    if (!training.length) throw new Error('The split needs at least one training observation.');
    if (new Set(training.map(([x]) => x)).size <= maxDegree) {
      throw new Error(`Degree ${maxDegree} requires at least ${maxDegree + 1} distinct training observations.`);
    }

    const workingPlaces = Math.max(48, 2 * maxDegree + 24);
    function placesFor(sample) {
      const magnitude = Math.max(...sample.map(([, y]) => Math.abs(y)));
      return workingPlaces + (magnitude > 0 ? Math.max(0, -Math.ceil(Math.log10(magnitude))) : 0);
    }
    // A change of response units must not erase a small signal on the fixed-point grid.
    const digits = placesFor(training);
    const unit = 10n ** BigInt(digits);
    const mul = (a, b) => a * b / unit;
    const div = (a, b) => a * unit / b;
    const floatBits = new DataView(new ArrayBuffer(8));
    function fixed(number, scale = unit) {
      // Preserve the exact binary value of each generated coordinate before
      // rounding onto the fixed-point grid. A shortest decimal string can
      // perturb a high-degree fit even when it round-trips through Number.
      floatBits.setFloat64(0, number);
      const bits = floatBits.getBigUint64(0);
      const exponent = (bits >> 52n) & 0x7ffn;
      const fraction = bits & ((1n << 52n) - 1n);
      const mantissa = exponent === 0n ? fraction : (1n << 52n) | fraction;
      const shift = (exponent === 0n ? 1n : exponent) - 1075n;
      const magnitude = shift < 0n ? (mantissa * scale) >> -shift : (mantissa * scale) << shift;
      return bits >> 63n ? -magnitude : magnitude;
    }
    const decimal = value => Number(`${value}e-${digits}`);
    const scaledTraining = training.map(([x, y]) => [fixed(x), fixed(y)]);
    // A finer grid for held-out responses affects scoring alone.
    function evaluationSet(points) {
      const places = Math.max(digits, placesFor(points));
      const scale = 10n ** BigInt(places);
      return { points: points.map(([x, y]) => [fixed(x), fixed(y, scale)]), places };
    }
    const testSet = evaluationSet(test);
    const gapSet = evaluationSet(gapTargets);
    const xSums = Array(2 * maxDegree + 1).fill(0n);
    const xySums = Array(maxDegree + 1).fill(0n);
    for (const [x, y] of scaledTraining) {
      let power = unit;
      for (let i = 0; i < xSums.length; i++) {
        xSums[i] += power;
        if (i <= maxDegree) xySums[i] += mul(power, y);
        power = mul(power, x);
      }
    }

    const matrix = xySums.map((ySum, row) =>
      [...xSums.slice(row, row + maxDegree + 1), ySum]);
    const requested = new Set(degrees);
    const rhs = maxDegree + 1;
    function predict(coefficients, x) {
      let y = 0n;
      for (let i = coefficients.length - 1; i >= 0; i--) y = mul(y, x) + coefficients[i];
      return y;
    }
    function mse(coefficients, sample, places = digits) {
      if (!sample.length) return null;
      const scoreScale = 10n ** BigInt(places - digits);
      let squaredError = 0n;
      for (const [x, y] of sample) {
        const residual = y - predict(coefficients, x) * scoreScale;
        squaredError += residual * residual;
      }
      return Number(`${squaredError / BigInt(sample.length)}e-${2 * places}`);
    }

    // Eliminate once. Each leading block supplies the fit at that degree.
    for (let pivot = 0; pivot <= maxDegree; pivot++) {
      const row = matrix[pivot];
      if (row[pivot] <= 0n) {
        throw new Error(`This sample is too ill-conditioned at degree ${pivot}. Try a lower degree or wider coverage.`);
      }
      for (let i = pivot + 1; i <= rhs; i++) row[i] = div(row[i], row[pivot]);
      row[pivot] = unit;
      for (let j = pivot + 1; j <= maxDegree; j++) {
        const target = matrix[j];
        for (let i = pivot + 1; i <= rhs; i++) target[i] -= mul(target[pivot], row[i]);
      }
      if (!requested.has(pivot)) continue;

      const coefficients = Array(pivot + 1).fill(0n);
      for (let j = pivot; j >= 0; j--) {
        let value = matrix[j][rhs];
        for (let i = j + 1; i <= pivot; i++) value -= mul(matrix[j][i], coefficients[i]);
        coefficients[j] = value;
      }

      const curve = Array.from({ length: 401 }, (_, i) => {
        const x = i / 200 - 1;
        return [x, decimal(predict(coefficients, fixed(x)))];
      });
      onFit({
        degree: pivot, curve, trainingMse: mse(coefficients, scaledTraining),
        testMse: mse(coefficients, testSet.points, testSet.places),
        gapMse: mse(coefficients, gapSet.points, gapSet.places),
      });
    }
  }

  return { generate, measure, applyMissingData, regionsForReadings, gapReference, splitObservations, bandForPercentage, medianTrainingDistance, freshSeed,
    ...sources, fitModels, randomSequence, sampleNoise };
}

if (typeof module !== 'undefined') {
  const { createSources } = require('./sources.js');
  module.exports = { createModel: () => createModel(createSources) };
}
