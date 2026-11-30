// The factory also runs inside a Blob worker when the page is opened from disk.
function createModel() {
  function randomSequence(seed) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), state | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  const presets = {
    sine: { type: 'sine', components: [
      { frequency: 1, amplitude: 0.72, phase: 0 },
      { frequency: 2.5, amplitude: 0.28, phase: 90 },
    ] },
    polynomial: { type: 'polynomial', coefficients: [0.25, 0.4, -0.65, 0.8] },
    step: { type: 'step' },
  };

  function sourcePreset(type) {
    return structuredClone(presets[type]);
  }

  function sourceValue(x, source) {
    // Older experiment recipes identify a preset by its name.
    if (!source || typeof source === 'string') source = presets[source] || presets.sine;
    if (source.type === 'step') return x < 0 ? -0.65 : 0.65;
    if (source.type === 'polynomial') {
      const a = source.coefficients;
      let higher = 0;
      for (let i = a.length - 1; i >= 2; i--) higher = higher * x + a[i];
      // Preserve the original cubic's arithmetic order on the reference samples.
      return higher * x * x + (a[1] ?? 0) * x + a[0];
    }
    let sum = 0;
    for (const { frequency, amplitude, phase } of source.components) {
      const angle = 2 * Math.PI * frequency * x;
      const degrees = phase % 360;
      // An exact quarter-turn retains the cosine used in the seeded example.
      const wave = degrees === 90 || degrees === -270
        ? Math.cos(angle) : Math.sin(angle + degrees * Math.PI / 180);
      sum += amplitude * wave;
    }
    return sum;
  }

  function sourcePoints(source) {
    if (source.type === 'step') return [[-1, -0.65], [0, -0.65], [0, 0.65], [1, 0.65]];
    const frequency = source.type === 'sine' ? Math.max(...source.components.map(w => w.frequency)) : 0;
    // The domain is two x units wide. Use at least 24 segments per cycle.
    const intervals = Math.max(400, Math.ceil(2 * frequency * 24));
    return Array.from({ length: intervals + 1 }, (_, i) => {
      const x = 2 * i / intervals - 1;
      return [x, sourceValue(x, source)];
    });
  }

  function generate(settings) {
    if (!Number.isFinite(settings.scale) || settings.scale < 0 || settings.scale > 10) {
      throw new Error('Enter a noise value from 0 to 10.');
    }
    const xDraw = randomSequence(settings.seed);
    const noiseDraw = randomSequence(settings.seed ^ 0x9e3779b9);
    const splitDraw = randomSequence(settings.seed ^ 0x85ebca6b);
    const points = Array.from({ length: settings.count }, () => {
      const u = xDraw();
      let x = 2 * u - 1;
      if (settings.coverage === 'gap') x = (x < 0 ? -1 : 1) * (0.25 + 0.75 * Math.abs(x));
      if (settings.coverage === 'clustered' && xDraw() < 0.8) x *= 0.3;

      // The half-unit offset keeps the inverse CDFs away from their endpoints.
      const v = (noiseDraw() * 4294967296 + 0.5) / 4294967296;
      let noise = 0;
      if (settings.noise === 'uniform') noise = 2 * v - 1;
      if (settings.noise === 'gaussian') {
        noise = Math.sqrt(-2 * Math.log(v)) * Math.cos(2 * Math.PI * noiseDraw());
      }
      if (settings.noise === 'exponential') {
        noise = -Math.sign(v - 0.5) * Math.log(1 - 2 * Math.abs(v - 0.5));
      }
      if (settings.noise === 'cauchy') noise = Math.tan(Math.PI * (v - 0.5));
      return [x, sourceValue(x, settings.source) + settings.scale * noise];
    });

    if (settings.split !== 'random') {
      const band = settings.split === 'middle' ? [-0.24, 0.24] : [0.58, 1];
      const inBand = ([x]) => x >= band[0] && x <= band[1];
      return { training: points.filter(point => !inBand(point)), test: points.filter(inBand), band };
    }

    const testCount = Math.round(points.length * settings.fraction / 100);
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(splitDraw() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return { training: points.slice(testCount), test: points.slice(0, testCount), band: null };
  }

  function fitModels({ training, test, degrees }, onFit = () => {}) {
    const maxDegree = Math.max(...degrees);
    if (!test.length) throw new Error('There are no test observations. Change the split or sampling coverage.');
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
    const testDigits = Math.max(digits, placesFor(test));
    const testUnit = 10n ** BigInt(testDigits);
    const scaledTest = test.map(([x, y]) => [fixed(x), fixed(y, testUnit)]);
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
        testMse: mse(coefficients, scaledTest, testDigits),
      });
    }
  }

  return { generate, sourceValue, sourcePreset, sourcePoints, fitModels, randomSequence };
}

if (typeof module !== 'undefined') module.exports = { createModel };
