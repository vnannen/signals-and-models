'use strict';

const model = createModel();
const byId = id => document.getElementById(id);
const experiment = byId('experiment');
const splitting = byId('splitting');
const fitting = byId('fitting');
const sourcePanel = byId('source-panel');
const splitPanel = byId('split-panel');
const missingPattern = byId('missing-pattern');
const missingLesson = document.body.dataset.exercise === 'missing';
const defaultMissingPattern = missingLesson ? missingPattern.value : 'none';
missingPattern.value = defaultMissingPattern;
const truthLabel = missingLesson ? 'Source MSE in gaps' : 'Source MSE';
const presetSource = model.sourcePreset('sine');
const measurementFields = experiment.querySelectorAll('input, select');
const splitFields = splitting.querySelectorAll('input, select');
const modelFields = fitting.querySelectorAll('input, select');
let measurementFieldsApplied = fieldValues(measurementFields);
let splitFieldsApplied = fieldValues(splitFields);
let sizingApplied = fieldValues(byId('region-sizing').querySelectorAll('input, select'));
let modelFieldsApplied = fieldValues(modelFields);
let sourceSeedApplied = '';
let sourceChanged = false;
const missingPercentage = byId('missing-percentage');
const regionSizing = byId('region-sizing');
const sourceStage = byId('source-stage');
const experimentStage = byId('experiment-stage');
const defaultComplexity = Number(fitting.elements.degree.defaultValue);
const families = {
  polynomial: { name: 'Polynomial', label: 'Degree', maxLevel: n => Math.min(100, n - 1), first: 0, baseline: 0 },
  spline: { name: 'Natural cubic spline', label: 'Interior knots', maxLevel: n => n - 2, first: 0, baseline: -1 },
  trigonometric: { name: 'Trigonometric', label: 'Harmonics', maxLevel: n => Math.min(20, Math.floor((n - 1) / 2)), first: 0, baseline: 0 },
  interpolation: { name: 'Linear interpolation', label: 'Width', first: 0, baseline: 0 },
  tree: { name: 'Regression tree', label: 'Maximum leaves', maxLevel: n => Math.min(20, n), first: 1, baseline: 1 },
};
let family = 'polynomial';
let requestedComplexity = defaultComplexity;
let appliedComplexity = defaultComplexity;
const previousFits = new Map();
const splitTrials = new Map();
const usedSeeds = new Set();
let fittedPeriod;
let fittedKernel = 'none', fittedOrder = 'before';
const scoreTable = byId('scores');
const trainColor = '#1162b6';
const testColor = '#a3490c';
const fitColor = '#6040ae';
const gapColor = '#08766b';
let measurement;
let missingData;
let activeSplit;
let splitSeed;
let proposedSplit;
let pendingSplit = false;
let acceptedSource;
let sourceCurve = [];
let results = [];
let selectedLevel;
let worker;
let fitJob;
let revealed = false;
let sourceRevealed = false;
let dataArea;
let errorX;
let runStatus = '';
let distinctTrainingX = 0;
let fittedSample;
let compressed = false;
let pendingRender = 0;

function readSettings(source = acceptedSource) {
  const data = new FormData(experiment);
  return {
    source, noise: data.get('noise'),
    count: Number(data.get('count')), scale: Number(data.get('scale')),
  };
}

function readSplit() {
  const { split, fraction, from, to, splitSeed: fixedSeed } = splitting.elements;
  if (split.value === 'region') return {split: 'region', band: [from.valueAsNumber, to.valueAsNumber]};
  const settings = {split: split.value, fraction: fraction.valueAsNumber};
  if (split.value === 'random') settings.seed = fixedSeed.value === '' ? splitSeed : fixedSeed.valueAsNumber;
  return settings;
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
  return noiseLabel(noise.value, scale.validity.valid ? scale.valueAsNumber : NaN);
}

function scoreText(value, scored, total) {
  if (value === null || value === undefined) return total === 0 ? 'No readings' : 'No coverage';
  if (!Number.isFinite(value)) return 'Off scale';
  return format(value) + (scored !== undefined && scored < total ? ' (partial)' : '');
}

function setMessage(message, isError = false) {
  byId('message').textContent = message;
  byId('message').hidden = !message;
  byId('message').classList.toggle('error', isError);
}

function updateStatus() {
  const fit = results.find(result => result.level === selectedLevel);
  const total = missingData?.gapTargets.length ?? 0;
  const test = activeSplit?.test.length ?? 0;
  byId('selected-fit').hidden = !measurement;
  const size = fit?.parameters == null ? '' : family === 'tree' ? ' · ' + fit.parameters + ' fitted leaves'
    : ' · ' + fit.parameters + (fit.parameters === 1 ? ' coefficient' : ' coefficients');
  byId('selected-name').textContent = fit ? modelName(fit.level) + size
    : activeSplit ? 'Measurements in this split' : 'Measurements';
  byId('training-score').parentElement.hidden = byId('test-score').parentElement.hidden = !activeSplit;
  byId('training-score').textContent = fit ? scoreText(fit.trainingMse) : '—';
  const excluded = fit ? fittedSample?.excluded.size ?? 0 : 0;
  byId('training-count').textContent = excluded ? fittedSample.retained.length + ' used · ' + excluded + ' ignored'
    : activeSplit ? activeSplit.training.length + ' training readings' : '';
  byId('test-score').textContent = !revealed ? 'Hidden' : fit ? scoreText(fit.testMse, fit.testScored, test) : '—';
  byId('test-count').textContent = activeSplit ? test + ' test readings' : '';
  if (revealed && fit?.testScored < test) byId('test-count').textContent += ' · ' + fit.testScored + ' in training span';
  byId('truth-heading').textContent = truthLabel;
  byId('truth-score').textContent = !sourceRevealed ? 'Hidden' : !total ? 'No gap to score'
    : fit ? scoreText(fit.gapMse, fit.sourceScored, total) : '—';
  byId('truth-count').textContent = sourceRevealed && total
    ? (fit?.sourceScored < total ? fit.sourceScored + ' of ' : '') + total + (missingLesson ? ' positions in gaps' : ' positions across the whole curve') : '';
  const count = missingData?.observations.length ?? 0;
  setMessage(runStatus || (!measurement ? 'Generate measurements from this source.'
    : !activeSplit ? count < 2 ? 'Apply a smaller mask to leave readings for a split.' : 'Choose a training and test split.'
    : !fit && activeSplit.training.length ? 'Compare models using the training readings.' : ''));
}

