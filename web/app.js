'use strict';

const model = createModel();
const byId = id => document.getElementById(id);
const experiment = byId('experiment');
const splitting = byId('splitting');
const fitting = byId('fitting');
const sourcePanel = byId('source-panel');
const splitPanel = byId('split-panel');
const missingPattern = byId('missing-pattern');
const defaultMissingPattern = missingPattern.value;
const missingPercentage = byId('missing-percentage');
const regionSizing = byId('region-sizing');
const sourceStage = byId('source-stage');
const experimentStage = byId('experiment-stage');
const defaultComplexity = Number(fitting.elements.degree.defaultValue);
const families = {
  polynomial: { name: 'Polynomial', label: 'Degree', maxLevel: n => Math.min(100, n - 1), first: 0, baseline: 0 },
  spline: { name: 'Natural cubic spline', label: 'Interior knots', maxLevel: n => n - 2, first: 0, baseline: -1 },
  trigonometric: { name: 'Trigonometric', label: 'Harmonics', maxLevel: n => Math.min(20, Math.floor((n - 1) / 2)), first: 0, baseline: 0 },
  tree: { name: 'Regression tree', label: 'Maximum leaves', maxLevel: n => Math.min(20, n), first: 1, baseline: 1 },
};
let family = 'polynomial';
let requestedComplexity = defaultComplexity;
const previousFits = new Map();
const splitTrials = new Map();
const usedSeeds = new Set();
let fittedPeriod;
let fitRequestLevel;
const scoreTable = byId('scores');
const trainColor = '#1162b6';
const testColor = '#a3490c';
const fitColor = '#6040ae';
const gapColor = '#08766b';
let measurement;
let missingData;
let activeSplit;
let proposedSplit;
let pendingSettings = false;
let pendingSplit = false;
let acceptedSource;
let sourceCurve = [];
let results = [];
let selectedLevel;
let worker;
let revealed = false;
let gapsRevealed = false;
let dataArea;
let errorX;
let runStatus = '';
let distinctTrainingX = 0;
let pendingRender = 0;

function readSettings() {
  const data = new FormData(experiment);
  return {
    source: acceptedSource, noise: data.get('noise'),
    count: Number(data.get('count')), scale: Number(data.get('scale')),
  };
}

function readSplit() {
  const { split, fraction, from, to } = splitting.elements;
  return split.value === 'region'
    ? { split: 'region', band: [from.valueAsNumber, to.valueAsNumber] }
    : { split: split.value, fraction: fraction.valueAsNumber };
}

function percentOf(part, total) {
  return total ? format(100 * part / total) + '%' : '—';
}

function splitLabel(settings, parts) {
  const name = { random: 'Random', region: 'Region', three: 'Three regions', ten: 'Ten regions' }[settings.split];
  if (Number.isFinite(settings.fraction)) return name + ' (' + settings.fraction + '%)';
  if (parts) return name + ' (' + percentOf(parts.test.length, parts.training.length + parts.test.length) + ')';
  return name;
}

function xCoverage(bands) {
  return format(50 * bands.reduce((sum, [from, to]) => sum + (to - from), 0)) + '%';
}

function measurementLabel() {
  const { noise, scale } = experiment.elements;
  if (noise.value === 'none') return 'No noise';
  const name = noise.selectedOptions[0].text;
  if (!scale.validity.valid) return name;
  const symbol = { gaussian: 'σ = ', uniform: '±', exponential: 'b = ', cauchy: 'γ = ' }[noise.value];
  return name + ' (' + symbol + scale.valueAsNumber + ')';
}

function testScore(value) {
  return value === null ? 'No readings to score' : format(value);
}

function setMessage(message, isError = false) {
  byId('message').textContent = message;
  byId('message').classList.toggle('error', isError);
}

function updateStatus() {
  if (!measurement) {
    setMessage('Choose the number of readings and the measurement noise, then generate data.');
    return;
  }
  if (!activeSplit) {
    const availableCount = missingData.observations.length;
    const masked = measurement.observations.length - availableCount;
    setMessage(`${measurement.observations.length} measured · ${masked} missing · ${availableCount} available`
      + (availableCount < 2 ? '. Change the missing pattern to make more readings available.' : '. Choose a split before fitting.'));
    return;
  }
  const count = `${activeSplit.training.length} training · ${activeSplit.test.length} test`;
  const fit = results.find(result => result.level === selectedLevel);
  const training = fit ? ` · Training MSE ${format(fit.trainingMse)}` : '';
  const test = fit && revealed && activeSplit.test.length ? ` · Test MSE ${testScore(fit.testMse)}` : '';
  const gap = fit && gapsRevealed ? ` · Source MSE in gaps ${format(fit.gapMse)}` : '';
  setMessage(count + training + test + gap + runStatus);
}

