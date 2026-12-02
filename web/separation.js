'use strict';

(() => {
  const model = createModel();
  const api = separationModel;
  const get = id => document.getElementById(id);
  const form = get('sensor-settings');
  const colors = ['#08766b', '#a54825', '#6a4fa5', '#426b26'];
  const sources = ['sine', 'step', 'polynomial', 'pendulum'].map(type => model.sourcePreset(type));
  const usedSeeds = new Set([23]);
  const settings = { ...readForm(), seed: 23 };
  const sourceSeeds = Array(sources.length).fill('');
  let systemSize = { n: 2, sensorCount: 4 };
  let record, components, correlations, signs, sourceOrder;
  const editPanel = get('edit-panel'), strip = get('other-signals');
  const drafts = new Map();
  const shownMixtures = new Set();
  let selected = { kind: 'sensor', index: 0 };
  let editorIndex = null, revealed = false, drawFrame = 0;

  function element(tag, label, css) {
    const node = document.createElement(tag);
    if (label !== undefined) node.textContent = label;
    if (css) node.className = css;
    return node;
  }

  function button(label, action, css) {
    const node = element('button', label, css);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function options(id, max, initial) {
    const select = get(id);
    select.replaceChildren();
    for (let i = 1; i <= max; i++) select.add(new Option(String(i), String(i)));
    select.value = String(Math.min(initial, max));
  }
  function setSensorOptions(selected) {
    const limit = api.maxSensors(Number(get('source-count').value));
    options('sensor-count', limit, selected);
    get('sensor-limit').textContent = 'Up to ' + limit + ' sensors (three per source).';
  }
  options('source-count', 4, 2);
  setSensorOptions(4);

  function readForm() {
    return { weighting: form.elements.weighting.value, count: form.elements.count.valueAsNumber,
      noise: form.elements.noise.value, scale: form.elements.scale.valueAsNumber, fixedSeed: form.elements.seed.value };
  }

  function status() {
    const draft = readForm();
    const pending = !form.matches(':valid') || Object.keys(draft).some(k => k === 'scale' && draft.noise === 'none' ? false : draft[k] !== settings[k]);
    const weightLabel = { inverse: '1/d', 'inverse-square': '1/d²', linear: 'Linear falloff' }[settings.weighting];
    get('measurement-summary').textContent = noiseLabel(settings.noise, settings.scale) + ' · ' + record.time.length
      + ' readings · ' + weightLabel;
    showSensorEdits(pending, form.matches(':valid'), pending ? '' : generateLabel('data', form.elements.seed));
    const sampleRate = (record.time.length - 1) / model.recordingSeconds;
    get('measurement-status').textContent = 'Seed ' + record.seed + ' · ' + record.time.length
      + ' observations per sensor · ' + format(sampleRate) + ' samples/s.'
      + (pending ? ' Choose Apply changes to use these settings.' : '');
    const activeSources = sources.slice(0, record.truth.length);
    get('event-sampling').hidden = !activeSources.some(source => source.type === 'pulse' || source.type === 'burst');
  }

  function showError(message) {
    get('sensor-error').textContent = message;
    get('sensor-error').hidden = !message;
  }

  function recording(next = settings, candidateSources = sources, size = systemSize) {
    const { n, sensorCount } = size;
    const previousPca = Boolean(components);
    record = api.measure(model, candidateSources.slice(0, n), { ...next, sensorCount });
    shownMixtures.clear();
    systemSize = size;
    refreshSystemDraft();
    if (candidateSources !== sources) candidateSources.forEach((source, i) => { sources[i] = source; });
    Object.assign(settings, next);
    selected.index = Math.min(selected.index, (selected.kind === 'source' ? n : sensorCount) - 1);
    get('system-summary').textContent = n + (n === 1 ? ' source' : ' sources')
      + ' · ' + sensorCount + (sensorCount === 1 ? ' sensor' : ' sensors');
    components = null;
    correlations = null;
    revealed = false;
    sourceOrder = Array.from({ length: n }, (_, i) => i);
    usedSeeds.add(record.seed);
    showError('');
    buildSignals();
    showSelection();
    clearResults(previousPca);
    status();
  }

  // Each side of the diagram spans three ring radii.
  const ringFraction = coordinate => 0.5 + coordinate / 3;
  function position(node, point) {
    node.style.left = (100 * ringFraction(point.x)) + '%';
    node.style.top = (100 * ringFraction(-point.y)) + '%';
  }

  function addThumbnail(kind, index, label, name, color) {
    const card = button(undefined, () => {
      selectSignal(kind, index);
      // The selected thumbnail leaves this list. Give keyboard users a stable focus target.
      const preview = get('signal-preview');
      preview.focus({ preventScroll: true });
      const top = preview.getBoundingClientRect().top;
      if (top < 0 || top >= innerHeight) preview.scrollIntoView({ block: 'start' });
    }, 'signal-card');
    card.title = label;
    card.dataset.kind = kind;
    card.dataset.index = String(index);
    card.style.setProperty('--signal-color', color);
    card.setAttribute('aria-label', 'Preview ' + kind + ' ' + (index + 1) + (kind === 'source' ? ', ' + name : ''));
    card.setAttribute('aria-controls', 'signal-preview');
    const chart = element('canvas');
    chart.setAttribute('aria-hidden', 'true');
    card.append(element('span', label, 'card-name'), chart);
    strip.append(card);
  }

  function buildSignals() {
    const nodes = get('ring-nodes'), legend = get('source-list');
    nodes.replaceChildren();
    legend.replaceChildren();
    strip.replaceChildren();
    record.sourcePositions.forEach((point, i) => {
      const label = 'S' + (i + 1), name = sourceName(sources[i]);
      const edit = () => selectSignal('source', i, true);
      const node = button(label, edit, 'ring-node source-node');
      node.dataset.source = String(i);
      node.setAttribute('aria-label', 'Edit source ' + (i + 1) + ', ' + name);
      node.setAttribute('aria-controls', 'signal-preview edit-panel');
      node.title = label + ' · ' + name;
      node.style.setProperty('--source-color', colors[i]);
      position(node, point);
      nodes.append(node);
      const key = button(label + ' · ' + name, edit);
      key.dataset.source = String(i);
      key.setAttribute('aria-controls', 'signal-preview edit-panel');
      key.style.setProperty('--source-color', colors[i]);
      legend.append(key);
      addThumbnail('source', i, label + ' · ' + name, name, colors[i]);
    });
    record.sensorPositions.forEach((point, i) => {
      const label = 'E' + (i + 1);
      const node = button(label, () => selectSignal('sensor', i), 'ring-node sensor-node');
      node.dataset.sensor = String(i);
      node.setAttribute('aria-label', 'Inspect sensor ' + (i + 1));
      node.setAttribute('aria-controls', 'signal-preview');
      node.title = 'Sensor ' + (i + 1);
      position(node, point);
      nodes.append(node);
      addThumbnail('sensor', i, 'Sensor ' + label, '', '#9b4c29');
    });
  }

  function selectSignal(kind, index, edit = false) {
    selected = { kind, index };
    if (kind === 'sensor') editPanel.open = false;
    else if (edit) editPanel.open = true;
    showSelection();
  }

  function showSelection() {
    const isSource = selected.kind === 'source';
    const index = selected.index;
    get('sensor-preview-panel').hidden = isSource;
    get('source-preview-panel').hidden = !isSource;
    loadEditor(isSource ? index : Math.min(editorIndex ?? 0, record.truth.length - 1));
    get('signal-preview').setAttribute('aria-labelledby', isSource ? 'preview-title' : 'sensor-title');
    if (!isSource) showSensor(index);
    for (const node of get('system-panel').querySelectorAll('button[data-source], button[data-sensor]')) {
      node.setAttribute('aria-pressed', node.dataset[selected.kind] === String(index) ? 'true' : 'false');
    }
    for (const card of strip.children) {
      card.hidden = card.dataset.kind === selected.kind && Number(card.dataset.index) === index;
    }
    scheduleDraw();
  }

  function drawRing() {
    const canvas = get('ring-lines'), size = canvas.clientWidth;
    if (!size) return;
    const dpr = devicePixelRatio || 1;
    canvas.width = canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const x = p => size * ringFraction(p.x);
    const y = p => size * ringFraction(-p.y);
    const index = selected.index;
    const links = selected.kind === 'sensor'
      ? record.sourcePositions.map((_, s) => [s, index])
      : record.sensorPositions.map((_, e) => [index, e]);
    const maximum = Math.max(...links.map(([s, e]) => record.weights[e][s]));
    for (const [s, e] of links) {
      const source = record.sourcePositions[s], sensor = record.sensorPositions[e];
      ctx.beginPath();
      ctx.moveTo(x(source), y(source));
      ctx.lineTo(x(sensor), y(sensor));
      ctx.strokeStyle = colors[s];
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 0.7 + 3.1 * record.weights[e][s] / maximum;
      ctx.stroke();
    }
  }

  const editor = createSourceEditor(model, source => {
    const next = sources.slice();
    next[editorIndex] = source;
    try {
      if (JSON.stringify(source) !== JSON.stringify(sources[editorIndex])) recording(settings, next);
      sourceSeeds[editorIndex] = get('source-editor').elements.drawSeed.value;
      editor.syncExperiment(sources[editorIndex], true);
      editPanel.open = false;
      editPanel.querySelector('summary').focus({ preventScroll: true });
    } catch (error) {
      get('source-error').textContent = error.message;
      get('source-error').hidden = false;
    }
  }, (source, changed) => {
    changed ||= get('source-editor').elements.drawSeed.value !== sourceSeeds[editorIndex];
    const valid = Boolean(source) && get('source-editor').elements.drawSeed.validity.valid;
    showEditorEdits(changed, valid, changed ? '' : generateLabel('source', get('source-editor').elements.drawSeed));
    get('source-summary').textContent = sourceName(sources[editorIndex]);
    const state = changed ? (source ? 'Unapplied edit' : 'Incomplete edit') : '';
    get('preview-edit-state').textContent = state;
  });
  get('replace-source-note').textContent = 'Using this edit updates the measurements and clears the previous component scores.';
  editPanel.addEventListener('toggle', () => {
    if (editPanel.open && selected.kind !== 'source') selectSignal('source', editorIndex);
  });

  function loadEditor(index) {
    if (editorIndex === index) return;
    if (editorIndex !== null) drafts.set(editorIndex, editor.snapshot());
    editorIndex = index;
    const saved = drafts.get(index);
    const accepted = sources[index];
    get('edit-title').textContent = 'Edit source S' + (index + 1);
    get('preview-title').textContent = 'Source S' + (index + 1);
    editPanel.style.setProperty('--source-color', colors[index]);
    get('source-preview-panel').style.setProperty('--source-color', colors[index]);
    editor.open(saved?.source ?? accepted, true, { parameterSeed: sourceSeeds[index], ...saved, accepted });
  }

  function showMixtureState(index) {
    const visible = shownMixtures.has(index);
    get('show-clean-mixture').checked = visible;
    get('clean-mixture-key').hidden = !visible;
    get('sensor-plot').setAttribute('aria-label', 'Sensor ' + (index + 1) + ' measured points' + (visible ? ' and clean mixture' : ''));
  }

  get('show-clean-mixture').addEventListener('change', event => {
    if (event.target.checked) shownMixtures.add(selected.index);
    else shownMixtures.delete(selected.index);
    showMixtureState(selected.index);
    scheduleDraw();
  });

  function showSensor(index) {
    showMixtureState(index);
    get('sensor-title').textContent = 'Sensor ' + (index + 1) + ' · E' + (index + 1);
    get('sensor-count-note').textContent = record.time.length + ' readings';
    const list = get('mixture-weights');
    list.replaceChildren();
    record.weights[index].forEach((w, j) => {
      const chip = element('span', 'S' + (j + 1) + ' × ' + format(w), 'source-chip');
      chip.style.setProperty('--source-color', colors[j]);
      list.append(chip);
    });
  }

  function trace(canvas, values, color, label, readings, sign = 1) {
    if (!canvas.clientWidth) return;
    const points = values.map((value, i) => [record.time[i], sign * value]);
    const measured = readings ? readings.map((value, i) => [record.time[i], value]) : [];
    const graph = sourcePlot(canvas, points, measured, [0, model.recordingSeconds], 'Time (s)', label);
    if (points.length) path(graph, points, color);
    if (readings) {
      const { context, x, y } = graph;
      context.fillStyle = '#ad512ba8';
      for (const [t, value] of measured) {
        context.beginPath();
        context.arc(x(t), y(value), 1.65, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawThumbnails() {
    for (const card of strip.children) {
      if (card.hidden) continue;
      const canvas = card.querySelector('canvas'), w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) continue;
      const i = Number(card.dataset.index);
      const source = card.dataset.kind === 'source';
      const signal = source ? record.truth[i] : record.measured[i];
      const low = Math.min(...signal), high = Math.max(...signal);
      const ratio = devicePixelRatio || 1;
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      const ctx = canvas.getContext('2d');
      ctx.scale(ratio, ratio);
      ctx.fillStyle = ctx.strokeStyle = card.style.getPropertyValue('--signal-color');
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      signal.forEach((value, j) => {
        const x = 2 + (w - 4) * j / (signal.length - 1);
        const y = low === high ? h / 2 : 3 + (h - 6) * (high - value) / (high - low);
        if (!source) ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
        else if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      if (source) ctx.stroke();
    }
  }

  function updateScrollControls() {
    const end = strip.scrollWidth - strip.clientWidth;
    get('signal-scroll').hidden = end <= 1;
    get('previous-signals').disabled = strip.scrollLeft <= 1;
    get('next-signals').disabled = strip.scrollLeft >= end - 1;
  }
  for (const [id, direction] of [['previous-signals', -1], ['next-signals', 1]]) {
    get(id).addEventListener('click', () => strip.scrollBy({ left: direction * strip.clientWidth * 0.85 }));
  }
  strip.addEventListener('scroll', updateScrollControls, { passive: true });

  function scheduleDraw() {
    if (drawFrame) return;
    drawFrame = requestAnimationFrame(() => {
      drawFrame = 0;
      if (!record) return;
      drawRing();
      drawThumbnails();
      updateScrollControls();
      if (selected.kind === 'sensor') {
        const clean = shownMixtures.has(selected.index) ? record.clean[selected.index] : [];
        trace(get('sensor-plot'), clean, '#146c7b', 'Signal', record.measured[selected.index]);
      }
      document.querySelectorAll('canvas[data-component]').forEach(canvas => {
        const i = Number(canvas.dataset.component);
        trace(canvas, components[i].scores, '#344f8a', 'Score', null, signs[i]);
      });
      document.querySelectorAll('canvas[data-truth]').forEach(canvas => {
        const i = Number(canvas.dataset.truth);
        trace(canvas, record.truth[i], colors[i], 'Signal');
      });
    });
  }

  function clearResults(previous) {
    get('reveal-sources').hidden = get('pca-traces').hidden = get('loading-section').hidden = get('correlation-section').hidden = true;
    get('component-plots').replaceChildren();
    get('truth-plots').replaceChildren();
    get('pca-status').textContent = previous ? 'The recording changed. Compute principal components for these measurements.'
      : 'Compute PCA on the measured sensor signals, then predict which source each component resembles.';
  }

  function table(node, headings, rows, render = (cell, value) => { cell.textContent = value; }) {
    node.replaceChildren();
    const header = node.createTHead().insertRow();
    headings.forEach(h => {
      const cell = element('th', h);
      cell.scope = 'col';
      header.append(cell);
    });
    const body = node.createTBody();
    rows.forEach(values => {
      const row = body.insertRow(), label = element('th', values[0]);
      label.scope = 'row';
      row.append(label);
      values.slice(1).forEach(value => render(row.insertCell(), value));
    });
  }

  function signed(value) {
    if (value === null) return '—';
    const rounded = Number(value.toFixed(3));
    return (rounded > 0 ? '+' : '') + rounded.toFixed(3);
  }

  function correlationCell(cell, value) {
    cell.textContent = signed(value);
    if (value === null) return;
    const endpoint = value < 0 ? 'var(--negative-r)' : 'var(--positive-r)';
    cell.style.backgroundColor = 'color-mix(in srgb, ' + endpoint + ' ' + (Math.abs(value) * 100) + '%, white)';
  }

  function plotCanvas(label) {
    const canvas = element('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label);
    return canvas;
  }

  function showResults(focusId) {
    const positive = components.filter(pc => pc.share > 0).length;
    if (!positive) {
      clearResults(false);
      get('pca-status').textContent = 'All sensors are constant. There is no variance to divide among principal components.';
      return;
    }
    get('pca-status').textContent = positive + ' of ' + components.length
      + (components.length === 1 ? ' component' : ' components') + (positive === 1 ? ' carries' : ' carry')
      + ' measurable variance. Each trace uses its own vertical scale.';
    const reveal = get('reveal-sources');
    reveal.hidden = get('pca-traces').hidden = get('loading-section').hidden = false;
    reveal.textContent = revealed ? 'Hide sources' : 'Reveal sources';
    reveal.setAttribute('aria-pressed', String(revealed));
    get('pca-traces').classList.toggle('revealed', revealed);
    get('truth-column').hidden = get('correlation-section').hidden = !revealed;
    const scores = get('component-plots'), originals = get('truth-plots');
    scores.replaceChildren();
    originals.replaceChildren();
    components.forEach((pc, i) => {
      const name = 'PC' + (i + 1);
      const card = element('div', undefined, 'trace-card');
      const head = element('div', undefined, 'panel-title');
      head.append(element('h4', name + ' · ' + format(100 * pc.share) + '%'));
      card.append(head);
      if (pc.share > 0) {
        const flip = button('Flip sign', () => { signs[i] *= -1; showResults('flip-' + i); });
        flip.id = 'flip-' + i;
        flip.setAttribute('aria-label', 'Flip ' + name + ' sign');
        flip.setAttribute('aria-pressed', String(signs[i] < 0));
        head.append(flip);
        const canvas = plotCanvas(name + ' score over time');
        canvas.dataset.component = String(i);
        card.append(canvas);
      } else {
        card.append(element('p', 'Zero variance at numerical precision.', 'field-hint'));
      }
      scores.append(card);
    });
    const sensorNames = record.measured.map((_, i) => 'E' + (i + 1));
    table(get('loadings'), ['Component', 'Eigenvalue', ...sensorNames], components.map((pc, i) =>
      ['PC' + (i + 1), format(pc.eigenvalue), ...pc.weights.map(w => signed(signs[i] * w))]));
    if (revealed) {
      if (!correlations) correlations = components.map(pc => record.truth.map(source => api.correlation(pc.scores, source)));
      sourceOrder.forEach((index, row) => {
        const card = element('div', undefined, 'trace-card source-trace');
        card.style.setProperty('--source-color', colors[index]);
        const head = element('div', undefined, 'panel-title');
        head.append(element('h4', 'S' + (index + 1) + ' · ' + sourceName(sources[index])));
        if (sourceOrder.length > 1) {
          const order = element('select');
          order.setAttribute('aria-label', 'Source to show in comparison row ' + (row + 1));
          order.id = 'order-' + row;
          record.truth.forEach((_, j) => order.add(new Option('S' + (j + 1), String(j))));
          order.value = String(index);
          order.addEventListener('change', () => {
            const other = sourceOrder.indexOf(Number(order.value));
            [sourceOrder[row], sourceOrder[other]] = [sourceOrder[other], sourceOrder[row]];
            showResults(order.id);
          });
          head.append(order);
        }
        const canvas = plotCanvas('Original source ' + (index + 1) + ' over time');
        canvas.dataset.truth = String(index);
        card.append(head, canvas);
        originals.append(card);
      });
      table(get('correlations'), ['Component', ...sourceOrder.map(j => 'S' + (j + 1))], components.map((_, i) =>
        ['PC' + (i + 1), ...sourceOrder.map(j => correlations[i][j] === null ? null : signs[i] * correlations[i][j])]), correlationCell);
    }
    scheduleDraw();
    if (focusId) get(focusId)?.focus({ preventScroll: true });
  }

  function generate(seed) {
    if (!form.reportValidity()) return;
    const next = readForm();
    if (next.noise === 'none') next.scale = settings.scale;
    try {
      recording({ ...next, seed });
    } catch (error) {
      showError(error.message);
    }
  }

  function refreshSystemDraft() {
    showSystemEdits(Number(get('source-count').value) !== systemSize.n || Number(get('sensor-count').value) !== systemSize.sensorCount);
  }
  const showSystemEdits = panelEdits(get('system-panel'), () => {
    try {
      recording(settings, sources, { n: Number(get('source-count').value), sensorCount: Number(get('sensor-count').value) });
    } catch (error) { showError(error.message); }
  }, () => {
    get('source-count').value = systemSize.n;
    setSensorOptions(systemSize.sensorCount);
    refreshSystemDraft();
  });
  const showEditorEdits = panelEdits(editPanel, () => get('source-editor').requestSubmit(), discardEditor, editor.generateSource);
  function discardEditor() {
    editor.open(sources[editorIndex], true, { parameterSeed: sourceSeeds[editorIndex] });
  }
  for (const id of ['source-count', 'sensor-count']) get(id).addEventListener('change', () => {
    if (id === 'source-count') setSensorOptions(Number(get('sensor-count').value));
    refreshSystemDraft();
  });
  function sensorInputs() {
    const noise = form.elements.noise.value;
    get('noise-unit').textContent = ({ gaussian: 'Std. dev.', uniform: 'Half-width', exponential: 'Scale', cauchy: 'Scale', none: 'Scale' })[noise];
    form.elements.scale.disabled = noise === 'none';
    status();
  }
  const showSensorEdits = panelEdits(get('measurement-panel'), () => form.requestSubmit(), () => {
    for (const key of ['weighting', 'count', 'noise', 'scale']) form.elements[key].value = settings[key];
    form.elements.seed.value = settings.fixedSeed;
    showError('');
    sensorInputs();
  });
  form.addEventListener('input', sensorInputs);
  form.addEventListener('submit', event => {
    event.preventDefault();
    generate(form.elements.seed.value === '' ? model.freshSeed(usedSeeds) : form.elements.seed.valueAsNumber);
  });
  get('compute-pca').addEventListener('click', () => {
    try {
      components = api.pca(record.measured);
      signs = components.map(() => 1);
      correlations = null;
      revealed = false;
      showResults();
    } catch (error) { get('pca-status').textContent = error.message; }
  });
  get('reveal-sources').addEventListener('click', () => { revealed = !revealed; showResults(); });
  const observer = new ResizeObserver(scheduleDraw);
  for (const id of ['sensor-ring', 'sensor-plot', 'other-signals', 'pca-traces']) observer.observe(get(id));
  recording();
})();