function trainingSample(percent) {
  if (!activeSplit) return { retained: [], excluded: new Set(), distinct: 0, percent: 0 };
  if (activeSplit.filter?.percent !== percent) {
    const sample = medianOutliers(activeSplit.training, percent);
    activeSplit.filter = { ...sample, percent, distinct: new Set(sample.retained.map(([x]) => x)).size };
  }
  return activeSplit.filter;
}

function draftOutlierPercent() {
  const { ignoreOutliers, outlierPercent } = fitting.elements;
  return ignoreOutliers.checked && outlierPercent.validity.valid ? outlierPercent.valueAsNumber : 0;
}

function updateComplexityLimit() {
  const draft = fitting.elements.family.value;
  const sample = trainingSample(draftOutlierPercent());
  distinctTrainingX = sample.distinct;
  if (draft === 'interpolation') return;
  const spec = families[draft];
  const input = fitting.elements.degree;
  const maximum = Math.max(spec.first, spec.maxLevel(distinctTrainingX));
  input.min = spec.first;
  input.max = maximum;
  input.value = Math.min(maximum, requestedComplexity);
  const note = byId('complexity-limit');
  note.hidden = draft !== 'spline' && maximum >= Math.max(defaultComplexity, requestedComplexity);
  note.textContent = !distinctTrainingX ? 'There are no training readings to fit.'
    : 'Upper limit ' + maximum + ' for ' + distinctTrainingX + ' distinct training x values.';
}

function compareLabel() {
  const { family: menu, degree, smoothing, width } = fitting.elements;
  if (menu.value === 'interpolation') return smoothing.value === 'none' ? 'Interpolate training readings'
    : 'Compare widths 0–' + (width.value || '…');
  return 'Compare models ' + families[menu.value].first + '–' + (degree.value || '…');
}

function updateFitControls() {
  const draft = fitting.elements.family.value;
  byId('stop').hidden = !worker;
  byId('export-settings').disabled = Boolean(fitJob || worker);
  byId('fit-sweep').textContent = compareLabel();
  byId('fit-sweep').disabled = Boolean(!distinctTrainingX || fitJob || worker
    || (['spline', 'interpolation'].includes(draft) && distinctTrainingX < 2));
  showModelEdits(fieldsDiffer(modelFields, modelFieldsApplied), !byId('fit-sweep').disabled && fitting.matches(':valid'));
  byId('model-panel').querySelector('.edit-actions button').disabled = Boolean(worker);
}

function fieldsDiffer(fields, applied) {
  return JSON.stringify(fieldValues(fields)) !== JSON.stringify(applied);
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
  const pendingSettings = fieldsDiffer(measurementFields, measurementFieldsApplied);
  byId('pending-settings').hidden = !pendingSettings || !measurement;
  byId('measurement-summary').textContent = measurement ? noiseLabel(measurement.settings.noise, measurement.settings.scale)
    : noiseLabel(measurementFieldsApplied.noise, Number(measurementFieldsApplied.scale));
  showMeasurementEdits(pendingSettings, experiment.matches(':valid'),
    pendingSettings ? '' : generateLabel('Generate data', experiment.elements.seed));
  updateMaskControls();
  const region = splitting.elements.split.value === 'region';
  const count = missingData?.observations.length ?? 0;
  byId('fraction-field').hidden = splitting.elements.fraction.disabled = region;
  byId('region-fields').hidden = byId('region-fields').disabled = !region;
  regionSizing.hidden = !region;
  regionSizing.querySelector('button').disabled = !count;
  const { from, to } = splitting.elements;
  to.setCustomValidity(region && from.valueAsNumber >= to.valueAsNumber ? 'To x must be greater than From x.' : '');
  const random = splitting.elements.split.value === 'random';
  byId('split-seed-field').hidden = splitting.elements.splitSeed.disabled = !random;
  const draft = readSplit();
  const valid = splitting.matches(':valid');
  pendingSplit = Boolean(activeSplit && (!valid || JSON.stringify(draft) !== JSON.stringify(activeSplit.settings)));
  proposedSplit = activeSplit && !pendingSplit ? activeSplit : undefined;
  if (!proposedSplit && valid && count >= (region ? 1 : 2)) {
    proposedSplit = model.splitObservations(missingData.observations, draft);
  }
  const splitEdited = fieldsDiffer(splitFields, splitFieldsApplied);
  const splitAction = random ? generateLabel('Generate split', splitting.elements.splitSeed) : 'Generate split';
  showSplitEdits(splitEdited, Boolean(proposedSplit), splitEdited ? '' : splitAction);
  const seedNote = byId('split-generation-note');
  if (random) {
    const last = activeSplit?.settings.split === 'random' ? 'Last split seed ' + activeSplit.settings.seed + '. ' : '';
    seedNote.textContent = last + (splitting.elements.splitSeed.value === ''
      ? 'Generate split reshuffles these readings.' : 'The fixed seed repeats the assignment on these readings.');
  } else seedNote.textContent = 'The same regions select the same readings. Edit the region settings to try a different holdout.';
  byId('split-summary').textContent = activeSplit ? splitLabel(activeSplit.settings, activeSplit) : initialSplitLabel();
  byId('split-draft').hidden = !pendingSplit;
  if (pendingSplit) byId('split-draft').textContent = `Showing ${splitLabel(activeSplit.settings, activeSplit)}. Choose Apply changes to use your edits.`;
  byId('data-plot').classList.toggle('region-select', Boolean(measurement && splitPanel.open && region));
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
  fitJob = undefined;
  previousFits.clear();
  fittedSample = undefined;
  results = [];
  selectedLevel = undefined;
  revealed = false;
  sourceRevealed = false;
  byId('full-fit').checked = false;
  runStatus = '';
}

