const assert = require('node:assert/strict');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const { createModel } = require('../web/model.js');
const { medianOutliers } = require('../web/score-view.js');

test('compare, compress, exclude, export, and reopen the same classroom experiment offline', async t => {
  const { chromium } = require('../desktop/node_modules/playwright-core');
  const browser = await chromium.launch({executablePath: process.env.VIEWER_CHROME});
  t.after(() => browser.close());
  const context = await browser.newContext({offline: true, viewport: {width: 1366, height: 768}});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const local = file => pathToFileURL(path.resolve(__dirname, '..', file)).href;
  const get = id => page.locator('#' + id);
  const summary = name => page.locator('#' + name + '-panel > summary');
  const field = name => page.locator('[name="' + name + '"]');
  async function selectedScores() {
    return Promise.all(['training-score', 'test-score', 'truth-score'].map(id => get(id).innerText()));
  }
  async function upload(data) {
    const next = page.waitForEvent('filechooser');
    await get('import-settings').click();
    await (await next).setFiles({name: 'seminar.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
  }
  async function download(id = 'export-settings') {
    const next = page.waitForEvent('download');
    await get(id).click();
    const file = await next;
    if (id === 'export-notebook') assert.match(file.suggestedFilename(), /\.ipynb$/);
    const stream = await file.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  }
  await page.goto(local('index.html'));
  async function firstCompareIsInView() {
    await page.setViewportSize({width:1280, height:720});
    const button = await get('fit-sweep').boundingBox();
    assert.ok(button && button.y >= 0 && button.y + button.height <= 720, JSON.stringify(button));
  }
  const action = (panel, name) => get(panel + '-panel').getByRole('button', {name, exact:true});
  async function lastSample() {
    return page.evaluate(() => ({seed: measurement.seed, readings: measurement.observations,
      source: acceptedSource, test: activeSplit.test}));
  }
  assert.equal(await get('selected-name').innerText(), 'Measurements in this split');
  await firstCompareIsInView();
  assert.equal(await get('model-panel').getAttribute('open'), '');
  assert.equal(await get('training-count').innerText(), '70 training readings');
  assert.equal(await get('test-count').innerText(), '30 test readings');
  assert.equal(await get('source-stage').isVisible(), false);
  assert.equal(await get('source-key').isVisible(), false);
  assert.equal(await get('test-key').isVisible(), false);
  assert.equal(await get('scores').locator('tr').count(), 0);
  assert.equal(await get('fit-sweep').innerText(), 'Compare models 0–20');
  await get('fit-sweep').click();
  await page.waitForSelector('#scores tr[data-level="20"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  assert.equal(await get('scores').locator('tr').count(), 21);
  const compared = await selectedScores();
  await field('degree').fill('');
  assert.equal(await action('model','Apply changes').isDisabled(), true);
  assert.equal(await get('model-panel').getByRole('button', {name:/^Compare/}).count(), 0);
  await action('model','Discard changes').click();
  assert.equal(await field('degree').inputValue(), '20');
  assert.equal(await action('model','Compare models 0–20').isVisible(), true);
  assert.deepEqual(await selectedScores(), compared);
  const initial = await lastSample();
  await summary('source').click();
  await field('sourceType').selectOption('pulse');
  await field('eventCount').fill('30');
  const appliedBook = await download('export-notebook');
  assert.equal(appliedBook.metadata.signals_and_models.settings.source.type, 'sine');
  assert.equal(appliedBook.metadata.signals_and_models.settings.measurement.seed, initial.seed);
  assert.match(await get('event-window-note').innerText(), /30 complete events/);
  assert.equal(await get('source-plot').isVisible(), true);
  await action('source','Discard changes').click();
  await field('waveCount').fill('');
  assert.equal(await action('source','Apply changes').isDisabled(), true);
  assert.equal(await action('source','Generate new source').count(), 0);
  await action('source','Discard changes').click();
  const gen = action('source','Generate new source');
  assert.ok((await gen.boundingBox()).y < (await field('sourceType').boundingBox()).y);
  await gen.press('Enter');
  const generated = await lastSample();
  assert.equal(generated.source.components.length, 5);
  assert.notDeepEqual(generated.source, initial.source);
  assert.equal(generated.seed, initial.seed);
  await summary('source').click();
  await field('drawSeed').fill('0');
  await action('source','Apply changes').click();
  const pinnedSource = await lastSample();
  await summary('source').click();
  await action('source','Generate source (fixed seed)').click();
  assert.deepEqual(await lastSample(), pinnedSource);
  assert.match(await summary('measurement').innerText(), /^Data:/);
  await summary('measurement').click();
  await action('measurement','Generate new data').click();
  const newData = await lastSample();
  assert.notEqual(newData.seed, pinnedSource.seed);
  assert.deepEqual(newData.source, pinnedSource.source);
  await summary('split').click();
  const validationHelp = page.getByText('What is cross-validation?', {exact:true});
  await validationHelp.click();
  assert.ok(await page.getByText(/This exercise uses one holdout/).isVisible());
  const openedLesson = context.waitForEvent('page');
  await page.getByRole('link', {name:'Open the five-fold Jupyter exercise'}).click();
  const worksheet = await openedLesson;
  const nextNotebook = worksheet.waitForEvent('download');
  await worksheet.getByRole('link', {name:'Download the editable notebook'}).click();
  const lessonFile = await nextNotebook;
  assert.equal(lessonFile.suggestedFilename(), 'five-fold-model-selection.ipynb');
  const chunks = [];
  for await (const chunk of await lessonFile.createReadStream()) chunks.push(chunk);
  const shipped = await readFile(path.resolve(__dirname, '../classroom/five-fold-model-selection.ipynb'));
  assert.deepEqual(Buffer.concat(chunks), shipped);
  await worksheet.close();
  await validationHelp.click();
  await action('split','Generate new split').click();
  const newSplit = await lastSample();
  assert.notDeepEqual(newSplit.test, newData.test);
  assert.deepEqual(newSplit.readings, newData.readings);
  const shuffled = await download();
  assert.notEqual(shuffled.split.seed, shuffled.measurement.seed);
  await upload(shuffled);
  await page.waitForFunction(() => document.getElementById('file-status').textContent.startsWith('Imported'));
  assert.deepEqual(await lastSample(), newSplit);
  await summary('split').click();
  await field('splitSeed').fill('0');
  await field('splitSeed').press('Enter');
  const pinnedSplit = await lastSample();
  await summary('split').click();
  await action('split','Generate split (fixed seed)').click();
  assert.deepEqual(await lastSample(), pinnedSplit);
  const locked = await download();
  assert.deepEqual(locked.split, {method:'random',testPercent:30,seed:0,fixedSeed:true});
  await summary('split').click();
  await field('splitSeed').fill('');
  await action('split','Apply changes').click();
  assert.deepEqual(await get('error-zoom').locator('option').allTextContents(),
    ['Full range', 'Trim outer 10%', 'Trim outer 20%', 'Trim outer 50%']);
  await summary('split').click();
  await field('fraction').fill('1.21');
  await field('fraction').press('ArrowDown');
  assert.equal(await field('fraction').inputValue(), '1.2');
  await field('fraction').fill('1.21');
  await field('fraction').press('ArrowUp');
  assert.equal(await field('fraction').inputValue(), '1.3');
  await field('fraction').fill('40');
  await summary('measurement').click();
  await field('count').fill('120');
  await field('noise').selectOption('cauchy');
  await field('scale').fill('0.65');
  await field('seed').fill('23');
  await summary('source').click();
  await field('waveCount').fill('2');
  await get('source-panel').getByRole('button', {name: 'Apply changes'}).click();
  assert.equal(await get('model-panel').getAttribute('open'), '');
  assert.equal(await get('training-count').innerText(), '72 training readings');
  assert.equal(await get('test-count').innerText(), '48 test readings');
  assert.match(await get('seed-display').textContent(), /seed 23/);
  assert.equal(await get('source-key').isVisible(), false);
  assert.equal(await get('test-key').isVisible(), false);
  await field('degree').fill('8');
  assert.equal(await action('model','Apply changes').isEnabled(), true);
  assert.equal(await get('model-panel').getByRole('button', {name:/^Compare/}).count(), 0);
  await field('degree').press('Enter');
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  assert.equal(await action('model','Compare models 0–8').isVisible(), true);
  assert.equal(await action('model','Discard changes').isVisible(), false);
  const uncompressed = await selectedScores();
  assert.equal(await get('smooth-errors').isChecked(), false);
  const pixels = () => get('error-plot').evaluate(canvas => canvas.toDataURL());
  const unsmoothed = await pixels();
  await get('smooth-errors').check();
  assert.notEqual(await pixels(), unsmoothed);
  assert.deepEqual(await selectedScores(), uncompressed);
  await get('compress-outliers').click();
  assert.deepEqual(await selectedScores(), uncompressed);
  // This split has four of the twelve compressed readings in its training set.
  assert.equal(await get('compressed-key').innerText(), 'Compressed outliers (4)');
  await get('reveal').click();
  await get('reveal-source').click();
  assert.equal(await get('compressed-key').innerText(), 'Compressed outliers (12)');
  const borderMarkers = await page.evaluate(() => {
    const ctx = document.getElementById('data-plot').getContext('2d');
    const arc = ctx.arc, markers = [];
    ctx.arc = function(x, y, ...rest) {
      if (this.fillStyle === '#b62727') markers.push([x, y]);
      return arc.call(this, x, y, ...rest);
    };
    try { drawData(); } finally { ctx.arc = arc; }
    return {markers, left: dataArea.left, right: dataArea.right, top: dataArea.top, bottom: dataArea.bottom};
  });
  assert.equal(borderMarkers.markers.length, 12);
  for (const [px, py] of borderMarkers.markers) {
    assert.ok(px >= borderMarkers.left && px <= borderMarkers.right);
    assert.ok(py === borderMarkers.top + 3.5 || py === borderMarkers.bottom - 3.5);
  }
  await field('ignoreOutliers').check();
  assert.equal(await field('outlierPercent').inputValue(), '5');
  await field('outlierPercent').fill('100');
  assert.equal(await get('fit-sweep').isDisabled(), true);
  await field('outlierPercent').fill('10');
  await get('fit-sweep').click();
  await get('stop').waitFor({state:'hidden'});
  assert.equal(await get('training-count').innerText(), '65 used · 7 ignored');
  assert.equal(await get('test-count').innerText(), '48 test readings');
  await page.locator('#error-panel details summary').click();
  await page.click('#scores tr[data-level="3"] button');
  await page.locator('#error-panel details summary').click();
  await get('error-zoom').selectOption('20');
  await get('log-scale').uncheck();
  await get('full-fit').check();
  const scores = await selectedScores();
  const data = await download();
  const notebook = await download('export-notebook');
  assert.equal(notebook.nbformat, 4);
  assert.deepEqual(notebook.cells.filter(c => c.cell_type === 'code').slice(0, 2).map(c => c.id), ['check-packages', 'settings']);
  assert.match(notebook.cells.find(c => c.id === 'validation').source, /k-fold cross-validation/);
  assert.deepEqual(notebook.metadata.signals_and_models.settings, data);
  assert.deepEqual(await selectedScores(), scores);
  assert.equal(data.exercise, 'curve-fitting');
  assert.equal(data.version, 2);
  assert.equal(data.source.components.length, 2);
  assert.deepEqual(data.measurement, {count:120, noise:'cauchy', scale:0.65, seed:23, fixedSeed:true});
  assert.deepEqual(data.split, {method:'random', testPercent:40});
  assert.deepEqual(data.model, {family:'polynomial', ignoreOutliers:true, outlierPercent:10, maximum:8});
  assert.equal(data.view.selectedLevel, 3);
  assert.equal(data.view.smoothErrors, true);

  const engine = createModel(), raw = engine.measure({...data.measurement, source:data.source});
  const split = engine.splitObservations(raw.observations, {split:'random', fraction:40, seed:23});
  const retained = medianOutliers(split.training, 10).retained;
  engine.fitModels({training:retained, test:split.test, gapTargets:engine.gapReference(data.source, [[-1,1]]), degrees:[3]}, computed => {
    [computed.trainingMse,computed.testMse,computed.gapMse].forEach((value,i) =>
      assert.ok(Math.abs(value - Number(scores[i])) <= Math.abs(value)*0.0005));
  });

  await page.goto(local('missing-data.html'));
  await upload(data);
  await page.waitForURL(local('index.html'));
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  assert.deepEqual(await selectedScores(), scores);
  assert.deepEqual(await download(), data);
  assert.equal(await get('scores').locator('.score-rank.test').count(), 5);
  assert.equal(await get('scores').locator('.score-rank.source').count(), 5);
  await upload({...data, version: 400});
  await page.waitForFunction(() => document.getElementById('file-status').classList.contains('error'));
  assert.deepEqual(await selectedScores(), scores);

  for (const viewport of [{width:1366,height:768}, {width:1280,height:720}, {width:390,height:844}]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => window.scrollTo(0,0));
    const sizes = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      upper: document.getElementById('data-plot').clientHeight,
      lower: document.getElementById('error-plot').clientHeight,
      bottom: document.getElementById('error-panel').getBoundingClientRect().bottom
    }));
    assert.equal(sizes.width, viewport.width);
    assert.equal(sizes.upper, sizes.lower);
    if (viewport.width > 780) assert.ok(sizes.bottom <= viewport.height, JSON.stringify({viewport,sizes}));
  }
  await page.goto(local('missing-data.html'));
  assert.equal(await get('selected-name').innerText(), 'Measurements in this split');
  await firstCompareIsInView();
  assert.equal(await get('training-count').innerText(), '63 training readings');
  assert.equal(await get('test-count').innerText(), '27 test readings');
  await summary('split').click();
  await validationHelp.click();
  assert.ok(await page.getByText(/For gap filling, holding out a different contiguous x-region/).isVisible());
  const gapNotebook = await download('export-notebook');
  assert.match(gapNotebook.cells.find(c => c.id === 'validation').source, /blocked cross-validation/);
  await summary('missing').click();
  await get('missing-percentage').fill('100');
  await action('missing','Apply changes').click();
  assert.equal(await get('missing-panel').getAttribute('open'), '');
  assert.match(await get('message').innerText(), /smaller mask/);
  await get('missing-percentage').fill('10');
  await action('missing','Apply changes').click();
  assert.equal(await get('model-panel').getAttribute('open'), '');
  // Reload a polynomial recipe from the other tab without exposing its clean preview.
  const poly = {...data, exercise:'missing-data', missingData:{pattern:'edges', percent:15},
    source:engine.sourcePreset('polynomial'), view:{...data.view, revealSource:false, revealTest:false}};
  await page.goto(local('index.html'));
  await upload(poly);
  await page.waitForURL(local('missing-data.html'));
  await page.waitForSelector('#scores tr[data-level="8"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  await summary('source').click();
  assert.equal(await get('source-stage').isVisible(), false);
  assert.equal(await get('source-panel').evaluate(panel => panel.classList.contains('has-edits')), false);
  await summary('measurement').click();
  const replayed = await lastSample();
  await action('measurement','Generate data (fixed seed)').click();
  assert.deepEqual(await lastSample(), replayed);
  for (const method of ['region', 'three', 'ten']) {
    await summary('split').click();
    await field('split').selectOption(method);
    await action('split','Apply changes').click();
    const regional = await lastSample();
    assert.deepEqual(regional.readings, replayed.readings);
    await summary('split').click();
    assert.equal(await field('splitSeed').isVisible(), false);
    assert.equal(await get('split-panel').locator('.edit-actions').isVisible(), false);
    await field(method === 'region' ? 'from' : 'fraction').press('Enter');
    assert.equal(await get('split-panel').getAttribute('open'), '');
    assert.deepEqual(await lastSample(), regional);
    await summary('split').click();
  }
  const example = page.getByRole('button', {name:'Load notebook experiment', exact:true});
  assert.match(await get(await example.getAttribute('aria-describedby')).innerText(), /Replaces this experiment.*80 readings/);
  await example.click();
  await page.waitForSelector('#scores tr[data-level="12"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  assert.equal(await get('training-count').innerText(), '56 training readings');
  assert.equal(await get('smooth-errors').isChecked(), false);
  await summary('measurement').click();
  await field('seed').fill('0');
  await field('seed').press('Enter');
  const fixedData = await lastSample();
  assert.equal(fixedData.seed, 0);
  await summary('measurement').click();
  await action('measurement','Generate data (fixed seed)').click();
  assert.deepEqual(await lastSample(), fixedData);
  await summary('measurement').click();
  await field('seed').fill('');
  await action('measurement','Apply changes').click();
  assert.notEqual((await lastSample()).seed, 0);
  // A saved source-only lesson still opens its preview, even after an ordinary ready-to-fit visit.
  const sourceOnly = {...data, measurement:null, view:{selectedLevel:null}};
  await page.goto(local('index.html'));
  await upload(sourceOnly);
  await get('source-stage').waitFor();
  assert.equal(await get('selected-fit').isVisible(), false);
  assert.deepEqual((await download()).source, sourceOnly.source);
  await get('export-notebook').click();
  assert.match(await get('file-status').innerText(), /Generate measurements/);
  await summary('measurement').click();
  await action('measurement','Generate new data').click();
  assert.equal(await get('selected-name').innerText(), 'Measurements in this split');
  await upload({...data, model:{family:'tree',maximum:5,ignoreOutliers:false,outlierPercent:5},
    view:{...data.view,selectedLevel:3}});
  await page.waitForSelector('#scores tr[data-level="3"]', {state:'attached'});
  await get('stop').waitFor({state:'hidden'});
  const treeScores = await selectedScores();
  await get('export-notebook').click();
  assert.match(await get('file-status').innerText(), /Polynomial fit/);
  assert.equal((await download()).model.family, 'tree');
  assert.deepEqual(await selectedScores(), treeScores);
  assert.deepEqual(errors, []);
});

test('the observation axes fit the available readings and source before either reveal', async t => {
  const { chromium } = require('../desktop/node_modules/playwright-core');
  const browser = await chromium.launch({executablePath: process.env.VIEWER_CHROME});
  t.after(() => browser.close());
  const page = await browser.newPage({offline: true, viewport: {width: 1280, height: 720}});
  const base = require('../classroom/cauchy-curve.json');
  const engine = createModel();
  const view = {...base.view, compressOutliers:false, selectedLevel:null};
  const get = id => page.locator('#' + id);

  async function openRecipe(file, recipe) {
    await page.goto(pathToFileURL(path.resolve(__dirname, '..', file)).href);
    await get('settings-file').setInputFiles({name:'scale.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(recipe))});
    await page.waitForFunction(() => document.getElementById('file-status').textContent.startsWith('Imported'));
  }

  // Read the transformation the canvas actually used to position its points.
  async function frame() {
    return page.evaluate(() => {
      const original = plot;
      let frame;
      plot = (...args) => {
        const graph = original(...args);
        if (args[0].id === 'data-plot') {
          frame = {domain:args[2], ticks:args[6], height:graph.area.bottom - graph.area.top};
        }
        return graph;
      };
      try { drawData(); } finally { plot = original; }
      return frame;
    });
  }

  function checkFit(frame, points) {
    const [low, high] = frame.domain;
    const values = points.map(p => p[1]);
    const padding = [Math.min(...values) - low, high - Math.max(...values)];
    for (const margin of padding) {
      const pixels = margin / (high - low) * frame.height;
      assert.ok(Math.abs(pixels - 6) < 0.02, 'Edge clearance in CSS pixels: ' + pixels);
    }
    assert.ok(frame.ticks.length >= 2 && frame.ticks.every(t => t >= low && t <= high));
  }

  async function toggleBoth(initial, order) {
    for (const id of [...order, ...order]) {
      await get(id).click();
      assert.deepEqual(await frame(), initial);
    }
  }

  await openRecipe('index.html', {...base, view});
  const all = engine.measure({...base.measurement, source:base.source}).observations;
  const source = engine.sourcePoints(base.source);
  const initial = await frame();
  checkFit(initial, [...source, ...all]);
  assert.equal(await get('source-key').isVisible(), false);
  assert.equal(await get('test-key').isVisible(), false);
  await toggleBoth(initial, ['reveal', 'reveal-source']);
  await get('fit-sweep').click();
  await page.waitForFunction(() => selectedLevel === 20 && !worker && !fitJob);
  assert.deepEqual(await frame(), initial);

  await get('compress-outliers').click();
  const retained = medianOutliers(all, 10).retained;
  const compressed = await frame();
  checkFit(compressed, [...source, ...retained]);
  assert.ok(compressed.domain[1] < initial.domain[1]);
  await toggleBoth(compressed, ['reveal-source', 'reveal']);
  await get('full-fit').check();
  const full = await frame();
  const fittedCurve = await page.evaluate(() => results.find(r => r.level === selectedLevel).curve);
  checkFit(full, [...source, ...retained, ...fittedCurve]);
  assert.ok(full.domain[1] > compressed.domain[1]);
  await toggleBoth(full, ['reveal', 'reveal-source']);

  // This source reaches ten only inside the center gap. Every available reading is two.
  const spike = {type:'step', initial:2, jumps:[{location:-0.025,delta:8},{location:0.025,delta:-8}]};
  const gap = {...base, version:2, exercise:'missing-data', source:spike,
    measurement:{...base.measurement, noise:'none', scale:0}, missingData:{pattern:'center',percent:35}, view};
  await page.setViewportSize({width:390, height:844});
  await openRecipe('missing-data.html', gap);
  const inGaps = await frame();
  checkFit(inGaps, engine.sourcePoints(spike));
  assert.ok(await page.evaluate(() => missingData.observations.every(p => p[1] === 2)));
  await toggleBoth(inGaps, ['reveal-source', 'reveal']);

  await openRecipe('missing-data.html', {...gap, source:{type:'step', initial:0, jumps:[]}});
  const flat = await frame();
  assert.ok(flat.domain.every(Number.isFinite) && flat.domain[0] < 0 && flat.domain[1] > 0);
  await toggleBoth(flat, ['reveal', 'reveal-source']);

  // An opposing pair of finite fit extrema can have a span larger than Number.MAX_VALUE.
  const edgeSpace = await page.evaluate(() => {
    try {
      const {y, area} = observationPlot(document.getElementById('data-plot'), [[[-1,-1e308], [1,1e308]]]);
      return [area.bottom - y(-1e308), y(1e308) - area.top];
    } finally { drawData(); }
  });
  assert.ok(edgeSpace.every(pixels => Math.abs(pixels - 6) < 0.02));
});
