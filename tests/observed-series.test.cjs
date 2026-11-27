const assert = require('node:assert/strict');
const test = require('node:test');
const { parseSeriesCsv } = require('../web/series-csv.js');
const { compareForecasts } = require('../web/forecast-models.js');

const day = 86400000;
const datedRows = Array.from({ length: 22 }, (_, i) => [`2024-01-${String(i + 1).padStart(2, '0')}`, i]);
const csv = rows => ['date,value', ...rows.map(row => row.join(','))].join('\r\n');

test('CSV import preserves equally spaced timestamps and numeric values', () => {
  const result = parseSeriesCsv('\uFEFF' + csv(datedRows));
  assert.equal(result.cadence, day);
  assert.deepEqual(result.values, datedRows.map(row => row[1]));
  assert.equal(result.times.at(-1), Date.UTC(2024, 0, 22));
  assert.throws(() => parseSeriesCsv(csv(datedRows.filter((_, i) => i !== 4))), /constant interval/);
  assert.throws(() => parseSeriesCsv(csv(datedRows.map((row, i) => i === 4 ? ['2024-02-30', 4] : row))), /date on CSV line 6/);
  assert.throws(() => parseSeriesCsv(csv(datedRows.map((row, i) => i === 4 ? [row[0], ''] : row))), /one numeric value/);
});

test('seasonal forecasts use the correct phase and only the observations before the cutoff', () => {
  const profile = [4, 2, 0, -2, 0, 2, 5];
  const training = Array.from({ length: 22 }, (_, i) => profile[i % 7]);
  const expected = Array.from({ length: 10 }, (_, i) => profile[(i + training.length) % 7]);
  const models = compareForecasts(training, expected, 7);
  const revised = compareForecasts(training, expected.map(y => y + 3), 7);
  for (const name of ['Repeat last cycle', 'Seasonal average']) {
    const fit = models.find(model => model.name === name);
    const changed = revised.find(model => model.name === name);
    assert.deepEqual(fit.forecast, expected);
    assert.deepEqual(changed.forecast, expected);
    assert.equal(fit.trainingMse, 0);
    assert.equal(fit.testMse, 0);
    assert.equal(changed.testMse, 9);
  }
  assert.throws(() => compareForecasts(training, expected, 12), /at least two complete cycles/);
});