function showWorkspace() {
  const editing = !acceptedSource || (sourcePanel.open && (!measurement || sourceChanged || sourceRevealed));
  byId('preview-title').textContent = measurement && sourceChanged ? 'Draft source preview' : 'Source preview';
  sourceStage.hidden = !editing;
  experimentStage.hidden = editing;
  byId('source-summary').textContent = sourceName(acceptedSource || presetSource);
  updatePendingSettings();
  renderResults();
}

function acceptSource(source) {
  const field = experiment.elements.seed;
  const seed = field.value === '' ? measurement?.seed : field.valueAsNumber;
  if (!generate(seed, source, seed !== undefined && seed === measurement?.seed ? splitSeed : seed)) return;
  sourceSeedApplied = byId('source-editor').elements.drawSeed.value;
  sourceChanged = false;
  showSourceEdits(false, true, generateLabel('Generate source', byId('source-editor').elements.drawSeed));
}

const sourceEditor = createSourceEditor(model, acceptSource, preview => {
  const source = acceptedSource || presetSource;
  const differentCurve = JSON.stringify(source) !== JSON.stringify(preview);
  const dirty = differentCurve || byId('source-editor').elements.drawSeed.value !== sourceSeedApplied;
  const changedView = sourceChanged !== differentCurve;
  sourceChanged = differentCurve;
  byId('source-summary').textContent = sourceName(source);
  const valid = Boolean(preview) && byId('source-editor').elements.drawSeed.validity.valid;
  showSourceEdits(dirty, valid, dirty ? '' : generateLabel('Generate source', byId('source-editor').elements.drawSeed));
  if (changedView && measurement && sourcePanel.open) showWorkspace();
});
function editSource() {
  sourceEditor.syncExperiment(acceptedSource, Boolean(measurement));
  showWorkspace();
}

function updateMaskControls() {
  missingPercentage.disabled = missingPattern.value === 'none';
  const dirty = Boolean(missingData && (missingPattern.value !== missingData.pattern
    || (!missingPercentage.disabled && missingPercentage.valueAsNumber !== missingData.percentage)));
  const valid = missingPercentage.disabled || missingPercentage.validity.valid;
  showMaskEdits(dirty, valid, dirty || !activeSplit?.training.length ? '' : 'Continue to model');
}

function applyMissingPattern() {
  const percentage = Number.isFinite(missingPercentage.valueAsNumber) ? missingPercentage.valueAsNumber : 10;
  const selection = model.applyMissingData(measurement.observations, missingPattern.value,
    missingPercentage.disabled ? 0 : percentage);
  missingData = { ...selection, pattern: missingPattern.value, percentage, positions: selection.observations.map(([x]) => x).sort((a, b) => a - b),
    gapTargets: model.gapReference(acceptedSource, missingLesson ? selection.regions : [[-1, 1]]) };
  activeSplit = undefined;
  splitTrials.clear();
  distinctTrainingX = 0;
  clearFits();
  byId('model-panel').open = false;
  updatePendingSettings();
  renderResults();
}

function checkPanel(panel, form) {
  if (form.checkValidity()) return true;
  panel.hidden = false;
  panel.open = true;
  form.reportValidity();
  return false;
}

function generate(seed = model.freshSeed(usedSeeds), source = acceptedSource, holdoutSeed = seed) {
  if (!source) return false;
  generationError('');
  if (!checkPanel(byId('measurement-panel'), experiment) || !checkPanel(splitPanel, splitting)) return false;
  if (missingLesson && !missingPercentage.disabled && !checkPanel(byId('missing-panel'), missingPercentage)) return false;
  const settings = readSettings(source);
  let next, curve;
  try {
    curve = source === acceptedSource ? sourceCurve : model.sourcePoints(source);
    next = model.measure({ ...settings, seed });
  } catch (error) {
    generationError(error.message);
    return false;
  }
  acceptedSource = source;
  sourceCurve = curve;
  usedSeeds.add(seed);
  splitSeed = holdoutSeed;
  usedSeeds.add(splitSeed);
  measurement = { ...next, settings, seed };
  measurementFieldsApplied = fieldValues(measurementFields);
  byId('pending-settings').textContent = 'The current draw uses seed ' + seed + ' and ' + settings.count + ' readings.';
  applyMissingPattern();
  continueToModels();
  return true;
}