function updateComplexityLimit() {
  const spec = families[family];
  const input = fitting.elements.degree;
  const maximum = Math.max(spec.first, spec.maxLevel(distinctTrainingX));
  input.min = spec.first;
  input.max = maximum;
  // Keep the intended endpoint when a smaller split temporarily limits the fit.
  input.value = Math.min(maximum, requestedComplexity);
  const note = byId('complexity-limit');
  note.hidden = family !== 'spline' && maximum >= Math.max(defaultComplexity, requestedComplexity);
  if (note.hidden) note.textContent = '';
  else if (!distinctTrainingX) note.textContent = 'There are no training readings to fit.';
  else if (family === 'spline' && distinctTrainingX < 2) note.textContent = 'A spline needs at least two distinct training x values.';
  else note.textContent = `Upper limit ${maximum} for ${distinctTrainingX} distinct training x ${distinctTrainingX === 1 ? 'value' : 'values'}.`;
}

function updateFitControls() {
  byId('stop').hidden = !worker;
  for (const button of fitting.querySelectorAll('button[type=submit]')) {
    button.disabled = Boolean(!activeSplit?.training.length || worker || pendingSettings || pendingSplit
      || (family === 'spline' && distinctTrainingX < 2));
  }
}

function stopFit() {
  cancelAnimationFrame(pendingRender);
  pendingRender = 0;
  if (worker) worker.terminate();
  worker = null;
  updateFitControls();
}

function generationError(message) {
  const output = byId('generation-error');
  output.textContent = message;
  output.hidden = !message;
}

function updatePendingSettings() {
  const settings = readSettings();
  pendingSettings = Boolean(measurement && (experiment.matches(':invalid')
    || Object.keys(settings).some(key => settings[key] !== measurement.settings[key])));
  byId('pending-settings').hidden = !pendingSettings;
  byId('measurement-summary').textContent = measurementLabel() + (pendingSettings ? ' · edited' : '');
  const region = splitting.elements.split.value === 'region';
  const count = missingData?.observations.length ?? 0;
  byId('fraction-field').hidden = splitting.elements.fraction.disabled = region;
  byId('region-fields').hidden = byId('region-fields').disabled = !region;
  regionSizing.hidden = !region;
  regionSizing.querySelector('button').disabled = pendingSettings || !count;
  const { from, to } = splitting.elements;
  to.setCustomValidity(region && from.valueAsNumber >= to.valueAsNumber ? 'To x must be greater than From x.' : '');
  const draft = readSplit();
  const valid = splitting.matches(':valid');
  pendingSplit = Boolean(activeSplit && (!valid || JSON.stringify(draft) !== JSON.stringify(activeSplit.settings)));
  proposedSplit = activeSplit && !pendingSplit ? activeSplit : undefined;
  if (!proposedSplit && valid && count >= (region ? 1 : 2)) {
    proposedSplit = model.splitObservations(missingData.observations, { ...draft, seed: measurement.seed });
  }
  byId('apply-split').disabled = pendingSettings || !proposedSplit;
  byId('split-summary').textContent = splitLabel(draft, proposedSplit) + (pendingSplit ? ' · edited' : '');
  byId('split-draft').hidden = !pendingSplit;
  if (pendingSplit) byId('split-draft').textContent = `Showing ${splitLabel(activeSplit.settings, activeSplit)}. Apply split to use your edits.`;
  byId('data-plot').classList.toggle('region-select', Boolean(measurement && splitPanel.open && region && !pendingSettings));
  const readout = byId('region-share');
  if (proposedSplit) {
    const selected = proposedSplit.test.length;
    readout.textContent = `${selected} of ${count} available readings (${percentOf(selected, count)})`
      + (draft.split === 'random' ? '' : ` · ${xCoverage(proposedSplit.bands)} of the x range`);
    const requestedBands = { three: 3, ten: 10 }[draft.split];
    if (requestedBands && proposedSplit.bands.length < requestedBands) {
      const actual = proposedSplit.bands.length;
      readout.textContent += ` · ${actual} separate test ${actual === 1 ? 'region' : 'regions'} at this sample size and percentage.`;
    }
  } else readout.textContent = valid ? '' : region ? 'Enter two increasing x values within −1 and 1.' : 'Enter a test percentage from 1 to 99.';
  updateFitControls();
}

function clearFits() {
  stopFit();
  previousFits.clear();
  results = [];
  selectedLevel = undefined;
  revealed = false;
  gapsRevealed = false;
  byId('full-fit').checked = false;
  runStatus = '';
}

