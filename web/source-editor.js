'use strict';

function sourceName(source) {
  if (seriesDefinitions[source.type]) return seriesDefinitions[source.type].name + ' · seed ' + source.seed;
  if (source.type === 'step') {
    const jumps = source.jumps || [{ location: 0 }];
    return jumps.length + '-step function';
  }
  if (source.type === 'sine') {
    const count = source.components.length;
    return 'Sine (' + count + (count === 1 ? ' component)' : ' components)');
  }
  const degree = source.coefficients.findLastIndex(value => value !== 0);
  const limit = source.coefficients.length - 1;
  const name = degree < 0 ? 'Zero polynomial' : 'Degree-' + degree + ' polynomial';
  return degree === limit ? name : name + ' (limit ' + limit + ')';
}

function termLabel(power, basis) {
  if (power === 0) return 'Constant';
  if (basis === 'chebyshev') return 'T' + String(power).replace(/\d/g, digit => '₀₁₂₃₄₅₆₇₈₉'[digit]) + '(x)';
  if (power === 1) return 'x';
  return 'x' + String(power).replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);
}

function sourceEquation(source) {
  if (seriesDefinitions[source.type]) return seriesDefinitions[source.type].description;
  if (source.type === 'step') return 'f(x) = ' + source.initial + ' + the sum of all changes at or before x';
  if (source.type === 'sine') return 'f(x) = Σ Aᵢ sin(2πνᵢx + πφᵢ/180)';
  if (source.coefficients.length > 9) return source.basis === 'chebyshev' ? 'f(x) = Σ aᵢTᵢ(x)' : 'f(x) = Σ aᵢxⁱ';
  let sum = '';
  source.coefficients.forEach((value, power) => {
    if (value === 0) return;
    const sign = sum ? (value < 0 ? ' − ' : ' + ') : (value < 0 ? '−' : '');
    const magnitude = Math.abs(value);
    const factor = power > 0 && magnitude === 1 ? '' : String(magnitude);
    sum += sign + factor + (power ? termLabel(power, source.basis) : '');
  });
  return 'f(x) = ' + (sum || '0');
}