function applySplit() {
  if (!proposedSplit || !splitting.reportValidity()) return false;
  if (activeSplit && !pendingSplit) {
    splitFieldsApplied = fieldValues(splitFields);
    sizingApplied = fieldValues(regionSizing.querySelectorAll('input, select'));
    updatePendingSettings();
    return true;
  }
  const settings = readSplit();
  if (settings.split === 'random') {
    splitSeed = settings.seed;
    usedSeeds.add(splitSeed);
  }
  splitFieldsApplied = fieldValues(splitFields);
  sizingApplied = fieldValues(regionSizing.querySelectorAll('input, select'));
  const parts = proposedSplit;
  activeSplit = { ...parts, settings, distance: model.medianTrainingDistance(parts.training, parts.test) };
  showFamilyControls(true);
  const appliedFamily = families[modelFieldsApplied.family];
  if (appliedFamily.maxLevel) {
    const appliedCount = trainingSample(modelFieldsApplied.ignoreOutliers ? Number(modelFieldsApplied.outlierPercent) : 0).distinct;
    const limit = Math.max(appliedFamily.first, appliedFamily.maxLevel(appliedCount));
    modelFieldsApplied.degree = String(Math.min(appliedComplexity, limit));
  }
  clearFits();
  updatePendingSettings();
  renderResults();
  return true;
}

function continueToModels() {
  const ready = applySplit() && activeSplit.training.length;
  const panel = ready ? byId('model-panel') : missingLesson && missingData.observations.length < 2 ? byId('missing-panel') : splitPanel;
  panel.open = true;
  showWorkspace();
  (ready ? byId('fit-sweep') : panel.querySelector('summary')).focus({ preventScroll: true });
}