function showWorkspace() {
  const editing = sourcePanel.open || !acceptedSource;
  sourceStage.hidden = !editing;
  experimentStage.hidden = editing;
  if (!editing) {
    byId('source-summary').textContent = sourceName(acceptedSource);
  }
  updatePendingSettings();
  renderResults();
}

function acceptSource(source) {
  if (JSON.stringify(source) !== JSON.stringify(acceptedSource)) {
    acceptedSource = source;
    sourceCurve = model.sourcePoints(source);
    measurement = missingData = activeSplit = undefined;
    missingPattern.value = defaultMissingPattern;
    splitTrials.clear();
    distinctTrainingX = 0;
    clearFits();
    generationError('');
  }
  byId('measurement-panel').hidden = false;
  byId('measurement-panel').open = true;
  showWorkspace();
  byId('measurement-panel').querySelector('summary').focus();
}

const sourceEditor = createSourceEditor(model, acceptSource);
function editSource() {
  byId('cancel-source').hidden = !acceptedSource;
  byId('open-example').hidden = Boolean(acceptedSource);
  sourceEditor.syncExperiment(acceptedSource, Boolean(measurement));
  showWorkspace();
}

function applyMissingPattern() {
  missingPercentage.disabled = missingPattern.value === 'none';
  const entered = missingPercentage.valueAsNumber;
  if (!Number.isFinite(entered) || entered < 0 || entered > 100) {
    missingPercentage.value = missingData?.percentage ?? missingPercentage.defaultValue;
  }
  const percentage = missingPercentage.valueAsNumber;
  const selection = model.applyMissingData(measurement.observations, missingPattern.value,
    missingPercentage.disabled ? 0 : percentage);
  missingData = { ...selection, percentage, positions: selection.observations.map(([x]) => x).sort((a, b) => a - b),
    gapTargets: model.gapReference(acceptedSource, selection.regions) };
  activeSplit = undefined;
  splitTrials.clear();
  distinctTrainingX = 0;
  clearFits();
  byId('model-panel').open = false;
  updatePendingSettings();
  renderResults();
}

function generate(seed = model.freshSeed(usedSeeds), pattern = defaultMissingPattern) {
  if (!acceptedSource) return false;
  generationError('');
  const settings = readSettings();
  let next;
  try {
    next = model.measure({ ...settings, seed });
  } catch (error) {
    generationError(error.message);
    return false;
  }
  usedSeeds.add(seed);
  measurement = { ...next, settings, seed };
  missingPattern.value = pattern;
  const { noise } = experiment.elements;
  const noiseLabel = settings.noise === 'none' ? 'no y noise'
    : `${noise.selectedOptions[0].text} y noise (${byId('scale-label').textContent} ${settings.scale})`;
  byId('pending-settings').textContent = `The displayed sample uses seed ${seed}, ${settings.count} observations, `
    + `${noiseLabel}. Generate data to apply your edits.`;
  applyMissingPattern();
  byId('missing-panel').open = true;
  byId('missing-panel').querySelector('summary').focus();
  return true;
}

function applySplit() {
  if (!missingData || byId('apply-split').disabled || !splitting.reportValidity()) return false;
  if (activeSplit && !pendingSplit) return true;
  const settings = readSplit();
  const parts = proposedSplit;
  activeSplit = { ...parts, settings, distance: model.medianTrainingDistance(parts.training, parts.test) };
  distinctTrainingX = new Set(parts.training.map(([x]) => x)).size;
  updateComplexityLimit();
  clearFits();
  updatePendingSettings();
  renderResults();
  return true;
}