function createSourceEditor(model, accept) {
  const get = id => document.getElementById(id);
  const form = get('source-editor');
  const { sourceType, waveCount, sourceDegree, jumpCount, basis, initial, drawSeed, seriesSeed, seriesScale, seriesOffset } = form.elements;
  const counts = { sine: waveCount, polynomial: sourceDegree, step: jumpCount };
  const waves = get('wave-terms');
  const coefficients = get('coefficient-terms');
  const jumps = get('jump-terms');
  const seriesFields = get('series-parameters');
  const canvas = get('source-plot');
  const values = get('source-values');
  const error = get('source-error');
  const usedSeeds = new Set();
  const drawnSeeds = new Map();
  const seriesDrafts = new Map();
  let activeSeries, preview, measuredSource;
  let curve = [];

  function numberInput(label, value, min, max, step = 'any', increment = 0.1) {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = step;
    if (step === 'any') input.dataset.increment = increment;
    input.required = true;
    input.setAttribute('aria-label', label);
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    input.value = value;
    return input;
  }

  // Native number arrows cannot step a field with step="any". Keep arbitrary
  // typed decimals and give the visible arrows and arrow keys the same increment.
  function nudge(input, direction) {
    const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : 0;
    const change = Math.max(Number(input.dataset.increment), Math.abs(value) * Number.EPSILON);
    const next = Number((value + direction * change).toPrecision(15));
    input.value = Math.max(input.min === '' ? -Infinity : Number(input.min),
      Math.min(input.max === '' ? Infinity : Number(input.max), next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function addSteppers(input) {
    input.dataset.increment ||= '0.1';
    const label = input.parentElement.closest('label');
    let container = input.parentElement;
    if (label) {
      container = document.createElement('div');
      label.replaceWith(container);
      container.append(label);
    }
    container.classList.add('stepped-field');
    input.classList.add('stepped-number');
    const name = input.getAttribute('aria-label') || label.textContent.trim();
    const controls = document.createElement('span');
    controls.className = 'number-buttons';
    for (const [direction, verb] of [[1, 'Increase'], [-1, 'Decrease']]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.tabIndex = -1;
      button.className = direction > 0 ? 'number-up' : 'number-down';
      button.setAttribute('aria-label', verb + ' ' + name);
      button.title = verb + ' by ' + input.dataset.increment;
      button.addEventListener('click', () => nudge(input, direction));
      controls.append(button);
    }
    container.append(controls);
  }

  function tableRow(table) {
    const row = table.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = table.rows.length;
    row.append(heading);
    return row;
  }

  function addWave({ frequency, amplitude, phase }) {
    const row = tableRow(waves);
    const prefix = 'Wave ' + waves.rows.length + ' ';
    row.insertCell().append(numberInput(prefix + 'frequency', frequency, 0, 100));
    row.insertCell().append(numberInput(prefix + 'amplitude', amplitude, -1e100, 1e100));
    row.insertCell().append(numberInput(prefix + 'phase', phase, undefined, undefined, 'any', 1));
  }

  function addCoefficient(value) {
    const label = document.createElement('label');
    label.append(document.createElement('span'), numberInput('Coefficient', value, -1e100, 1e100));
    coefficients.append(label);
  }

  function labelCoefficients() {
    Array.from(coefficients.querySelectorAll('label')).forEach((label, power) => {
      label.firstChild.textContent = termLabel(power, basis.value);
      const name = basis.value === 'chebyshev' ? 'Weight of T' + power : 'Coefficient of x to power ' + power;
      label.lastChild.setAttribute('aria-label', name);
      const buttons = label.parentElement.querySelector('.number-buttons');
      if (label.parentElement.classList.contains('stepped-field') && buttons) {
        buttons.firstChild.setAttribute('aria-label', 'Increase ' + name);
        buttons.lastChild.setAttribute('aria-label', 'Decrease ' + name);
      }
    });
  }

  function addJump({ location, delta }) {
    const row = tableRow(jumps);
    const prefix = 'Jump ' + jumps.rows.length + ' ';
    row.insertCell().append(numberInput(prefix + 'location', location, -1, 1, 'any', 0.01));
    row.insertCell().append(numberInput(prefix + 'change', delta, -1e100, 1e100));
  }

  function nextLocation() {
    const positions = [-1, 1, ...Array.from(jumps.rows, row => row.cells[1].firstChild.valueAsNumber)
      .filter(x => x > -1 && x < 1)].sort((a, b) => a - b);
    let widest = 0, midpoint = 0;
    for (let i = 1; i < positions.length; i++) {
      const width = positions[i] - positions[i - 1];
      if (width > widest) { widest = width; midpoint = positions[i - 1] + width / 2; }
    }
    return midpoint;
  }

  function adjustRows(container, count) {
    // Inactive rows retain unfinished edits if the student raises the count again.
    Array.from(container.children).forEach((row, i) => {
      row.hidden = i >= count;
      for (const control of row.querySelectorAll('input, button')) control.disabled = row.hidden;
    });
  }

  function updateRows(type, count) {
    if (type === 'sine') {
      while (waves.rows.length < count) {
        const n = waves.rows.length + 1;
        addWave({ frequency: n, amplitude: 1 / n, phase: 0 });
      }
      adjustRows(waves, count);
    } else if (type === 'polynomial') {
      while (coefficients.children.length <= count) addCoefficient(1 / (coefficients.children.length + 1));
      adjustRows(coefficients, count + 1);
      labelCoefficients();
      get('basis-hint').textContent = basis.value === 'chebyshev'
        ? 'Each term stays between −1 and 1 across the plot. Random draws use this basis so several terms can shape the curve.'
        : 'Each weight multiplies the indicated power of x. Switching basis applies these weights to different terms.';
    } else {
      while (jumps.rows.length < count) addJump({ location: nextLocation(), delta: jumps.rows.length % 2 ? -0.3 : 0.6 });
      adjustRows(jumps, count);
    }
  }

  function loadCurve(source) {
    if (source.type === 'sine') {
      waves.replaceChildren();
      source.components.forEach(addWave);
      waveCount.value = source.components.length;
    } else if (source.type === 'polynomial') {
      coefficients.replaceChildren();
      source.coefficients.forEach(addCoefficient);
      sourceDegree.value = source.coefficients.length - 1;
      basis.value = source.basis || 'powers';
    } else {
      if (!source.jumps) source = model.originalSourcePreset('step');
      jumps.replaceChildren();
      source.jumps.forEach(addJump);
      jumpCount.value = source.jumps.length;
      initial.value = source.initial;
    }
  }

  function seriesValues() {
    const draft = { seed: seriesSeed.value, scale: seriesScale.value, offset: seriesOffset.value };
    for (const input of seriesFields.querySelectorAll('input')) draft[input.name] = input.value;
    return draft;
  }

  function switchSeries(type) {
    if (type === activeSeries) return;
    if (activeSeries) seriesDrafts.set(activeSeries, seriesValues());
    activeSeries = type;
    if (!type) return;
    const settings = seriesDrafts.get(type) || model.sourcePreset(type);
    const parameters = [
      ['intervals', 'Time intervals', 1, 5000, '1'], ['processNoise', 'Process noise width', 0, 1e100, 'any', 0.05],
      ...seriesDefinitions[type].parameters.map(([key, label, , increment]) => [key, label, -1e100, 1e100, 'any', increment ?? 0.05]),
    ];
    seriesFields.replaceChildren();
    for (const [key, title, min, max, step, increment] of parameters) {
      const label = document.createElement('label');
      label.textContent = title;
      const input = numberInput(title, settings[key], min, max, step, increment);
      input.name = key;
      label.append(input);
      seriesFields.append(label);
    }
    seriesSeed.value = settings.seed;
    seriesScale.value = settings.scale;
    seriesOffset.value = settings.offset;
  }

  function readSource(type) {
    if (seriesDefinitions[type]) {
      const source = model.sourcePreset(type);
      for (const [key, value] of Object.entries(seriesValues())) source[key] = Number(value);
      return source;
    }
    if (type === 'step') {
      const changes = Array.from(jumps.rows).slice(0, jumpCount.valueAsNumber).map(row => ({
        location: row.cells[1].firstChild.valueAsNumber, delta: row.cells[2].firstChild.valueAsNumber,
      })).sort((a, b) => a.location - b.location);
      if (changes.some(({ location }, i) => location <= -1 || location >= 1 || location === changes[i - 1]?.location)) {
        throw new Error('Give each jump a different location strictly between −1 and 1.');
      }
      return { type, initial: initial.valueAsNumber, jumps: changes };
    }
    if (type === 'polynomial') {
      const weights = Array.from(coefficients.querySelectorAll('input:enabled'), input => input.valueAsNumber);
      return basis.value === 'chebyshev' ? { type, basis: 'chebyshev', coefficients: weights } : { type, coefficients: weights };
    }
    const components = Array.from(waves.rows).slice(0, waveCount.valueAsNumber).map(row => {
      const [frequency, amplitude, phase] = Array.from(row.querySelectorAll('input'), input => input.valueAsNumber);
      return { frequency, amplitude, phase };
    });
    return { type, components };
  }

  function draw() {
    if (preview && canvas.clientWidth) path(sourcePlot(canvas, curve), curve, '#164e9b');
  }

  function showFields(id, visible) {
    const fields = get(id);
    fields.hidden = fields.disabled = !visible;
  }

  function refresh() {
    const type = sourceType.value;
    const count = counts[type];
    showFields('draw-fields', Boolean(count));
    for (const [family, input] of Object.entries(counts)) {
      showFields(family + '-fields', type === family);
      input.disabled = input.labels[0].hidden = type !== family;
    }
    showFields('series-fields', !count);
    switchSeries(count ? undefined : type);
    if (count?.validity.valid) updateRows(type, count.valueAsNumber);
    form.querySelectorAll('input[step="any"]:not(.stepped-number)').forEach(addSteppers);
    get('randomize-source').disabled = !count?.validity.valid;
    const invalid = form.querySelector('input:enabled:invalid:not([name="drawSeed"])');
    let message = '';
    preview = null;
    if (invalid) {
      const label = invalid.getAttribute('aria-label') || invalid.labels[0].firstChild.textContent;
      message = label + '. ' + invalid.validationMessage;
    } else {
      try {
        const source = readSource(type);
        curve = model.sourcePoints(source);
        preview = source;
      } catch (problem) {
        message = problem.message;
      }
    }
    error.textContent = message;
    error.hidden = !message;
    get('use-source').disabled = canvas.hidden = values.hidden = !preview;
    get('series-axis-note').hidden = !activeSeries || !preview;
    get('preview-name').textContent = preview ? sourceName(preview) : '';
    get('source-summary').textContent = preview ? sourceName(preview) : sourceType.selectedOptions[0].text;
    get('source-equation').textContent = preview ? sourceEquation(preview) : '';
    const record = JSON.stringify(preview);
    get('draw-status').textContent = drawnSeeds.has(record) ? 'Parameters drawn with source seed ' + drawnSeeds.get(record) + '.' : '';
    get('replace-source-note').hidden = !preview || !measuredSource || record === measuredSource;
    if (preview) {
      values.querySelectorAll('dd').forEach((output, i) => {
        output.textContent = format(model.sourceValue(i - 1, preview));
      });
      draw();
    }
  }

  function open(source, hasMeasurements) {
    measuredSource = hasMeasurements ? JSON.stringify(source) : undefined;
    activeSeries = undefined;
    seriesDrafts.clear();
    for (const type of Object.keys(counts)) loadCurve(source.type === type ? source : model.sourcePreset(type));
    if (seriesDefinitions[source.type]) seriesDrafts.set(source.type, source);
    sourceType.value = source.type;
    drawSeed.value = '';
    refresh();
  }

  get('randomize-source').addEventListener('click', () => {
    const type = sourceType.value;
    if (!drawSeed.reportValidity() || !counts[type].reportValidity()) return;
    const seed = drawSeed.value === '' ? model.freshSeed(usedSeeds) : drawSeed.valueAsNumber;
    usedSeeds.add(seed);
    const source = model.randomSource(type, counts[type].valueAsNumber, seed);
    drawnSeeds.set(JSON.stringify(source), seed);
    loadCurve(source);
    refresh();
  });
  get('new-realization').addEventListener('click', () => {
    if (seriesSeed.validity.valid) usedSeeds.add(seriesSeed.valueAsNumber);
    const seed = model.freshSeed(usedSeeds);
    usedSeeds.add(seed);
    seriesSeed.value = seed;
    refresh();
  });
  form.addEventListener('input', refresh);
  form.addEventListener('keydown', event => {
    if (!event.target.classList.contains('stepped-number') || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    nudge(event.target, event.key === 'ArrowUp' ? 1 : -1);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (preview) accept(preview);
  });
  new ResizeObserver(draw).observe(canvas);
  function syncExperiment(source, hasMeasurements) {
    measuredSource = hasMeasurements ? JSON.stringify(source) : undefined;
    refresh();
  }
  return { open, syncExperiment };
}
