'use strict';

// These cells also run from file://. The student downloads one self-contained notebook.
const curveNotebook = (() => {
  const sources = {
    sine: `def source(x):
    x = np.asarray(x, dtype=float)
    y = np.zeros_like(x)
    for wave in source_parameters["components"]:
        angle = 2 * np.pi * wave["frequency"] * x
        phase = math.fmod(wave["phase"], 360)
        signal = np.cos(angle) if phase in (90, -270) else np.sin(angle + phase * np.pi / 180)
        y += wave["amplitude"] * signal
    return y`,
    step: `def source(x):
    x = np.asarray(x, dtype=float)
    y = np.full_like(x, source_parameters["initial"])
    for jump in source_parameters["jumps"]:
        y = y + np.where(x >= jump["location"], jump["delta"], 0)
    return y`,
    polynomial: `def source(x):
    x = np.asarray(x, dtype=float)
    a = source_parameters["coefficients"]
    if source_parameters.get("basis") == "chebyshev":
        first, second = np.zeros_like(x), np.zeros_like(x)
        for weight in a[:0:-1]:
            first, second = weight + 2 * x * first - second, first
        return a[0] + x * first - second
    higher = np.zeros_like(x)
    for weight in a[:1:-1]:
        higher = higher * x + weight
    return higher * x * x + (a[1] if len(a) > 1 else 0) * x + a[0]`,
  };

  const packageCheck = String.raw`# Check the packages in this notebook's Python kernel.
from importlib import import_module
from importlib.util import find_spec

required_modules = ("numpy", "pandas", "matplotlib.pyplot", "IPython.display")
packages = [module.split(".")[0] for module in required_modules]
missing = [package for package in packages if find_spec(package) is None]
if missing:
    raise ModuleNotFoundError(
        "Run this command in a new notebook cell:\n\n%pip install " + " ".join(missing)
        + "\n\nThen restart the kernel and run all cells again."
    )

for module in required_modules:
    try:
        import_module(module)
    except (ImportError, OSError, ValueError) as error:
        raise ImportError(f"This kernel found the package but could not load {module}. {error}") from error
print("Ready to run. This kernel can import " + ", ".join(packages) + ".")`;

  const imports = `import math
from decimal import Decimal, ROUND_HALF_UP
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from IPython.display import display`;

  const seededDraws = `def viewer_uniforms(seed, n):
    # Unsigned 32-bit arithmetic replays the same sequence in Python and the browser.
    steps = np.arange(1, n + 1, dtype=np.uint32)
    state = np.uint32(seed) + np.uint32(0x6d2b79f5) * steps
    value = (state ^ (state >> 15)) * (state | 1)
    value ^= value + ((value ^ (value >> 7)) * (value | 61))
    return (value ^ (value >> 14)).astype(float) / 2**32


def measure(seed):
    x = 2 * viewer_uniforms(seed, observation_count) - 1
    n_draws = 2 * len(x) if noise == "gaussian" else len(x)
    draws = viewer_uniforms(seed ^ 0x9e3779b9, n_draws)
    u = (draws[::2] if noise == "gaussian" else draws) + 0.5 / 2**32
    if noise == "gaussian":
        error = np.sqrt(-2 * np.log(u)) * np.cos(2 * np.pi * draws[1::2])
    elif noise == "uniform":
        error = 2 * u - 1
    elif noise == "exponential":
        error = -np.sign(u - 0.5) * np.log(1 - 2 * np.abs(u - 0.5))
    elif noise == "cauchy":
        error = np.tan(np.pi * (u - 0.5))
    elif noise == "none":
        error = np.zeros_like(x)
    else:
        raise ValueError("Choose gaussian, uniform, exponential, cauchy or none.")
    return pd.DataFrame({"x": x, "y": source(x) + noise_scale * error})


measurements = measure(measurement_seed)`;

  const measuredPlot = `fig, ax = plt.subplots(figsize=(7, 3))
ax.scatter(measurements.x, measurements.y, s=12)
ax.set(xlabel="x", ylabel="Measured y", title=f"{len(measurements)} measurements")
plt.show()`;

  const regionTools = `def round_count(value):
    return math.floor(value + 0.5)


def region_bounds(data, pattern, percent):
    # Choose bands by observation count. Ties in x always stay together.
    x = np.sort(data.x.to_numpy())
    n = len(x)
    wanted = round_count(n * percent / 100)
    if pattern == "none" or wanted == 0:
        return []
    if wanted == n:
        return [(-1., 1.)]
    ranks = [0]
    bounds = [-1.]
    for i in range(1, n):
        if x[i] == x[i - 1]:
            continue
        mid = float((x[i - 1] + x[i]) / 2)
        short = float(Decimal.from_float(mid).quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP))
        ranks.append(i)
        bounds.append(short if x[i - 1] < short < x[i] else mid)
    ranks.append(n)
    bounds.append(1.)

    def central_band(first, end, quota):
        best = (math.inf, math.inf)
        right = first + 1
        for left in range(first, end):
            right = max(right, left + 1)
            while right < end and ranks[right] - ranks[left] < quota:
                right += 1
            for stop in range(max(left + 1, right - 1), right + 1):
                size = ranks[stop] - ranks[left]
                offset = abs(ranks[left] + ranks[stop] - ranks[first] - ranks[end])
                cost = (abs(size - quota), offset)
                if cost < best:
                    best, pair = cost, (left, stop)
        return pair

    if pattern == "edges":
        keep = n - wanted
        left, right = central_band(0, len(ranks) - 1, keep)
        if abs(ranks[right] - ranks[left] - keep) > keep:
            return [(-1., 1.)]
        return [(a, b) for a, b in [(-1., bounds[left]), (bounds[right], 1.)] if a < b]

    blocks = {"center": 1, "three": 3, "ten": 10}[pattern]
    bands = []
    first, assigned = 0, 0
    for block in range(1, blocks + 1):
        target = round_count(n * block / blocks)
        end = min(range(len(ranks)), key=lambda j: abs(ranks[j] - target))
        quota = min(ranks[end] - ranks[first], round_count(ranks[end] * percent / 100) - assigned)
        if quota > 0:
            left, right = central_band(first, end, quota)
            size = ranks[right] - ranks[left]
            if abs(size - quota) <= quota:
                assigned += size
                if bands and bands[-1][1] == bounds[left]:
                    bands[-1] = (bands[-1][0], bounds[right])
                else:
                    bands.append((bounds[left], bounds[right]))
        first = end
    return bands


def inside(data, bands):
    mask = np.zeros(len(data), dtype=bool)
    for left, right in bands:
        mask |= data.x.between(left, right).to_numpy()
    return mask`;

  const splitting = `def split_readings(data, seed):
    if split_method == "region":
        test_mask = inside(data, [holdout_region])
        return data.loc[~test_mask], data.loc[test_mask]
    n = len(data)
    if n < 2:
        raise ValueError("This split needs two available readings.")
    count = max(1, min(n - 1, round_count(n * test_percent / 100)))
    if split_method in ("three", "ten"):
        bands = region_bounds(data, split_method, 100 * count / n)
        test_mask = inside(data, bands)
        return data.loc[~test_mask], data.loc[test_mask]
    if split_method != "random":
        raise ValueError("Choose random, region, three or ten.")
    positions = np.arange(n)
    draws = viewer_uniforms(seed ^ 0x85ebca6b, n - 1)
    for i, draw in zip(range(n - 1, 0, -1), draws):
        j = int(draw * (i + 1))
        positions[i], positions[j] = positions[j], positions[i]
    return data.iloc[positions[count:]], data.iloc[positions[:count]]


def training_for_fit(training):
    # The median and exclusion ranking use training y values only.
    pct = ignore_percent if ignore_outliers else 0
    count = round_count(len(training) * pct / 100)
    if count == 0:
        return training
    ranked = (training.y - training.y.median()).abs().sort_values(ascending=False, kind="stable")
    return training.drop(index=ranked.index[:count])


training, test = split_readings(available, measurement_seed if split_seed is None else split_seed)
retained = training_for_fit(training)
print(f"{len(training)} training, {len(test)} held out, {len(retained)} used for fitting")
if retained.empty:
    raise ValueError("This configuration leaves no training readings to fit.")`;


  const polynomialMath = `def quotient(a, positive_b):
    # The viewer's fixed-point divisions truncate toward zero.
    return a // positive_b if a >= 0 else -((-a) // positive_b)


def fixed(value, unit):
    numerator, denominator = float(value).as_integer_ratio()
    return quotient(numerator * unit, denominator)


def as_float(value, places):
    return float(f"{value}e-{places}")


def response_places(data, working_places):
    largest = data.y.abs().max() if len(data) else 0
    return working_places + (max(0, -math.ceil(math.log10(largest))) if largest > 0 else 0)


class FixedPolynomial:
    def __init__(self, coefficients, places, working_places):
        self.coefficients = coefficients
        self.places = places
        self.working_places = working_places
        self.unit = 10 ** places

    def scaled_prediction(self, x):
        x = fixed(x, self.unit)
        value = 0
        for coefficient in reversed(self.coefficients):
            value = quotient(value * x, self.unit) + coefficient
        return value

    def predict(self, xs):
        return np.array([as_float(self.scaled_prediction(x), self.places) for x in xs])

    def mse(self, data):
        if data.empty:
            return np.nan
        places = max(self.places, response_places(data, self.working_places))
        unit = 10 ** places
        factor = 10 ** (places - self.places)
        error = sum((fixed(y, unit) - factor * self.scaled_prediction(x)) ** 2
                    for x, y in zip(data.x, data.y))
        return as_float(error // len(data), 2 * places)


def fit_polynomials(data, degrees):
    # The leading blocks of the normal equations give the fits for all requested degrees.
    degree = max(degrees)
    if degree >= data.x.nunique():
        raise ValueError(f"Degree {degree} needs {degree + 1} distinct training x values.")
    working_places = max(48, 2 * degree + 24)
    places = response_places(data, working_places)
    unit = 10 ** places
    moments = [0] * (2 * degree + 1)
    responses = [0] * (degree + 1)
    for x, y in zip(data.x, data.y):
        x, y, power = fixed(x, unit), fixed(y, unit), unit
        for i in range(len(moments)):
            moments[i] += power
            if i <= degree:
                responses[i] += quotient(power * y, unit)
            power = quotient(power * x, unit)

    matrix = [moments[i:i + degree + 1] + [responses[i]] for i in range(degree + 1)]
    fits = {}
    for pivot, row in enumerate(matrix):
        divisor = row[pivot]
        if divisor <= 0:
            raise ArithmeticError(f"The training sample is ill-conditioned at degree {pivot}. Try a lower degree.")
        for i in range(pivot + 1, degree + 2):
            row[i] = quotient(row[i] * unit, divisor)
        for target in matrix[pivot + 1:]:
            for i in range(pivot + 1, degree + 2):
                target[i] -= quotient(target[pivot] * row[i], unit)
        if pivot in degrees:
            coefficients = [0] * (pivot + 1)
            for j in range(pivot, -1, -1):
                correction = sum(quotient(matrix[j][i] * coefficients[i], unit)
                                 for i in range(j + 1, pivot + 1))
                coefficients[j] = matrix[j][-1] - correction
            fits[pivot] = FixedPolynomial(coefficients, places, working_places)
    return fits`;

  const takeFit = `maximum = min(max_degree, retained.x.nunique() - 1)
fits = fit_polynomials(retained, range(maximum + 1))
degree = maximum if selected_degree is None else selected_degree
if degree not in fits:
    raise ValueError(f"Choose a selected degree from 0 to {maximum} for this training set.")
scores = pd.DataFrame({"train_mse": {d: fit.mse(retained) for d, fit in fits.items()}})
scores.index.name = "degree"
scores.loc[[degree]]`;

  const fitPlot = `fig, ax = plt.subplots(figsize=(7, 3))
ax.scatter(retained.x, retained.y, s=12, label="Training readings")
ax.plot(grid, fits[degree].predict(grid), color="#68419a", label=f"Degree {degree}")
for left, right in missing_regions:
    ax.axvspan(left, right, color="#e2ece9", zorder=-1)
ax.set(xlabel="x", ylabel="y", title="Fit using training readings")
ax.legend()
plt.show()`;

  const reference = `def source_reference(bands):
    # The viewer scores 600 midpoints spaced evenly across the union of the bands.
    xs = []
    width = sum(right - left for left, right in bands)
    if width:
        band, offset = 0, 0.
        for i in range(600):
            position = (i + 0.5) * width / 600
            while band < len(bands) - 1 and position >= offset + (bands[band][1] - bands[band][0]):
                offset += bands[band][1] - bands[band][0]
                band += 1
            xs.append(bands[band][0] + (position - offset))
    x = np.asarray(xs)
    return pd.DataFrame({"x": x, "y": source(x)})`;

  const repeated = `# Each pair of degrees sees the same measurements, split and training exclusions.
other = comparison_degree
if other is None:
    other = min(5, maximum)
    if other == degree:
        other = degree // 2
if other not in fits:
    raise ValueError(f"Choose a comparison degree from 0 to {maximum} for this training set.")
candidate_degrees = sorted({degree, other})
records = []
skipped = 0
ill_conditioned = 0
for draw in range(1, repeat_draws + 1):
    seed = (measurement_seed + draw) % 1_000_000
    readings = measure(seed)
    fresh, _ = apply_mask(readings)
    if len(fresh) < 2:
        skipped += 1
        continue
    heldout_seed = split_seed if keep_split_seed and split_seed is not None else seed
    train, heldout = split_readings(fresh, heldout_seed)
    used = training_for_fit(train)
    if used.x.nunique() <= max(candidate_degrees) or heldout.empty:
        skipped += 1
        continue
    try:
        fitted = fit_polynomials(used, candidate_degrees)
    except ArithmeticError:
        ill_conditioned += 1
        continue
    for d, polynomial in fitted.items():
        records.append({"seed": seed, "degree": d, "test_mse": polynomial.mse(heldout)})
trials = pd.DataFrame(records, columns=["seed", "degree", "test_mse"])
print(f"Comparable draws: {repeat_draws - skipped - ill_conditioned} of {repeat_draws}.")
if skipped or ill_conditioned:
    print(f"Insufficient training or test readings: {skipped}. Ill-conditioned fits: {ill_conditioned}.")
if len(trials):
    display(trials.groupby("degree").test_mse.median().rename("median held-out MSE"))
    if len(candidate_degrees) == 2:
        first, second = candidate_degrees
        paired = trials.pivot(index="seed", columns="degree", values="test_mse")
        print(f"Lower test MSE: degree {first} on {(paired[first] < paired[second]).sum()} draws, "
              f"degree {second} on {(paired[second] < paired[first]).sum()}, "
              f"ties on {(paired[first] == paired[second]).sum()}.")`;

  function build(recipe) {
    if (!recipe.measurement) throw new Error('Generate measurements before exporting a notebook.');
    if (!Object.hasOwn(sources, recipe.source?.type) || recipe.model.family !== 'polynomial') {
      throw new Error('Notebook export supports sine, step and polynomial sources with a Polynomial fit. Choose and apply those settings to export this exercise.');
    }
    const missing = recipe.exercise === 'missing-data';
    const title = missing ? 'Gap filling with polynomial models' : 'Model selection with noisy measurements';
    const m = recipe.measurement, s = recipe.split, fit = recipe.model;
    const mask = recipe.missingData ?? {pattern: 'none', percent: 0};
    const selected = recipe.view.selectedLevel;
    const cells = [];
    function add(id, type, text, folded = false) {
      const cell = {cell_type: type, id, metadata: {}, source: text};
      if (type === 'code') {
        cell.execution_count = null;
        cell.outputs = [];
        if (folded) cell.metadata.jupyter = {source_hidden: true};
      }
      cells.push(cell);
    }
    const md = (id, text) => add(id, 'markdown', text);
    const code = (id, text, folded) => add(id, 'code', text, folded);
    const bool = value => value ? 'True' : 'False';
    // The exported source specification contains enum strings, finite numbers and arrays.
    const {type, ...sourceParameters} = recipe.source;
    const parameters = JSON.stringify(sourceParameters, null, 2);
    md('welcome', '# ' + title + '\n\nRun the first code cell to check the packages in your Jupyter kernel. Then run the remaining cells in order to replay your browser experiment. Edit the settings and run again to test your prediction. The last experiment repeats it on fresh measurement seeds.');
    code('check-packages', packageCheck);
    code('settings', [
      'source_parameters = ' + parameters,
      'measurement_seed = ' + m.seed, 'observation_count = ' + m.count,
      'noise = ' + JSON.stringify(m.noise) + '  # none, gaussian, uniform, exponential (two-sided), cauchy', 'noise_scale = ' + m.scale,
      ...(missing ? ['missing_pattern = ' + JSON.stringify(mask.pattern) + '  # none, edges, center, three, ten', 'missing_percent = ' + mask.percent] : []),
      'split_method = ' + JSON.stringify(s.method) + '  # random, region, three, ten', 'test_percent = ' + (s.testPercent ?? 30),
      'holdout_region = (' + (s.from ?? -0.25) + ', ' + (s.to ?? 0.25) + ')',
      'split_seed = ' + (s.seed ?? 'None') + '  # None follows the measurement seed.',
      'keep_split_seed = ' + bool(s.fixedSeed) + '  # Keep a fixed split seed when drawing new measurements.',
      'ignore_outliers = ' + bool(fit.ignoreOutliers), 'ignore_percent = ' + fit.outlierPercent,
      'max_degree = ' + fit.maximum, 'selected_degree = ' + (selected ?? 'None') + '  # None displays the highest fitted degree.',
      'comparison_degree = None  # Compare with degree 5, or a lower degree when needed.', 'repeat_draws = 10',
    ].join('\n'));
    code('libraries', imports);
    md('source-stage', '## 1. Generate the source\n\nInspect the clean signal before taking measurements. Its parameters stay fixed across the repeated draws.');
    code('source', sources[type] + '\n\ngrid = np.arange(401) / 200 - 1');
    code('plot-source', 'fig, ax = plt.subplots(figsize=(7, 2.5))\nax.plot(grid, source(grid), color="#08766b")\nax.set(xlabel="x", ylabel="Source value", title="The source before measurement")\nplt.show()');
    md('measurement-stage', '## 2. Generate measurements\n\nOne seeded stream draws x. Another draws the measurement errors. Increase the noise scale and predict which readings will move.');
    code('measurements', seededDraws);
    code('plot-measurements', measuredPlot);
    md('split-stage', missing ? '## 3. Remove readings, then form a holdout\n\nThe mask removes readings before the training–test split. The shaded bands mark their x regions.' : '## 3. Form a training–test split\n\nSet aside the holdout before fitting. Outlier exclusion, when enabled, uses the training responses.');
    code('region-helpers', regionTools, true);
    code('mask', missing ? `def apply_mask(readings):
    bands = region_bounds(readings, missing_pattern, missing_percent)
    return readings.loc[~inside(readings, bands)], bands


available, missing_regions = apply_mask(measurements)` : `def apply_mask(readings):
    return readings, []


available, missing_regions = apply_mask(measurements)`);
    if (missing) code('plot-mask', `fig, ax = plt.subplots(figsize=(7, 2.5))
ax.scatter(available.x, available.y, s=12)
for left, right in missing_regions:
    ax.axvspan(left, right, color="#e2ece9", zorder=-1)
ax.set(xlabel="x", ylabel="Measured y", title=f"{len(available)} of {len(measurements)} readings available")
plt.show()`);
    code('split', splitting);
    md('validation', missing
      ? '**How could you validate gap filling?** This notebook makes one holdout from the available readings. In blocked cross-validation you withhold a different contiguous x-region in each round and score its readings. This tests how well a model spans a gap.'
      : '**What is k-fold cross-validation?** This notebook uses one holdout. If its error guides your choice of degree, it serves as validation data. In k-fold cross-validation, each training reading gets one turn in a validation fold. Fit on the other folds and compare degrees by their average validation error. Reserve a separate test set for the final choice.');
    md('fit-stage', '## 4. Fit polynomial models to the training readings\n\nFor each degree, minimize the sum of squared training residuals. The numerical helper uses Python integers for the same fixed-point arithmetic and precision rule as the browser. The plotted predictions are converted to floating point.');
    code('polynomial-solver', polynomialMath, true);
    code('fit', takeFit);
    code('plot-fit', fitPlot);
    const target = missing ? 'gap_source_mse' : 'source_mse';
    md('reveal-stage', '## 5. Reveal the test readings and the source\n\nBefore running this cell, predict which degree will do best on the holdout. Test MSE uses measured responses. The clean-source score uses ' + (missing ? '600 positions across the missing regions. An empty gap or test set has no MSE.' : '600 positions across the full x interval. An empty test set has no MSE.'));
    code('reveal', reference + '\n\n' + [
      'reference = source_reference(' + (missing ? 'missing_regions' : '[(-1., 1.)]') + ')',
      'scores["test_mse"] = [fits[d].mse(test) for d in scores.index]',
      'scores["' + target + '"] = [fits[d].mse(reference) for d in scores.index]',
      'display(scores.loc[[degree]])', 'scores',
    ].join('\n'));
    code('plot-reveal', [
      'fig, (ax, errors) = plt.subplots(1, 2, figsize=(11, 3.5))',
      'ax.scatter(retained.x, retained.y, s=10, label="Training")',
      'ax.scatter(test.x, test.y, s=16, marker="D", label="Test")',
      'ax.plot(grid, source(grid), "--", color="#08766b", label="Source")',
      'ax.plot(grid, fits[degree].predict(grid), color="#68419a", label=f"Degree {degree}")',
      'for left, right in missing_regions:', '    ax.axvspan(left, right, color="#e2ece9", zorder=-1)',
      'ax.set(xlabel="x", ylabel="y")', 'ax.legend()', 'scores.plot(ax=errors, marker=".")',
      'if (scores > 0).any().any():', '    errors.set_yscale("symlog", linthresh=max(float(scores.where(scores > 0).min().min()), 1e-300))',
      'errors.set(xlabel="Polynomial degree", ylabel="Mean squared error")', 'fig.tight_layout()', 'plt.show()',
    ].join('\n'));
    md('repeat-stage', '## 6. Does the same model win again?\n\nChoose two degrees in the settings cell. Each pair gets the same fresh measurements and holdout. Change the number of draws to see how often your conclusion holds.');
    code('repeat', repeated);
    return {nbformat: 4, nbformat_minor: 5, metadata: {
      kernelspec: {display_name: 'Python 3', language: 'python', name: 'python3'},
      language_info: {name: 'python'}, signals_and_models: {settings: recipe},
    }, cells};
  }
  return {build};
})();

if (typeof module !== 'undefined') module.exports = curveNotebook;