function fit(level, sweep) {
  if (!activeSplit?.training.length || pendingSettings || pendingSplit || (family === 'spline' && distinctTrainingX < 2)) return;
  stopFit();
  const spec = families[family];
  const levels = sweep ? Array.from({ length: level - spec.first + 1 }, (_, i) => i + spec.first) : [level];
  if (!levels.includes(spec.baseline)) levels.unshift(spec.baseline);
  const period = fitting.elements.period.valueAsNumber;
  if (family === 'polynomial' && distinctTrainingX <= level) {
    setMessage(`Degree ${level} needs at least ${level + 1} distinct training observations.`, true);
    return;
  }
  fitRequestLevel = level;
  fittedPeriod = family === 'trigonometric' ? period : undefined;
  previousFits.delete(comparisonKey());
  results = [];
  selectedLevel = undefined;
  runStatus = ` · Fitting 0 / ${levels.length}`;
  renderResults();
  byId('no-fits').hidden = true;

  const workerSource = `
    const fitModels = ${model.fitModels.toString()};
    const curves = (${createCurveModels.toString()})();
    onmessage = event => {
      try {
        const input = event.data;
        if (input.family === 'polynomial') {
          fitModels({ ...input, degrees: input.levels }, ({ degree, ...result }) => {
            postMessage({ result: { ...result, level: degree, parameters: degree + 1 } });
          });
        } else {
          curves.fitCurveModels(input, result => postMessage({ result }));
        }
        postMessage({ done: true });
      } catch (error) {
        postMessage({ error: error.message });
      }
    };
  `;
  const url = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  try {
    worker = new Worker(url);
  } catch (error) {
    showFitError(error.message);
    return;
  } finally {
    URL.revokeObjectURL(url);
  }
  const currentWorker = worker;
  currentWorker.onmessage = ({ data }) => {
    if (worker !== currentWorker) return;
    if (data.error) {
      showFitError(data.error);
    } else if (data.result) {
      results.push(data.result);
      selectedLevel = data.result.level;
      runStatus = ` · Fitting ${results.length} / ${levels.length}`;
      if (!pendingRender) {
        pendingRender = requestAnimationFrame(() => {
          pendingRender = 0;
          renderResults();
        });
      }
    } else if (data.done) {
      stopFit();
      runStatus = '';
      renderResults();
    }
  };
  currentWorker.onerror = event => {
    if (worker !== currentWorker) return;
    showFitError(event.message || 'The browser could not start the calculation worker.');
  };
  currentWorker.postMessage({ training: activeSplit.training, test: activeSplit.test, gapTargets: missingData.gapTargets,
    levels, family, period });
  updateFitControls();
}

function showFitError(message) {
  stopFit();
  runStatus = '';
  renderResults();
  setMessage(message, true);
}

function drawData() {
  if (experimentStage.hidden || !acceptedSource) return;
  const regions = missingData?.regions ?? [];
  const sample = activeSplit && !revealed ? activeSplit.training : missingData?.observations || [];
  const fit = results.find(result => result.level === selectedLevel);
  const visibleSource = measurement && !gapsRevealed && regions.length
    ? sourceCurve.filter(([x]) => !regions.some(([from, to]) => x >= from && x <= to)) : sourceCurve;
  const extent = fit && byId('full-fit').checked ? [...sample, ...fit.curve] : sample;
  const graph = sourcePlot(byId('data-plot'), visibleSource, extent);
  const { context, x, area } = graph;
  dataArea = area;
  byId('fit-range-note').hidden = !fit || byId('full-fit').checked
    || !fit.curve.some(([, y]) => graph.y(y) < area.top || graph.y(y) > area.bottom);
  shadeGaps(graph, regions);
  for (const [from, to] of activeSplit?.bands ?? []) {
    context.fillStyle = 'rgba(238, 158, 66, 0.18)';
    context.fillRect(x(from), area.top, x(to) - x(from), area.bottom - area.top);
  }
  const draft = Boolean(splitPanel.open && proposedSplit?.bands.length && !pendingSettings && (!activeSplit || pendingSplit));
  if (draft) {
    context.save();
    context.setLineDash([6, 4]);
    context.strokeStyle = '#9b5316';
    for (const [from, to] of proposedSplit.bands) {
      context.strokeRect(x(from), area.top + 1, x(to) - x(from), area.bottom - area.top - 2);
    }
    context.restore();
  }
  byId('draft-key').hidden = !draft;
  byId('draft-key').textContent = proposedSplit?.bands.length > 1 ? 'Proposed test regions' : 'Proposed test region';
  byId('gap-key').hidden = !regions.length;
  const gapInfo = byId('gap-info');
  gapInfo.hidden = !regions.length;
  if (regions.length) {
    const bands = regions.map(([from, to]) => `[${format(from)}, ${format(to)}]`).join(', ');
    gapInfo.textContent = `Masked intervals cover ${xCoverage(regions)} of x. ${bands}.`
      + (gapsRevealed ? ' Recovery error compares the fit with the clean source at 600 positions in these gaps.' : '');
  }
  let start = -1;
  for (const [from, to] of regions) {
    sourceWithin(graph, sourceCurve, start, from, '#657690');
    if (!measurement || gapsRevealed) sourceWithin(graph, sourceCurve, from, to, gapsRevealed ? gapColor : '#657690');
    start = to;
  }
  sourceWithin(graph, sourceCurve, start, 1, '#657690');
  if (fit) path(graph, fit.curve, fitColor);
  if (activeSplit) {
    dots(graph, activeSplit.training, trainColor);
    if (revealed) dots(graph, activeSplit.test, testColor, true);
    else {
      context.fillStyle = testColor;
      for (const [value] of activeSplit.test) context.fillRect(x(value) - 0.6, area.bottom - 6, 1.2, 6);
    }
  } else if (measurement) {
    dots(graph, missingData.observations, '#485b71');
  }
}