function fit(selectionOnFinish) {
  if (byId('fit-sweep').disabled || !fitting.reportValidity()) return;
  stopFit();
  fitJob = { selectionOnFinish, submitted: fieldValues(modelFields), endpoint: requestedComplexity, previous: { family, fittedPeriod, fittedKernel, fittedOrder,
    results, selectedLevel, fittedSample, comparisons: new Map(previousFits) } };
  fittedSample = trainingSample(draftOutlierPercent());
  family = fitting.elements.family.value;
  const spec = families[family];
  const level = fitting.elements.degree.valueAsNumber;
  const { smoothing, order, width } = fitting.elements;
  fittedKernel = smoothing.value;
  fittedOrder = order.value;
  const levels = family === 'interpolation' ? (fittedKernel === 'none' ? [0]
    : interpolationWidths(width.valueAsNumber))
    : Array.from({ length: level - spec.first + 1 }, (_, i) => i + spec.first);
  if (!levels.includes(spec.baseline)) levels.unshift(spec.baseline);
  const period = fitting.elements.period.valueAsNumber;
  if (family === 'polynomial' && distinctTrainingX <= level) {
    showFitError(`Degree ${level} needs at least ${level + 1} distinct training observations.`);
    return;
  }
  fittedPeriod = family === 'trigonometric' ? period : undefined;
  previousFits.delete(comparisonKey());
  results = [];
  selectedLevel = undefined;
  runStatus = `Fitting 0 / ${levels.length}`;
  renderResults();
  byId('no-fits').hidden = true;

  const workerSource = `
    const fitModels = ${model.fitModels.toString()};
    const curves = (${createCurveModels.toString()})(${createInterpolator.toString()});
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
      runStatus = `Fitting ${results.length} / ${levels.length}`;
      if (!pendingRender) {
        pendingRender = requestAnimationFrame(() => {
          pendingRender = 0;
          renderResults();
        });
      }
    } else if (data.done) {
      appliedComplexity = fitJob.endpoint;
      modelFieldsApplied = fitJob.submitted;
      if (results.some(result => result.level === fitJob.selectionOnFinish)) selectedLevel = fitJob.selectionOnFinish;
      fitJob = undefined;
      stopFit();
      runStatus = '';
      renderResults();
    }
  };
  currentWorker.onerror = event => {
    if (worker !== currentWorker) return;
    showFitError(event.message || 'The browser could not start the calculation worker.');
  };
  currentWorker.postMessage({ training: fittedSample.retained, test: activeSplit.test, gapTargets: missingData.gapTargets,
    levels, family, period, smoothing: fittedKernel, order: fittedOrder });
  updateFitControls();
}

function restorePreviousFit() {
  stopFit();
  if (!fitJob) return;
  const previous = fitJob.previous;
  ({ family, fittedPeriod, fittedKernel, fittedOrder, results, selectedLevel, fittedSample } = previous);
  previousFits.clear();
  for (const [key, record] of previous.comparisons) previousFits.set(key, record);
  fitJob = undefined;
  updateFitControls();
}

function showFitError(message) {
  restorePreviousFit();
  runStatus = '';
  renderResults();
  setMessage(message, true);
}

function drawData() {
  if (experimentStage.hidden || !acceptedSource) return;
  const regions = missingData?.regions ?? [];
  const sample = activeSplit && !revealed ? activeSplit.training : missingData?.observations || [];
  const fit = results.find(result => result.level === selectedLevel);
  const visibleSource = !measurement || sourceRevealed ? sourceCurve : [];
  const display = medianOutliers(sample, compressed ? 10 : 0);
  const extent = fit && byId('full-fit').checked ? [...display.retained, ...fit.curve] : display.retained;
  const graph = sourcePlot(byId('data-plot'), visibleSource, extent);
  const { context, x, area } = graph;
  dataArea = area;
  shadeGaps(graph, regions);
  for (const [from, to] of activeSplit?.bands ?? []) {
    context.fillStyle = 'rgba(238, 158, 66, 0.18)';
    context.fillRect(x(from), area.top, x(to) - x(from), area.bottom - area.top);
  }
  const draft = Boolean(splitPanel.open && proposedSplit?.bands.length && (!activeSplit || pendingSplit));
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
      + (sourceRevealed ? ' Recovery error compares the fit with the clean source at 600 positions in these gaps.' : '');
  }
  if (visibleSource.length) path(graph, visibleSource, '#657690', true);
  let clipped = false;
  if (fit) {
    path(graph, fit.curve, fitColor);
    if (!byId('full-fit').checked) clipped = markClippedFit(graph, fit.curve);
  }
  const visible = points => points.filter(p => !display.excluded.has(p));
  const ignored = fit && fittedSample ? fittedSample.excluded : new Set();
  if (activeSplit) {
    dots(graph, visible(activeSplit.training.filter(p => !ignored.has(p))), trainColor);
    for (const [px, py] of visible([...ignored])) {
      const col = graph.x(px), row = graph.y(py);
      context.strokeStyle = '#687485';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(col - 3, row - 3); context.lineTo(col + 3, row + 3);
      context.moveTo(col - 3, row + 3); context.lineTo(col + 3, row - 3);
      context.stroke();
    }
    if (revealed) dots(graph, visible(activeSplit.test), testColor, true);
    else {
      context.fillStyle = testColor;
      for (const [value] of activeSplit.test) context.fillRect(x(value) - 0.6, area.bottom - 6, 1.2, 6);
    }
  } else if (measurement) {
    dots(graph, display.retained, '#485b71');
  }
  context.fillStyle = '#b62727';
  for (const [px, py] of display.excluded) {
    context.beginPath();
    context.arc(x(px), py < display.median ? area.bottom - 3.5 : area.top + 3.5, 3.5, 0, 2 * Math.PI);
    context.fill();
  }
  byId('excluded-key').hidden = !ignored.size;
  byId('compressed-key').hidden = !display.excluded.size;
  byId('compressed-key').textContent = 'Compressed outliers (' + display.excluded.size + ')';
  byId('data-plot').setAttribute('aria-label', [
    visibleSource.length ? 'Clean source and visible observations' : 'Visible observations',
    fit && 'selected fit', clipped && 'red border segments mark where the fit leaves the view',
    display.excluded.size && display.excluded.size + ' outliers pinned at the border'
  ].filter(Boolean).join(', '));
}

function complexity(fit) {
  return family === 'tree' || family === 'interpolation' ? fit.level : fit.parameters;
}

function widthLabel() {
  return fittedKernel === 'gaussian' ? 'Gaussian σ' : fittedKernel === 'box' ? 'Box width' : 'Width';
}

function drawErrors() {
  if (!activeSplit || experimentStage.hidden) return;
  const log = byId('log-scale').checked;
  const smooth = byId('smooth-errors').checked;
  const series = [{ key: 'trainingMse', color: trainColor }];
  if (revealed) series.push({ key: 'testMse', color: testColor, ranks: rankFits(results, 'testMse') });
  if (sourceRevealed) series.push({ key: 'gapMse', color: gapColor, ranks: rankFits(results, 'gapMse') });
  const values = series.flatMap(({key}) => results.map(fit => fit[key]));
  const trim = Number(byId('error-zoom').value);
  const range = scoreRange(values, trim, log, results[0]?.trainingMse);
  const widths = family === 'interpolation';
  const lowX = widths ? 0 : 1;
  const last = results.length ? complexity(results.at(-1)) : 0;
  const highX = last > lowX ? last : lowX + 1;
  const ticks = widths ? (last ? Array.from({length: 6}, (_, i) => highX * i / 5) : [0])
    : [...new Set([...Array.from({ length: 5 }, (_, i) => 1 + Math.round((highX - 1) * i / 5)), highX])];
  // Small side margins keep the first and last rank markers entirely visible.
  const pad = (highX - lowX) * 0.045;
  const graph = plot(byId('error-plot'), [lowX - pad, highX + pad], [range.low, range.high],
    widths ? widthLabel() + ' (x units)' : family === 'tree' ? 'Maximum leaves' : 'Fitted parameters',
    log ? 'MSE (log)' : 'MSE', ticks, range.ticks, v => scoreTickLabel(v, range, log));
  const { context: ctx, area } = graph;
  byId('start-key').hidden = !trim || !results.length;
  if (trim && results.length) {
    ctx.strokeStyle = '#9aa9bd';
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(area.left, graph.y(range.anchor));
    ctx.lineTo(area.right, graph.y(range.anchor));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const selected = results.find(fit => fit.level === selectedLevel);
  if (selected) {
    ctx.strokeStyle = '#b7c5d9';
    ctx.beginPath();
    ctx.moveTo(graph.x(complexity(selected)), area.top);
    ctx.lineTo(graph.x(complexity(selected)), area.bottom);
    ctx.stroke();
  }
  for (const {key, color, ranks} of series) {
    const scored = results.filter(fit => Number.isFinite(fit[key]));
    const points = scored.map(fit => [complexity(fit), range.transform(fit[key])]);
    const scores = results.map(fit => fit[key]);
    const line = smooth ? smoothErrorSeries(scores) : scores;
    path(graph, line.map((value, i) => [complexity(results[i]), Number.isFinite(value) ? range.transform(value) : null]),
      color, key !== 'trainingMse');
    dots(graph, points.filter((_, i) => !range.side(scored[i][key])), color, key === 'testMse');
    for (const fit of scored) {
      const px = graph.x(complexity(fit)), off = range.side(fit[key]);
      if (off) {
        const shift = key === 'testMse' ? -4 : key === 'gapMse' ? 4 : 0;
        ctx.fillStyle = color;
        ctx.beginPath();
        const edge = off > 0 ? area.top : area.bottom;
        ctx.moveTo(px + shift, edge);
        ctx.lineTo(px + shift - 3.5, edge + off * 6);
        ctx.lineTo(px + shift + 3.5, edge + off * 6);
        ctx.closePath();
        ctx.fill();
      }
      const rank = ranks?.get(fit.level);
      if (!rank) continue;
      const side = key === 'testMse' ? -1 : 1;
      const cy = Math.max(area.top + 10, Math.min(area.bottom - 10, graph.y(range.transform(fit[key]))));
      const cx = Math.max(area.left + 8, Math.min(area.right - 8, px + side * 8));
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, 2 * Math.PI);
      ctx.fill();
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'white';
      ctx.fillText(String(rank), cx, cy + 3.5);
    }
  }
  const note = byId('zoom-note');
  const zero = log && values.includes(0);
  note.hidden = !smooth && !range.above && !range.below && !zero;
  note.textContent = [smooth ? 'Lines show a three-model moving average. Dots and rankings show measured scores.' : '',
    range.above ? range.above + ' scores above the view (▲).' : '', range.below ? range.below + ' scores below the view (▼).' : '',
    zero ? 'Zero MSE is placed one decade below the smallest positive score on the log scale.' : ''].filter(Boolean).join(' ');
  errorX = graph.x;
}

function fitLabel(level) {
  if (level < 0) return 'Training mean';
  if (family === 'spline' && level === 0) return 'Line';
  if (family === 'interpolation') return level === 0 ? 'Unsmoothed' : widthLabel() + ' ' + format(level)
    + (fittedOrder === 'before' ? ', smooth then interpolate' : ', interpolate then smooth');
  return families[family].label.toLowerCase() + ' ' + level;
}

function modelName(level) {
  const period = fittedPeriod === undefined ? '' : ', period ' + format(fittedPeriod);
  return families[family].name + ' · ' + fitLabel(level) + period;
}

function comparisonKey() {
  const key = family + '/outliers-' + (fittedSample?.percent ?? 0);
  if (family === 'interpolation') return [key, fittedKernel, fittedKernel === 'none' ? '' : fittedOrder].join('/');
  return fittedPeriod === undefined ? key : key + '-' + fittedPeriod;
}

function renderComparison() {
  const rows = byId('comparison-scores');
  rows.replaceChildren();
  for (const fit of previousFits.values()) {
    const row = rows.insertRow();
    row.insertCell().textContent = fit.name;
    row.insertCell().textContent = format(fit.trainingMse);
    row.insertCell().textContent = revealed ? scoreText(fit.testMse, fit.testScored, activeSplit.test.length) : 'Hidden';
    if (sourceRevealed) row.insertCell().textContent = scoreText(fit.gapMse, fit.sourceScored, missingData.gapTargets.length);
  }
  byId('comparison').hidden = rows.rows.length < 2;
}

function compareSplits(selected, name) {
  const panel = byId('split-comparison');
  const lesson = byId('split-lesson');
  panel.hidden = true;
  lesson.textContent = 'Compare randomly scattered test readings with one or several held-out x-regions.';
  if (!selected || fitJob) return;
  const key = `${comparisonKey()}/${selected.level}`;
  const trials = splitTrials.get(key) ?? new Map();
  splitTrials.set(key, trials);
  const method = activeSplit.settings.split;
  const label = splitLabel(activeSplit.settings, activeSplit)
    + (method === 'region' ? ` [${activeSplit.band.join(', ')}]` : '');
  const sample = fittedSample;
  const trainingCount = sample?.excluded.size ? sample.retained.length + ' of ' + activeSplit.training.length : activeSplit.training.length;
  const distance = sample?.excluded.size
    ? (sample.distance ??= model.medianTrainingDistance(sample.retained, activeSplit.test)) : activeSplit.distance;
  trials.set(method, { label, counts: trainingCount + ' / ' + activeSplit.test.length,
    distance, training: selected.trainingMse, test: selected.testMse, testScored: selected.testScored, testCount: activeSplit.test.length });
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
    row.insertCell().textContent = revealed ? scoreText(trial.test, trial.testScored, trial.testCount) : 'Hidden';
  }
}

function selectLevel(level) {
  selectedLevel = level;
  const selected = results.find(fit => fit.level === level);
  updateModelSummary(selected);
  let name;
  if (selected) {
    name = modelName(level) + (fittedSample?.percent ? ' · ignore ' + fittedSample.percent + '%' : '');
    previousFits.set(comparisonKey(), { ...selected, name });
  }
  byId('fit-degree').textContent = selected ? `(${fitLabel(level)})` : '';
  renderComparison();
  compareSplits(selected, name);
  byId('full-fit-field').hidden = !selected;
  byId('compress-outliers').hidden = !measurement;
  byId('compress-outliers').textContent = compressed ? 'Show outliers' : 'Compress outliers';
  byId('compress-outliers').setAttribute('aria-pressed', String(compressed));
  document.querySelector('.fit-key').hidden = selectedLevel === undefined;
  for (const button of scoreTable.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.level) === level));
  }
  drawData();
  drawErrors();
  updateStatus();
}

function updateModelSummary(selected = results.find(fit => fit.level === selectedLevel)) {
  const spec = families[modelFieldsApplied.family];
  const baseline = spec.name + (modelFieldsApplied.family === 'interpolation' ? '' : ' (' + modelFieldsApplied.degree + ')');
  byId('model-summary').textContent = selected ? modelName(selected.level) : baseline;
}

function scoreCell(row, value, rank, kind) {
  const cell = row.insertCell();
  cell.textContent = value;
  if (rank) {
    const badge = document.createElement('span');
    badge.className = 'score-rank ' + kind;
    badge.textContent = '#' + rank;
    badge.setAttribute('aria-label', kind + ' rank ' + rank);
    cell.append(' ', badge);
  }
  return cell;
}

function renderResults() {
  byId('measurement-panel').hidden = !acceptedSource;
  splitPanel.hidden = !measurement;
  byId('missing-panel').hidden = !measurement || !missingLesson;
  byId('model-panel').hidden = byId('error-panel').hidden = !activeSplit;
  const pattern = missingData?.pattern ?? defaultMissingPattern;
  const patternLabel = Array.from(missingPattern.options).find(option => option.value === pattern).text;
  byId('missing-summary').textContent = patternLabel + (pattern === 'none' ? '' : ' (' + (missingData?.percentage ?? 10) + '%)');
  if (measurement) {
    const total = measurement.observations.length, available = missingData.observations.length;
    const masked = total - available;
    byId('missing-count').textContent = `${total} measured · ${masked} missing (${percentOf(masked, total)}) · ${available} available`
      + (pattern !== 'none' && masked !== Math.round(total * missingData.percentage / 100)
        ? '. Readings at the same x stay together.' : '');
    const requestedGaps = { edges: 2, three: 3, ten: 10 }[pattern];
    const actualGaps = missingData.regions.length;
    if (masked && requestedGaps && actualGaps < requestedGaps) {
      byId('missing-count').textContent += ` · ${actualGaps} separate ${actualGaps === 1 ? 'gap' : 'gaps'} at this sample size and percentage.`;
    }
  }
  byId('seed-display').textContent = measurement ? 'Last sample seed ' + measurement.seed + '.' : '';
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
  byId('reveal-source').hidden = !measurement;
  byId('reveal-source').setAttribute('aria-pressed', String(sourceRevealed));
  byId('reveal-source').textContent = sourceRevealed ? 'Hide source' : 'Reveal source';
  byId('source-key').hidden = Boolean(measurement && !sourceRevealed);
  byId('data-plot').setAttribute('aria-label', measurement && !sourceRevealed ? 'Measured observations and selected fit' : 'Clean source and any visible observations and fit');
  for (const id of ['gap-line', 'gap-column', 'family-gap-column']) {
    byId(id).textContent = truthLabel;
    byId(id).hidden = !sourceRevealed;
  }
  byId('no-fits').hidden = Boolean(!activeSplit?.training.length || results.length || worker);
  byId('reveal').setAttribute('aria-pressed', String(revealed));
  byId('reveal').textContent = revealed ? 'Hide test results' : 'Reveal test results';
  byId('test-key').hidden = byId('test-line').hidden = !revealed || !activeSplit?.test.length;
  scoreTable.replaceChildren();
  byId('complexity-column').textContent = families[family].label;
  const widths = family === 'interpolation';
  byId('error-heading').textContent = widths ? 'Error by smoothing width' : 'Error by model complexity';
  byId('error-plot').setAttribute('aria-label', widths ? 'Mean squared error by smoothing width in x units' : 'Mean squared error by model complexity');
  if (widths) byId('complexity-column').textContent = widthLabel();
  byId('parameters-column').textContent = family === 'tree' ? 'Leaves fitted' : 'Parameters';
  byId('parameters-column').hidden = widths;
  const testRanks = revealed ? rankFits(results, 'testMse') : new Map();
  const sourceRanks = sourceRevealed ? rankFits(results, 'gapMse') : new Map();
  byId('rank-note').hidden = !testRanks.size && !sourceRanks.size;
  byId('rank-note').textContent = '①–⑤ Lowest errors';
  for (const fit of results) {
    const { level, parameters, trainingMse, testMse, gapMse } = fit;
    const row = scoreTable.insertRow();
    row.dataset.level = level;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.level = level;
    button.textContent = level < 0 ? 'Mean' : widths ? format(level) : level;
    button.setAttribute('aria-label', 'Show ' + fitLabel(level) + ' fit');
    row.insertCell().append(button);
    if (!widths) row.insertCell().textContent = parameters;
    row.insertCell().textContent = scoreText(trainingMse);
    scoreCell(row, revealed ? scoreText(testMse, fit.testScored, activeSplit.test.length) : 'Hidden', testRanks.get(level), 'test');
    if (sourceRevealed) scoreCell(row, scoreText(gapMse, fit.sourceScored, missingData.gapTargets.length), sourceRanks.get(level), 'source');
  }
  selectLevel(selectedLevel);
}

experiment.addEventListener('submit', event => {
  event.preventDefault();
  const field = experiment.elements.seed;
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
function refreshNoise() {
  const kind = experiment.elements.noise.value;
  const labels = { gaussian: 'Std. dev.', uniform: 'Half-width', exponential: 'Scale', cauchy: 'Scale', none: 'Scale' };
  byId('scale-label').textContent = labels[kind];
  experiment.elements.scale.disabled = kind === 'none';
}
experiment.elements.noise.addEventListener('change', () => { refreshNoise(); settingsEdited(); });
missingPattern.addEventListener('change', updateMaskControls);
missingPercentage.addEventListener('input', updateMaskControls);
function finishMask() {
  if (!missingPercentage.disabled && !missingPercentage.reportValidity()) return;
  if (missingPattern.value !== missingData.pattern || (!missingPercentage.disabled && missingPercentage.valueAsNumber !== missingData.percentage)) applyMissingPattern();
  continueToModels();
}
regionSizing.addEventListener('submit', event => {
  event.preventDefault();
  if (!missingData?.observations.length) return;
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
  continueToModels();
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
function showFamilyControls(resetLimit = false) {
  const { family: menu, period, degree, width, order, smoothing, ignoreOutliers, outlierPercent } = fitting.elements;
  byId('outlier-percent-field').hidden = outlierPercent.disabled = !ignoreOutliers.checked;
  byId('outlier-hint').hidden = !ignoreOutliers.checked;
  const sample = trainingSample(draftOutlierPercent());
  byId('outlier-hint').textContent = sample.retained.length
    ? sample.excluded.size + ' furthest from median training y. Training MSE uses the other ' + sample.retained.length + '. All test readings are kept.'
    : 'Reduce the percentage to leave training readings for fitting.';
  const kind = menu.value, interpolation = kind === 'interpolation';
  const windows = interpolation && smoothing.value !== 'none';
  byId('interpolation-fields').hidden = smoothing.disabled = !interpolation;
  byId('window-fields').hidden = width.disabled = order.disabled = !windows;
  byId('width-label').textContent = smoothing.value === 'gaussian' ? 'Maximum Gaussian σ (x units)' : 'Maximum box width (x units)';
  byId('period-field').hidden = period.disabled = kind !== 'trigonometric';
  byId('spline-note').hidden = kind !== 'spline';
  byId('complexity-field').hidden = degree.disabled = interpolation;
  width.setCustomValidity(windows && !(width.valueAsNumber > 0) ? 'Enter a positive maximum width.' : '');
  if (interpolation) byId('complexity-limit').hidden = true;
  else {
    byId('complexity-label').textContent = {polynomial: 'Maximum degree', spline: 'Maximum interior knots',
      trigonometric: 'Maximum harmonics', tree: 'Maximum leaves'}[kind];
  }
  if (resetLimit) updateComplexityLimit();
  updateFitControls();
}
fitting.elements.family.addEventListener('change', () => {
  requestedComplexity = defaultComplexity;
  showFamilyControls(true);
});
fitting.addEventListener('input', event => {
  if (event.target.name === 'degree' && event.target.validity.valid) requestedComplexity = event.target.valueAsNumber;
  showFamilyControls(['ignoreOutliers', 'outlierPercent'].includes(event.target.name));
});
fitting.addEventListener('submit', event => { event.preventDefault(); fit(); });
byId('stop').addEventListener('click', () => {
  restorePreviousFit();
  runStatus = 'Comparison cancelled.';
  renderResults();
});
byId('reveal').addEventListener('click', () => {
  revealed = !revealed;
  renderResults();
});
byId('reveal-source').addEventListener('click', () => {
  sourceRevealed = !sourceRevealed;
  renderResults();
});
byId('compress-outliers').addEventListener('click', () => {
  compressed = !compressed;
  byId('compress-outliers').textContent = compressed ? 'Show outliers' : 'Compress outliers';
  byId('compress-outliers').setAttribute('aria-pressed', String(compressed));
  drawData();
});
byId('full-fit').addEventListener('change', drawData);
byId('smooth-errors').addEventListener('change', drawErrors);
byId('log-scale').addEventListener('change', drawErrors);
byId('error-zoom').addEventListener('change', drawErrors);
scoreTable.addEventListener('click', event => {
  const row = event.target.closest('tr[data-level]');
  if (row) selectLevel(Number(row.dataset.level));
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
function initialSplitLabel() {
  const saved = splitFieldsApplied;
  return splitLabel({ split: saved.split, fraction: saved.split === 'region' ? undefined : Number(saved.fraction) });
}

function discardSource() {
  sourceEditor.open(acceptedSource || presetSource, Boolean(measurement), { parameterSeed: sourceSeedApplied });
}
const showSourceEdits = panelEdits(sourcePanel, () => byId('source-editor').requestSubmit(), discardSource, sourceEditor.generateSource);
const showMeasurementEdits = panelEdits(byId('measurement-panel'), () => experiment.requestSubmit(), () => {
  restoreFields(measurementFields, measurementFieldsApplied);
  refreshNoise();
  settingsEdited();
});
const showMaskEdits = panelEdits(byId('missing-panel'), finishMask, () => {
  missingPattern.value = missingData.pattern;
  missingPercentage.value = missingData.percentage;
  updateMaskControls();
});
const showSplitEdits = panelEdits(splitPanel, () => splitting.requestSubmit(), () => {
  restoreFields(splitFields, splitFieldsApplied);
  restoreFields(regionSizing.querySelectorAll('input, select'), sizingApplied);
  settingsEdited();
}, () => {
  if (splitting.elements.split.value === 'random' && splitting.elements.splitSeed.value === '') {
    splitSeed = model.freshSeed(usedSeeds);
    usedSeeds.add(splitSeed);
    updatePendingSettings();
  }
  splitting.requestSubmit();
});
const showModelEdits = panelEdits(byId('model-panel'), () => fitting.requestSubmit(), () => {
  restoreFields(modelFields, modelFieldsApplied);
  requestedComplexity = appliedComplexity;
  showFamilyControls(true);
});
byId('exercise-goal').textContent = missingLesson
  ? 'Design a signal, then see how well a fitted model reconstructs the parts you hide.'
  : 'Design a signal, then see how closely a model fitted to noisy readings recovers the original curve.';
sourceEditor.open(presetSource, false);
