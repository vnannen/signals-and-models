const assert = require('node:assert/strict');
const test = require('node:test');
const {createModel} = require('../web/model.js');
const {generateSeries, generateCampusDemand, compareForecasts, forecastErrors} = require('../web/forecast-models.js');

const {randomSequence} = createModel();
const week = 168;
const campus = count => generateCampusDemand(count, randomSequence(23));

test('a Gaussian draw at zero stays finite without changing the original ARMA example', () => {
  const series = seed => generateSeries({count: 115, phi: 0.8, theta: 0.5, scale: 1}, randomSequence(seed));
  const score = data => compareForecasts(data.slice(0, 100), data.slice(100));
  const repaired = series(2463401483);
  assert.deepEqual(repaired, series(2463401483));
  assert.ok(repaired.every(Number.isFinite));
  for (const model of score(repaired)) {
    assert.ok(model.forecast.every(Number.isFinite));
    assert.ok(Number.isFinite(model.trainingMse) && Number.isFinite(model.testMse));
  }
  assert.deepEqual(score(series(23)).map(model => model.testMse.toFixed(3)), ['12.923', '7.339', '2.795', '5.298']);
});

test('the first h forecast errors cover steps 1 through h and ignore later values', () => {
  const actual = [3, -4, 9];
  const forecast = [0, 0, 9];
  assert.deepEqual(forecastErrors(actual, forecast, 1), {mse: 9, rmse: 3});
  assert.deepEqual(forecastErrors(actual, forecast, 2), {mse: 12.5, rmse: Math.sqrt(12.5)});
  assert.deepEqual(forecastErrors([3, -4, NaN], [0, 0, Infinity], 2), forecastErrors(actual, forecast, 2));
  for (const steps of [0, -1, 1.5, 4, NaN]) assert.throws(() => forecastErrors(actual, forecast, steps), /steps/);
  assert.throws(() => forecastErrors(actual, [3], 2), /steps/);
  assert.throws(() => forecastErrors([NaN], [12], 1), /finite/);
  assert.throws(() => forecastErrors([5], [Infinity], 1), /finite/);
});

test('daily and weekly models share the same scoring span, phase and fixed forecast origin', () => {
  // The cutoff deliberately falls between day and week boundaries.
  const training = campus(2 * week + 19);
  const future = Array.from({length: week + 8}, (_, i) => i);
  const models = compareForecasts(training, future, [24, week]);
  const revised = compareForecasts(training, future.map(value => value + 500), [24, week]);
  assert.deepEqual(models.slice(4).map(model => [model.name, model.period]), [
    ['Repeat yesterday', 24], ['Daily average', 24], ['Repeat last week', week], ['Weekly average', week],
  ]);
  for (const [i, model] of models.entries()) {
    assert.deepEqual(model.forecast, revised[i].forecast);
    assert.equal(model.trainingMse, revised[i].trainingMse);
    assert.notEqual(model.testMse, revised[i].testMse);
    assert.equal(model.testMse, forecastErrors(future, model.forecast, future.length).mse);
  }
  const singleWeek = compareForecasts(training, future, week);
  assert.deepEqual(models.slice(0, 4), singleWeek.slice(0, 4));
  assert.deepEqual(singleWeek.slice(4).map(model => model.name), ['Repeat last cycle', 'Seasonal average']);
  const scored = training.slice(week);
  for (const [index, period] of [[4, 24], [6, week]]) {
    const repeat = models[index], average = models[index + 1];
    const lagged = scored.map((_, i) => training[week + i - period]);
    assert.equal(repeat.trainingMse, forecastErrors(scored, lagged, scored.length).mse);
    const phaseMean = t => {
      const readings = training.filter((_, i) => i % period === t % period);
      return readings.reduce((a, b) => a + b, 0) / readings.length;
    };
    const fitted = scored.map((_, i) => phaseMean(week + i));
    assert.equal(average.trainingMse, forecastErrors(scored, fitted, scored.length).mse);
    assert.deepEqual(average.forecast, future.map((_, i) => phaseMean(training.length + i)));
    assert.deepEqual(repeat.forecast, future.map((_, i) => training[training.length - period + i % period]));
  }
  assert.throws(() => compareForecasts(training.slice(0, 335), future, [24, week]), /two complete cycles/);
  assert.throws(() => compareForecasts(training, future, [24, 24]), /distinct/);
});

test('campus electricity demand has a repeatable workweek and different short and long forecasts', () => {
  const readings = campus(12 * week);
  assert.deepEqual(campus(4 * week), readings.slice(0, 4 * week));
  assert.ok(readings.every(value => value > 0 && value < 350));
  const atHour = hour => readings.filter((_, index) => index % week === hour);
  const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
  assert.ok(mean(atHour(14)) > mean(atHour(2)) + 100);
  assert.ok(mean(atHour(14)) > mean(atHour(6 * 24 + 14)) + 100);

  const best = [];
  for (const cutoff of [4 * week, 5 * week, 6 * week]) {
    const future = readings.slice(cutoff, cutoff + week);
    const models = compareForecasts(readings.slice(cutoff - 4 * week, cutoff), future, [24, week]);
    best.push([1, 24, week].map(steps => {
      const scores = models.map(model => forecastErrors(future, model.forecast, steps).rmse);
      const minimum = Math.min(...scores);
      return [models[scores.indexOf(minimum)].name, minimum.toFixed(3)];
    }));
  }
  assert.deepEqual(best, [
    [['ARMA(1,1)', '2.139'], ['Weekly average', '9.108'], ['Weekly average', '11.811']],
    [['Last observation', '1.558'], ['Daily average', '12.362'], ['Weekly average', '15.124']],
    [['Last observation', '3.126'], ['Repeat last week', '10.569'], ['Weekly average', '15.483']],
  ]);
});