function complexity(fit) {
  return family === 'tree' ? fit.level : fit.parameters;
}

function drawErrors() {
  if (!activeSplit || experimentStage.hidden) return;
  const log = byId('log-scale').checked;
  const training = results.map(fit => [complexity(fit), fit.trainingMse]);
  const test = revealed ? results.map(fit => [complexity(fit), fit.testMse]) : [];
  const gap = gapsRevealed ? results.map(fit => [complexity(fit), fit.gapMse]) : [];
  const values = [...training, ...test, ...gap].map(point => point[1]).filter(Number.isFinite);
  const maxCount = Math.max(2, ...training.map(point => point[0]));
  const xStep = Math.ceil((maxCount - 1) / 5);
  const xTicks = [];
  for (let count = 1; count < maxCount; count += xStep) xTicks.push(count);
  xTicks.push(maxCount);

  const positive = values.filter(value => value > 0);
  const high = positive.length ? Math.ceil(Math.log10(Math.max(...positive))) : 0;
  const low = Math.min(high - 2, positive.length ? Math.floor(Math.log10(Math.min(...positive))) : -2);
  const transform = value => Math.max(low, Math.log10(value));
  const exponentStep = Math.ceil((high - low) / 5);
  const logTicks = Array.from({ length: Math.floor((high - low) / exponentStep) + 1 }, (_, i) => low + i * exponentStep);
  const yTicks = log ? logTicks : linearTicks(0, Math.max(0, ...values) || 1);
  const logLabel = exponent => exponent < -3 || exponent >= 4 ? `1e${exponent}` : format(10 ** exponent);
  const graph = plot(byId('error-plot'), [1, maxCount], [yTicks[0], log ? high : yTicks.at(-1)],
    family === 'tree' ? 'Maximum leaves' : 'Fitted parameters', log ? 'MSE (log)' : 'MSE', xTicks, yTicks,
    log ? logLabel : format);
  const formatSeries = points => points.filter(([, value]) => Number.isFinite(value))
    .map(([count, value]) => [count, log ? transform(value) : value]);
  const selected = results.find(fit => fit.level === selectedLevel);
  if (selected) {
    const selectedX = graph.x(complexity(selected));
    graph.context.strokeStyle = '#ccd7ea';
    graph.context.beginPath();
    graph.context.moveTo(selectedX, graph.area.top);
    graph.context.lineTo(selectedX, graph.area.bottom);
    graph.context.stroke();
  }
  path(graph, formatSeries(training), trainColor);
  dots(graph, formatSeries(training), trainColor);
  path(graph, formatSeries(test), testColor, true);
  dots(graph, formatSeries(test), testColor, true);
  path(graph, formatSeries(gap), gapColor, true);
  dots(graph, formatSeries(gap), gapColor);
  errorX = graph.x;
}

function fitLabel(level) {
  if (level < 0) return 'Training mean';
  if (family === 'spline' && level === 0) return 'Line';
  return `${families[family].label.toLowerCase()} ${level}`;
}

function comparisonKey() {
  return fittedPeriod === undefined ? family : `${family}-${fittedPeriod}`;
}

function renderComparison() {
  const rows = byId('comparison-scores');
  rows.replaceChildren();
  for (const fit of previousFits.values()) {
    const row = rows.insertRow();
    row.insertCell().textContent = fit.name;
    row.insertCell().textContent = format(fit.trainingMse);
    row.insertCell().textContent = revealed || fit.testMse === null ? testScore(fit.testMse) : 'Hidden';
    if (gapsRevealed) row.insertCell().textContent = format(fit.gapMse);
  }
  byId('comparison').hidden = rows.rows.length < 2;
}

