'use strict';

function sourceName(source) {
  if (source.type === 'step') return 'Step at x = 0';
  if (source.type === 'sine') {
    return source.components.length === 1 ? '1 sine wave' : `${source.components.length} sine waves`;
  }
  const degree = source.coefficients.findLastIndex(value => value !== 0);
  return degree < 0 ? 'Zero polynomial' : `Polynomial of degree ${degree}`;
}

function powerLabel(power) {
  if (power === 0) return 'Constant';
  if (power === 1) return 'x';
  return 'x' + String(power).replace(/\d/g, digit => '⁰¹²³⁴⁵⁶⁷⁸⁹'[digit]);
}

function sourceEquation(source) {
  if (source.type === 'step') return 'f(x) = −0.65 for x < 0 and 0.65 for x ≥ 0';
  if (source.type === 'sine') return 'f(x) = Σ Aᵢ sin(2πνᵢx + πφᵢ/180)';
  if (source.coefficients.length > 9) return 'f(x) = Σ aᵢxⁱ';
  let sum = '';
  source.coefficients.forEach((value, power) => {
    if (value === 0) return;
    const sign = sum ? (value < 0 ? ' − ' : ' + ') : (value < 0 ? '−' : '');
    const magnitude = Math.abs(value);
    const factor = power > 0 && magnitude === 1 ? '' : String(magnitude);
    sum += sign + factor + (power ? powerLabel(power) : '');
  });
  return 'f(x) = ' + (sum || '0');
}

function createSourceEditor(model, accept) {
  const form = document.getElementById('source-editor');
  const { sourceType, waveCount, sourceDegree } = form.elements;
  const sineFields = document.getElementById('sine-fields');
  const polynomialFields = document.getElementById('polynomial-fields');
  const waves = document.getElementById('wave-terms');
  const coefficients = document.getElementById('coefficient-terms');
  const canvas = document.getElementById('source-plot');
  const values = document.getElementById('source-values');
  const error = document.getElementById('source-error');
  let preview;
  let measuredSource;
  let curve = [];

  function numberInput(label, value, min, max) {
    const input = document.createElement('input');
    input.type = 'number';
    input.step = 'any';
    input.required = true;
    input.setAttribute('aria-label', label);
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    input.value = value;
    return input;
  }

  function addWave(component) {
    const n = waves.rows.length + 1;
    const row = waves.insertRow();
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.textContent = n;
    row.append(heading);
    const { frequency, amplitude, phase } = component;
    row.insertCell().append(numberInput(`Wave ${n} frequency`, frequency, 0, 100));
    row.insertCell().append(numberInput(`Wave ${n} amplitude`, amplitude, -1e100, 1e100));
    row.insertCell().append(numberInput(`Wave ${n} phase`, phase));
  }

  function addCoefficient(value) {
    const power = coefficients.children.length;
    const label = document.createElement('label');
    label.textContent = powerLabel(power);
    label.append(numberInput(`Coefficient of x to power ${power}`, value, -1e100, 1e100));
    coefficients.append(label);
  }

  function adjustRows(container, count) {
    // Keep rows while they are inactive so that shrinking and expanding a
    // source restores the student's entries, including an unfinished edit.
    Array.from(container.children).forEach((row, i) => {
      row.hidden = i >= count;
      for (const input of row.querySelectorAll('input')) input.disabled = row.hidden;
    });
  }

  function readSource() {
    if (sourceType.value === 'step') return { type: 'step' };
    if (sourceType.value === 'polynomial') {
      return { type: 'polynomial', coefficients: Array.from(coefficients.querySelectorAll('input:enabled'), input => input.valueAsNumber) };
    }
    const components = Array.from(waves.rows).slice(0, waveCount.valueAsNumber).map(row => {
      const [frequency, amplitude, phase] = Array.from(row.querySelectorAll('input'), input => input.valueAsNumber);
      return { frequency, amplitude, phase };
    });
    return { type: 'sine', components };
  }

  function draw() {
    if (!preview || !canvas.clientWidth) return;
    path(sourcePlot(canvas, curve), curve, '#164e9b');
  }

  function refresh() {
    sineFields.hidden = sineFields.disabled = sourceType.value !== 'sine';
    polynomialFields.hidden = polynomialFields.disabled = sourceType.value !== 'polynomial';
    if (!sineFields.disabled && waveCount.validity.valid) {
      while (waves.rows.length < waveCount.valueAsNumber) {
        const n = waves.rows.length + 1;
        addWave({ frequency: n, amplitude: 1 / n, phase: 0 });
      }
      adjustRows(waves, waveCount.valueAsNumber);
    }
    if (!polynomialFields.disabled && sourceDegree.validity.valid) {
      while (coefficients.children.length <= sourceDegree.valueAsNumber) {
        addCoefficient(1 / (coefficients.children.length + 1));
      }
      adjustRows(coefficients, sourceDegree.valueAsNumber + 1);
    }

    const invalid = form.querySelector('input:invalid');
    const use = document.getElementById('use-source');
    use.disabled = Boolean(invalid);
    error.hidden = !invalid;
    canvas.hidden = values.hidden = Boolean(invalid);
    if (invalid) {
      preview = null;
      const label = invalid.getAttribute('aria-label') || invalid.labels[0].firstChild.textContent;
      error.textContent = `${label}. ${invalid.validationMessage}`;
    } else {
      preview = readSource();
      curve = model.sourcePoints(preview);
      values.querySelectorAll('dd').forEach((output, i) => {
        output.textContent = format(model.sourceValue(i - 1, preview));
      });
      draw();
    }
    document.getElementById('preview-name').textContent = preview ? sourceName(preview) : '';
    document.getElementById('source-equation').textContent = preview ? sourceEquation(preview) : '';
    document.getElementById('replace-source-note').hidden = !preview || !measuredSource
      || JSON.stringify(preview) === measuredSource;
  }

  function open(source, hasMeasurements) {
    measuredSource = hasMeasurements ? JSON.stringify(source) : undefined;
    const sine = source.type === 'sine' ? source : model.sourcePreset('sine');
    const polynomial = source.type === 'polynomial' ? source : model.sourcePreset('polynomial');
    waves.replaceChildren();
    coefficients.replaceChildren();
    sine.components.forEach(addWave);
    polynomial.coefficients.forEach(addCoefficient);
    sourceType.value = source.type;
    waveCount.value = sine.components.length;
    sourceDegree.value = polynomial.coefficients.length - 1;
    refresh();
  }

  form.addEventListener('input', refresh);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (preview) accept(preview);
  });
  new ResizeObserver(draw).observe(canvas);
  return { open };
}
