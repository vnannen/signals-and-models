'use strict';

(() => {
  const exercise = missingLesson ? 'missing-data' : 'curve-fitting';
  const fileInput = byId('settings-file');
  let fileRequest = 0;

  function status(message, error = false) {
    const field = byId('file-status');
    field.textContent = message;
    field.hidden = !message;
    field.classList.toggle('error', error);
  }

  function settingsFile() {
    const config = modelFieldsApplied;
    const percent = Number(config.outlierPercent);
    const fitSettings = {family: config.family, ignoreOutliers: config.ignoreOutliers,
      outlierPercent: Number.isFinite(percent) && percent >= 0 && percent <= 100 && config.outlierPercent !== '' ? percent : 5};
    if (config.family === 'interpolation') {
      fitSettings.smoothing = config.smoothing;
      if (config.smoothing !== 'none') {
        fitSettings.order = config.order;
        fitSettings.maximumWidth = Number(config.width);
      }
    } else {
      fitSettings.maximum = appliedComplexity;
      if (config.family === 'trigonometric') fitSettings.period = Number(config.period);
    }
    const split = activeSplit?.settings ?? {split: splitFieldsApplied.split,
      fraction: Number(splitFieldsApplied.fraction), band: [Number(splitFieldsApplied.from), Number(splitFieldsApplied.to)]};
    const m = measurement?.settings;
    const savedSplit = split.split === 'region' ? {method: 'region', from: split.band[0], to: split.band[1]}
      : {method: split.split, testPercent: split.fraction};
    if (split.split === 'random') {
      if (split.seed !== undefined && split.seed !== measurement?.seed) savedSplit.seed = split.seed;
      if (splitFieldsApplied.splitSeed !== '') {
        savedSplit.seed = Number(splitFieldsApplied.splitSeed);
        savedSplit.fixedSeed = true;
      }
    }
    const savedMeasurement = m ? {count: m.count, noise: m.noise, scale: m.scale, seed: measurement.seed} : null;
    if (m && measurementFieldsApplied.seed !== '') savedMeasurement.fixedSeed = true;
    return {
      format: 'signals-and-models', version: 2, exercise,
      source: acceptedSource,
      sourceParameterSeed: sourceSeedApplied === '' ? null : Number(sourceSeedApplied),
      measurement: savedMeasurement,
      ...(missingLesson ? {missingData: {pattern: missingData?.pattern ?? defaultMissingPattern, percent: missingData?.percentage ?? 10}} : {}),
      split: savedSplit,
      model: fitSettings,
      view: {selectedLevel: selectedLevel ?? null, compressOutliers: compressed,
        includeFullFit: byId('full-fit').checked, trimPercent: Number(byId('error-zoom').value),
        logMse: byId('log-scale').checked, smoothErrors: byId('smooth-errors').checked, revealTest: revealed, revealSource: sourceRevealed}
    };
  }

  function download(name, data, mime) {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], {type: mime});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status('Exported ' + name + '.');
  }

  byId('export-settings').addEventListener('click', () => {
    if (!acceptedSource) { status('Apply a valid source before exporting.', true); return; }
    const data = settingsFile();
    download(exercise + '-' + (data.measurement?.seed ?? 'source') + '.json', data, 'application/json');
  });

  byId('export-notebook').addEventListener('click', () => {
    try {
      if (!measurement || !activeSplit) throw new Error('Generate measurements and apply a training–test split before exporting a notebook.');
      const data = settingsFile();
      const notebook = curveNotebook.build(data);
      if (!medianOutliers(activeSplit.training, data.model.ignoreOutliers ? data.model.outlierPercent : 0).retained.length) {
        throw new Error('The notebook needs at least one retained training reading. Adjust the mask, split or outlier setting.');
      }
      download(exercise + '-' + data.measurement.seed + '.ipynb', notebook, 'application/x-ipynb+json');
    } catch (error) {
      status(error.message, true);
    }
  });

  function restore(data) {
    // All inputs have been parsed and checked before any current experiment is replaced.
    clearFits();
    splitTrials.clear();
    activeSplit = missingData = measurement = undefined;
    distinctTrainingX = 0;
    [experiment, splitting, fitting, regionSizing].forEach(form => form.reset());
    acceptedSource = data.source;
    sourceCurve = model.sourcePoints(data.source);
    sourceSeedApplied = data.sourceParameterSeed == null ? '' : String(data.sourceParameterSeed);
    sourceChanged = false;
    sourceEditor.open(data.source, false, {parameterSeed: sourceSeedApplied});
    if (data.measurement) {
      restoreFields(measurementFields, {...data.measurement, seed: data.measurement.fixedSeed ? data.measurement.seed : ''});
    }
    refreshNoise();
    missingPattern.value = data.missingData.pattern;
    missingPercentage.value = data.missingData.percent;
    updateMaskControls();
    const split = data.split;
    restoreFields(splitFields, split.method === 'region' ? {split: 'region', from: split.from, to: split.to}
      : {split: split.method, fraction: split.testPercent, splitSeed: split.fixedSeed ? split.seed : ''});
    const config = data.model;
    family = config.family;
    restoreFields(modelFields, {family, ignoreOutliers: config.ignoreOutliers, outlierPercent: config.outlierPercent});
    if (config.period !== undefined) fitting.elements.period.value = config.period;
    if (config.smoothing) fitting.elements.smoothing.value = config.smoothing;
    if (config.order) fitting.elements.order.value = config.order;
    if (config.maximumWidth !== undefined) fitting.elements.width.value = config.maximumWidth;
    requestedComplexity = appliedComplexity = config.maximum ?? defaultComplexity;
    fitting.elements.degree.value = requestedComplexity;
    modelFieldsApplied = fieldValues(modelFields);
    measurementFieldsApplied = fieldValues(measurementFields);
    splitFieldsApplied = fieldValues(splitFields);
    sizingApplied = fieldValues(regionSizing.querySelectorAll('input, select'));
    updatePendingSettings();
    showFamilyControls();
    if (data.measurement) {
      generate(data.measurement.seed, data.source, split.seed ?? data.measurement.seed);
    } else {
      sourcePanel.open = true;
      showWorkspace();
    }
    const v = data.view;
    compressed = v.compressOutliers;
    byId('full-fit').checked = v.includeFullFit;
    byId('error-zoom').value = v.trimPercent;
    byId('log-scale').checked = v.logMse;
    byId('smooth-errors').checked = v.smoothErrors;
    revealed = Boolean(activeSplit && v.revealTest);
    sourceRevealed = Boolean(measurement && v.revealSource);
    renderResults();
    if (v.selectedLevel !== null) fit(v.selectedLevel);
  }

  function checkSavedFit(data) {
    const level = data.view.selectedLevel;
    if (level === null) return;
    const readings = model.measure({...data.measurement, source: data.source}).observations;
    const mask = data.missingData;
    const available = model.applyMissingData(readings, mask.pattern, mask.percent).observations;
    const {method, from, to, testPercent} = data.split;
    const {training} = model.splitObservations(available, {split: method, band: [from, to], fraction: testPercent, seed: data.split.seed ?? data.measurement.seed});
    const config = data.model;
    const retained = medianOutliers(training, config.ignoreOutliers ? config.outlierPercent : 0).retained;
    const count = new Set(retained.map(([x]) => x)).size;
    const needsTwo = config.family === 'spline' || config.family === 'interpolation';
    const max = families[config.family].maxLevel?.(count);
    if (!count || (needsTwo && count < 2) || (max !== undefined && level > max)) {
      throw new Error('The saved model needs more distinct training readings than these settings provide.');
    }
  }

  function openSettings(text) {
    const data = parseExperimentSettings(text, model);
    checkSavedFit(data);
    if (data.exercise === exercise) {
      restore(data);
      status('Imported settings' + (measurement ? ' · measurement seed ' + measurement.seed : '') + '.');
      return;
    }
    // A fragment transfers the recipe between offline HTML files too. It is never sent to a server.
    const page = data.exercise === 'missing-data' ? 'missing-data.html' : 'index.html';
    location.assign(page + '#settings=' + encodeURIComponent(JSON.stringify(data)));
  }

  byId('import-settings').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    const request = ++fileRequest;
    if (!file) return;
    try {
      if (file.size > 128 * 1024) throw new Error('Choose a settings JSON file under 128 KB.');
      const text = await file.text();
      if (request === fileRequest) openSettings(text);
    } catch (error) {
      if (request === fileRequest) status(error.message, true);
    } finally { if (request === fileRequest) fileInput.value = ''; }
  });
  byId('open-example').addEventListener('click', () => {
    restore({
      source: model.originalSourcePreset('sine'),
      measurement: {count: 80, noise: 'gaussian', scale: 0.2, seed: 23},
      split: {method: 'random', testPercent: 30}, missingData: {pattern: 'none', percent: 10},
      model: {family: 'polynomial', maximum: 12, ignoreOutliers: false, outlierPercent: 5},
      view: {selectedLevel: 12, trimPercent: 0, logMse: true, compressOutliers: false, includeFullFit: false,
        revealTest: false, revealSource: false, smoothErrors: false}
    });
    status('Loaded notebook experiment · 80 readings · seed 23.');
  });
  if (location.hash.startsWith('#settings=')) {
    const encoded = location.hash.slice('#settings='.length);
    history.replaceState(null, '', location.pathname + location.search);
    try { openSettings(decodeURIComponent(encoded)); }
    catch (error) {
      generate(undefined, presetSource);
      status(error.message, true);
    }
  } else generate(undefined, presetSource);
})();