function compareSplits(selected, name) {
  const panel = byId('split-comparison');
  const lesson = byId('split-lesson');
  panel.hidden = true;
  lesson.textContent = 'Compare randomly scattered test readings with one or several held-out x-regions.';
  if (!selected || worker) return;
  const key = `${comparisonKey()}/${selected.level}`;
  const trials = splitTrials.get(key) ?? new Map();
  splitTrials.set(key, trials);
  const method = activeSplit.settings.split;
  const label = splitLabel(activeSplit.settings, activeSplit)
    + (method === 'region' ? ` [${activeSplit.band.join(', ')}]` : '');
  trials.set(method, { label, counts: `${activeSplit.training.length} / ${activeSplit.test.length}`,
    distance: activeSplit.distance, training: selected.trainingMse, test: selected.testMse });
  if (trials.size < 2) {
    lesson.textContent = method === 'random'
      ? 'Hold out one or several x-regions on this sample, then fit the same model.'
      : 'Try a random split on this sample and fit the same model.';
    return;
  }
  panel.hidden = false;
  lesson.textContent = 'Compare the errors and distances for this model across splits.';
  byId('split-model').textContent = `${name} · Measurement seed ${measurement.seed}`;
  const rows = byId('split-scores');
  rows.replaceChildren();
  for (const trial of trials.values()) {
    const row = rows.insertRow();
    row.insertCell().textContent = trial.label;
    row.insertCell().textContent = trial.counts;
    row.insertCell().textContent = trial.distance === null ? '—' : format(trial.distance);
    row.insertCell().textContent = format(trial.training);
    row.insertCell().textContent = trial.test === null || revealed ? testScore(trial.test) : 'Hidden';
  }
}

function selectLevel(level) {
  selectedLevel = level;
  const selected = results.find(fit => fit.level === level);
  updateModelSummary(selected);
  let name;
  if (selected) {
    const period = fittedPeriod === undefined ? '' : `, period ${format(fittedPeriod)}`;
    name = `${families[family].name}, ${fitLabel(level)}${period}`;
    previousFits.set(comparisonKey(), { name, trainingMse: selected.trainingMse, testMse: selected.testMse, gapMse: selected.gapMse });
  }
  byId('fit-degree').textContent = selected ? `(${fitLabel(level)})` : '';
  renderComparison();
  compareSplits(selected, name);
  byId('full-fit-field').hidden = !selected;
  document.querySelector('.fit-key').hidden = selectedLevel === undefined;
  for (const button of scoreTable.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.level) === level));
  }
  drawData();
  drawErrors();
  updateStatus();
}

function updateModelSummary(selected = results.find(fit => fit.level === selectedLevel)) {
  const { degree, period } = fitting.elements;
  const name = fitting.elements.family.selectedOptions[0].text;
  const complexity = degree.validity.valid ? degree.valueAsNumber : null;
  function label(level, cycle) {
    if (level === null) return name;
    if (level < 0) return name + ' (training mean)';
    if (family === 'polynomial') return name + ' (' + level + ')';
    if (family === 'trigonometric') return name + ' (' + level + ' harmonics, period ' + cycle + ')';
    return name + ' (' + level + (family === 'spline' ? ' interior knots)' : ' max leaves)');
  }
  const current = label(complexity, period.value);
  const edited = selected && (complexity !== fitRequestLevel || (family === 'trigonometric' && period.valueAsNumber !== fittedPeriod));
  byId('model-summary').textContent = selected ? label(selected.level, fittedPeriod) + (edited ? ' · next ' + current : '') : current;
}

