'use strict';

(() => {
  const dialog = document.getElementById('bias-variance');
  const get = name => document.getElementById('bv-' + name);
  const panels = ['a', 'b'];
  const countOptions = [1, 10, 50];
  const lesson = createBiasVariance(model);
  const results = {};
  const frames = {};
  const number = value => value.toFixed(3).replace('-', '−');
  let count = 1, cursor = null, showMean = false, showSource = false;

  // Clip only the SVG strokes. Find the exact crossing on each plotted line segment.
  function crossings(curve, x, y) {
    let marks = '';
    for (let i = 1; i < curve.length; i++) {
      const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
      for (const bound of [-2.5, 2.5]) {
        if ((y0 > bound) === (y1 > bound)) continue;
        const at = x0 + (x1 - x0) * (bound - y0) / (y1 - y0);
        marks += `<circle class="bv-crossing" cx="${x(at)}" cy="${y(bound)}" r="2.55"/>`;
      }
    }
    return marks;
  }

  function draw(panel) {
    const svg = get('chart-' + panel);
    const {degree, curves, mean, clippedCount} = results[panel];
    const lower = panel === 'b';
    const width = svg.clientWidth;
    const left = width < 410 ? 34 : 44;
    const top = 9, bottom = svg.clientHeight - (lower ? 39 : 7);
    const right = width - 11;
    const x = value => left + (value + 1) * (right - left) / 2;
    const y = value => top + (2.5 - value) * (bottom - top) / 5;
    frames[panel] = {left, right, top, bottom, x, y};
    const box = `x="${left}" y="${top}" width="${right-left}" height="${bottom-top}"`;
    const trace = points => 'M' + points.map(([a,b]) => x(a).toFixed(2) + ',' + y(b).toFixed(2)).join('L');
    const label = (cx, cy, value, anchor = 'middle') =>
      `<text x="${cx}" y="${cy}" text-anchor="${anchor}">${String(value).replace('-', '−')}</text>`;
    let axes = label(9, y(0) + 4, 'y');
    for (const tick of [-2, -1, 0, 1, 2]) {
      axes += `<line class="bv-grid" x1="${left}" x2="${right}" y1="${y(tick)}" y2="${y(tick)}"/>`;
      axes += label(left - 6, y(tick) + 4, tick, 'end');
    }
    if (lower) {
      for (const tick of [-1, -0.5, 0, 0.5, 1]) axes += label(x(tick), bottom + 17, tick);
      axes += label(x(0), bottom + 34, 'x');
    }
    get('title-' + panel).textContent = 'Degree ' + degree;
    get('clipped-' + panel).textContent = count === 1
      ? (clippedCount ? '1 fit leaves the plot' : 'Fit stays in the plot')
      : `${clippedCount} of ${count} outside the frame`;
    const clip = 'bv-clip-' + panel;
    const sourcePath = showSource ? trace(lesson.source) : '';
    svg.classList.toggle('bv-single', count === 1);
    svg.classList.toggle('bv-few', count === 10);
    svg.innerHTML = `
      <defs><clipPath id="${clip}"><rect ${box}/></clipPath></defs>
      ${axes}<rect class="bv-frame" ${box}/>
      <g clip-path="url(#${clip})">
        ${curves.map(curve => `<path class="bv-fit" d="${trace(curve)}"/>`).join('')}
        ${showMean ? `<path class="bv-mean" d="${trace(mean)}"/>` : ''}
        ${showSource ? `<path class="bv-outline" d="${sourcePath}"/><path class="bv-source" d="${sourcePath}"/>` : ''}
        <g class="bv-cursor"></g>
      </g>
      ${curves.map(curve => crossings(curve, x, y)).join('')}`;
  }

  function inspect(index) {
    cursor = index;
    const active = cursor !== null;
    const showBias = count > 1 && showMean && showSource;
    get('readout').hidden = get('clear').hidden = !active;
    get('hint').hidden = active;
    get('trough').setAttribute('aria-pressed', String(index === 150));
    get('edge').setAttribute('aria-pressed', String(index === 390));
    if (active) {
      const [at, source] = lesson.source[index];
      get('x').textContent = String(Number(at.toFixed(3))).replace('-', '−');
      get('position').value = at.toFixed(3);
      get('source-row').hidden = !showSource;
      get('source-value').textContent = showSource ? number(source) : '';
      get('estimate-label').textContent = count === 1 ? 'Prediction' : 'Mean fit';
      get('bias-label').hidden = !showBias;
      get('spread-note').textContent = count === 1
        ? 'Show 10 or 50 fits to compare their spread.'
        : showBias ? 'Mean fit − source estimates bias. SD measures spread across samples.'
        : 'SD measures how much the predictions vary across samples at this x.';
    }
    for (const panel of panels) {
      const group = get('chart-' + panel).querySelector('.bv-cursor');
      if (!active) { group.replaceChildren(); continue; }
      const {x, y, top, bottom} = frames[panel];
      const {degree, curves, mean, spread} = results[panel];
      const cx = x(lesson.source[index][0]);
      const dot = (value, color, radius) =>
        `<circle cx="${cx}" cy="${y(value)}" fill="${color}" r="${radius}" stroke="white" stroke-width=".7"/>`;
      group.innerHTML = `<line class="bv-marker" x1="${cx}" x2="${cx}" y1="${top}" y2="${bottom}"/>`
        + curves.map(curve => dot(curve[index][1], '#1162b5', 2.5)).join('')
        + (showMean ? dot(mean[index][1], '#6142b4', 4.5) : '')
        + (showSource ? dot(lesson.source[index][1], '#65748f', 4) : '');
      get('row-' + panel).textContent = degree;
      get('mean-' + panel).textContent = showMean || count === 1 ? number(mean[index][1]) : 'Hidden';
      get('mean-' + panel).classList.toggle('bv-mean-value', showMean);
      get('bias-' + panel).hidden = !showBias;
      get('bias-' + panel).textContent = showBias ? number(mean[index][1] - lesson.source[index][1]) : '';
      get('sd-' + panel).textContent = count === 1 ? '—' : number(spread[index][1]);
    }
  }

  function redraw() {
    if (!dialog.open) return;
    panels.forEach(draw);
    inspect(cursor);
  }

  function update() {
    get('question').textContent = count === 1
      ? 'Which curve would change more if we measured the same signal again?'
      : 'Which mean fit is closer to the source at the trough? Which predictions vary more near the right edge?';
    get('mean-note').textContent = count === 1
      ? 'With one fit, the mean is the fit itself.' : 'The mean includes every prediction.';
    for (const n of countOptions) get('count-' + n).setAttribute('aria-pressed', String(n === count));
    get('fit-key').textContent = count === 1 ? '1 fit' : count + ' fits';
    get('mean-key').hidden = !showMean;
    get('source-key').hidden = !showSource;
    get('mean').setAttribute('aria-pressed', String(showMean));
    get('source').setAttribute('aria-pressed', String(showSource));
    get('mean').textContent = showMean ? 'Hide mean fit' : 'Show mean fit';
    get('source').textContent = showSource ? 'Hide source' : 'Reveal source';
    for (const panel of panels) {
      const degree = Number(get('degree-' + panel).value);
      if (results[panel]?.degree !== degree || results[panel].curves.length !== count) {
        results[panel] = lesson.compare(degree, count);
      }
    }
    redraw();
  }

  for (const panel of panels) {
    const select = get('degree-' + panel);
    for (let degree = 0; degree <= 20; degree++) select.add(new Option(degree, degree));
    select.value = panel === 'a' ? 3 : 12;
    select.addEventListener('change', update);
    const svg = get('chart-' + panel);
    function pick(event) {
      const {left, right} = frames[panel];
      const px = event.clientX - svg.getBoundingClientRect().left;
      inspect(Math.max(0, Math.min(400, Math.round(400 * (px - left) / (right - left)))));
    }
    svg.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      svg.setPointerCapture(event.pointerId);
      pick(event);
    });
    svg.addEventListener('pointermove', event => {
      if (svg.hasPointerCapture(event.pointerId)) pick(event);
    });
  }
  for (const n of countOptions) {
    get('count-' + n).addEventListener('click', () => { count = n; update(); });
  }
  get('mean').addEventListener('click', () => { showMean = !showMean; update(); });
  get('source').addEventListener('click', () => { showSource = !showSource; update(); });
  get('trough').addEventListener('click', () => inspect(cursor === 150 ? null : 150));
  get('edge').addEventListener('click', () => inspect(cursor === 390 ? null : 390));
  get('clear').addEventListener('click', () => inspect(null));
  get('position').addEventListener('input', event => inspect(Math.round((event.target.valueAsNumber + 1) * 200)));
  new ResizeObserver(redraw).observe(get('chart-a'));

  // The dialog has its own controls and never replaces or serializes the student's experiment.
  function followLink() {
    if (location.hash === '#bias-variance') {
      if (!dialog.open) {
        dialog.showModal();
        dialog.scrollTop = 0;
      }
      update();
    } else if (dialog.open) dialog.close();
  }
  document.getElementById('open-bias-variance').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.pushState({fromExperiment: true}, '', '#bias-variance');
    followLink();
  });
  get('back').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (location.hash !== '#bias-variance') return;
    if (history.state?.fromExperiment) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
  });
  window.addEventListener('hashchange', followLink);
  followLink();
})();