function renderResults() {
  byId('measurement-panel').hidden = !acceptedSource;
  byId('missing-panel').hidden = splitPanel.hidden = !measurement;
  byId('model-panel').hidden = byId('error-panel').hidden = !activeSplit;
  byId('missing-summary').textContent = missingPattern.selectedOptions[0].text
    + (missingPattern.value === 'none' || !missingData ? '' : ' (' + missingData.percentage + '%)');
  if (measurement) {
    const total = measurement.observations.length, available = missingData.observations.length;
    const masked = total - available;
    byId('missing-count').textContent = `${total} measured · ${masked} missing (${percentOf(masked, total)}) · ${available} available`
      + (missingPattern.value !== 'none' && masked !== Math.round(total * missingData.percentage / 100)
        ? '. Readings at the same x stay together.' : '');
    const requestedGaps = { edges: 2, three: 3, ten: 10 }[missingPattern.value];
    const actualGaps = missingData.regions.length;
    if (masked && requestedGaps && actualGaps < requestedGaps) {
      byId('missing-count').textContent += ` · ${actualGaps} separate ${actualGaps === 1 ? 'gap' : 'gaps'} at this sample size and percentage.`;
    }
  }
  byId('seed-display').textContent = measurement ? `Sample seed ${measurement.seed} · Generate data draws a new seed.` : 'Each draw uses a new random seed.';
  byId('plot-seed').hidden = !measurement;
  byId('plot-seed').textContent = measurement ? `Measurement seed ${measurement.seed}` : '';
  byId('train-key').hidden = byId('reveal').hidden = !activeSplit;
  byId('measured-key').hidden = !measurement || Boolean(activeSplit);
  byId('data-title').textContent = activeSplit ? 'Observations and fit' : missingData?.regions.length
    ? 'Available observations' : measurement ? 'Measured observations' : 'Source curve';
  const splitNotice = byId('split-problem');
  splitNotice.hidden = !activeSplit || Boolean(activeSplit.training.length && activeSplit.test.length);
  if (!splitNotice.hidden) splitNotice.textContent = activeSplit.training.length
    ? 'No readings to score in this test region. You can still fit the training observations.'
    : 'This region contains every reading. Narrow it to leave observations for fitting.';
  byId('band-key').hidden = !activeSplit?.bands.length;
  byId('band-key').textContent = activeSplit?.bands.length > 1 ? 'Test regions' : 'Test region';
  byId('rug-key').hidden = !activeSplit?.test.length || revealed;
  byId('reveal').disabled = !activeSplit;
  byId('reveal-gaps').hidden = !missingData?.regions.length;
  byId('reveal-gaps').setAttribute('aria-pressed', String(gapsRevealed));
  byId('reveal-gaps').textContent = gapsRevealed ? 'Hide source in gaps' : 'Reveal source in gaps';
  byId('gap-source-key').hidden = byId('gap-line').hidden = byId('gap-column').hidden = byId('family-gap-column').hidden = !gapsRevealed;
  byId('no-fits').hidden = Boolean(!activeSplit?.training.length || results.length || worker);
  byId('reveal').setAttribute('aria-pressed', String(revealed));
  byId('reveal').textContent = revealed ? 'Hide test results' : 'Reveal test results';
  byId('test-key').hidden = byId('test-line').hidden = !revealed || !activeSplit?.test.length;
  scoreTable.replaceChildren();
  byId('complexity-column').textContent = families[family].label;
  byId('parameters-column').textContent = family === 'tree' ? 'Leaves fitted' : 'Parameters';
  for (const { level, parameters, trainingMse, testMse, gapMse } of results) {
    const row = scoreTable.insertRow();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = level;
    button.textContent = level < 0 ? 'Mean' : level;
    button.setAttribute('aria-label', `Show ${fitLabel(level)} fit`);
    row.insertCell().append(button);
    row.insertCell().textContent = parameters;
    row.insertCell().textContent = format(trainingMse);
    row.insertCell().textContent = revealed || testMse === null ? testScore(testMse) : 'Hidden';
    if (gapsRevealed) row.insertCell().textContent = format(gapMse);
  }
  selectLevel(selectedLevel);
}

experiment.addEventListener('submit', event => {
  event.preventDefault();
  generate();
});
byId('replay-form').addEventListener('submit', event => {
  event.preventDefault();
  if (!experiment.reportValidity()) return;
  const field = event.currentTarget.elements.seed;
  generate(field.value === '' ? undefined : field.valueAsNumber);
});
experiment.addEventListener('invalid', event => {
  const field = event.target.labels?.[0]?.textContent.trim() || 'Experiment setting';
  generationError(`Check “${field}”. ${event.target.validationMessage}`);
}, true);
function settingsEdited() {
  generationError('');
  updatePendingSettings();
  drawData();
}
experiment.addEventListener('input', settingsEdited);
experiment.addEventListener('change', settingsEdited);
experiment.elements.noise.addEventListener('change', event => {
  const kind = event.target.value;
  const labels = { gaussian: 'Std. dev.', uniform: 'Half-width', exponential: 'Scale', cauchy: 'Scale', none: 'Scale' };
  byId('scale-label').textContent = labels[kind];
  experiment.elements.scale.disabled = kind === 'none';
});
missingPattern.addEventListener('change', applyMissingPattern);
missingPercentage.addEventListener('input', () => {
  if (missingPercentage.validity.valid) applyMissingPattern();
});
missingPercentage.addEventListener('change', () => {
  if (!missingPercentage.validity.valid) missingPercentage.value = missingData.percentage;
});
byId('continue-to-split').addEventListener('click', () => {
  splitPanel.open = true;
  splitPanel.querySelector('summary').focus();
});
regionSizing.addEventListener('submit', event => {
  event.preventDefault();
  if (!missingData?.observations.length || pendingSettings) return;
  const current = splitting.matches(':valid') ? readSplit().band : [-1, 1];
  const { percentage, basis } = regionSizing.elements;
  const band = model.bandForPercentage(missingData.positions, current, percentage.valueAsNumber, basis.value);
  [splitting.elements.from.value, splitting.elements.to.value] = band;
  settingsEdited();
});
splitting.addEventListener('input', settingsEdited);
splitting.addEventListener('change', settingsEdited);
splitting.addEventListener('submit', event => {
  event.preventDefault();
  if (applySplit() && activeSplit.training.length) {
    byId('model-panel').open = true;
    byId('model-panel').querySelector('summary').focus();
  }
});

const dataPlot = byId('data-plot');
let drag;
function dragX(event) {
  const pixel = event.clientX - dataPlot.getBoundingClientRect().left;
  const x = 2 * (pixel - dataArea.left) / (dataArea.right - dataArea.left) - 1;
  return Number(Math.max(-1, Math.min(1, x)).toFixed(3));
}
dataPlot.addEventListener('pointerdown', event => {
  if (!dataPlot.classList.contains('region-select') || !event.isPrimary || event.button !== 0) return;
  if (event.offsetX < dataArea.left || event.offsetX > dataArea.right || event.offsetY < dataArea.top || event.offsetY > dataArea.bottom) return;
  drag = { start: dragX(event), pointer: event.pointerId };
  dataPlot.setPointerCapture(event.pointerId);
});
function dragRegion(event) {
  if (!drag || drag.pointer !== event.pointerId) return;
  const end = dragX(event);
  if (end === drag.start) return;
  splitting.elements.from.value = Math.min(drag.start, end);
  splitting.elements.to.value = Math.max(drag.start, end);
  settingsEdited();
}
dataPlot.addEventListener('pointermove', dragRegion);
dataPlot.addEventListener('pointerup', event => {
  dragRegion(event);
  drag = undefined;
});
dataPlot.addEventListener('lostpointercapture', () => { drag = undefined; });
fitting.elements.family.addEventListener('change', () => {
  stopFit();
  family = fitting.elements.family.value;
  const spec = families[family];
  requestedComplexity = defaultComplexity;
  byId('complexity-label').textContent = spec.label;
  byId('period-field').hidden = family !== 'trigonometric';
  fitting.elements.period.disabled = family !== 'trigonometric';
  byId('fit-single').textContent = family === 'polynomial' ? 'Fit degree' : 'Fit model';
  byId('fit-sweep').textContent = family === 'polynomial' ? 'Fit 0 to degree' : 'Sweep fits';
  byId('spline-note').hidden = family !== 'spline';
  updateComplexityLimit();
  updateFitControls();
  results = [];
  selectedLevel = undefined;
  runStatus = '';
  renderResults();
});
fitting.addEventListener('input', event => {
  if (event.target.name === 'degree' && event.target.validity.valid) requestedComplexity = event.target.valueAsNumber;
  if (event.target.name === 'degree' || event.target.name === 'period') updateModelSummary();
});
fitting.addEventListener('submit', event => {
  event.preventDefault();
  fit(fitting.elements.degree.valueAsNumber, event.submitter?.value === 'sweep');
});
byId('stop').addEventListener('click', () => {
  stopFit();
  runStatus = ' · Fit cancelled';
  renderResults();
});
byId('reveal').addEventListener('click', () => {
  revealed = !revealed;
  renderResults();
});
byId('reveal-gaps').addEventListener('click', () => {
  gapsRevealed = !gapsRevealed;
  renderResults();
});
byId('full-fit').addEventListener('change', drawData);
byId('log-scale').addEventListener('change', drawErrors);
scoreTable.addEventListener('click', event => {
  if (event.target.matches('button[data-level]')) selectLevel(Number(event.target.dataset.level));
});
byId('error-plot').addEventListener('click', event => {
  if (!results.length) return;
  const closest = results.reduce((a, b) =>
    Math.abs(errorX(complexity(a)) - event.offsetX) <= Math.abs(errorX(complexity(b)) - event.offsetX) ? a : b);
  selectLevel(closest.level);
});
new ResizeObserver(() => {
  drawData();
  drawErrors();
}).observe(document.querySelector('.results'));

sourcePanel.addEventListener('toggle', () => {
  if (sourcePanel.open) editSource();
  else showWorkspace();
});
splitPanel.addEventListener('toggle', () => { updatePendingSettings(); drawData(); });
byId('cancel-source').addEventListener('click', () => {
  sourceEditor.open(acceptedSource, Boolean(measurement));
  sourcePanel.open = false;
  showWorkspace();
  byId('source-heading').focus();
});
byId('open-example').addEventListener('click', () => {
  // The Python worksheet starts with all 80 readings and a degree-12 sweep.
  const source = model.originalSourcePreset('sine');
  sourceEditor.open(source, false);
  acceptSource(source);
  experiment.elements.count.value = 80;
  requestedComplexity = 12;
  if (generate(23, 'none') && applySplit()) {
    byId('model-panel').open = true;
    fit(fitting.elements.degree.valueAsNumber, true);
  }
});
sourceEditor.open(model.sourcePreset('sine'), false);
editSource();
