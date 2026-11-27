'use strict';

function generateSeries({ count, phi, theta, scale }, uniform) {
  // Draw Gaussian innovations at successive, equally spaced times.
  let y = 0;
  let shock = 0;
  const values = [];
  for (let t = -200; t < count; t++) {
    const nextShock = scale * Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
    y = phi * y + nextShock + theta * shock;
    shock = nextShock;
    if (t >= 0) values.push(y);
  }
  return values;
}

function compareForecasts(training, heldOut, period = 0) {
  if (training.length < 20 || !heldOut.length) {
    throw new Error('Use at least 20 training observations and one forecast step.');
  }
  if (period !== 0 && (!Number.isInteger(period) || period < 2 || period * 2 > training.length)) {
    throw new Error('Choose a cycle of at least two steps and include at least two complete cycles in training, or enter 0.');
  }
  const center = training.reduce((sum, value) => sum + value, 0) / training.length;
  const values = training.map(value => value - center);
  const last = training.at(-1);
  const mse = (observed, predicted) =>
    observed.reduce((sum, value, i) => sum + (value - predicted[i]) ** 2, 0) / observed.length;

  function fitAt(phi, theta) {
    // With fixed lag coefficients, each residual is linear in the intercept.
    // Profile the intercept out of conditional sum of squares.
    let response = 0;
    let weight = 0;
    let responseSquares = 0;
    let weightSquares = 0;
    let cross = 0;
    for (let t = 1; t < values.length; t++) {
      response = values[t] - phi * values[t - 1] - theta * response;
      weight = 1 - theta * weight;
      responseSquares += response * response;
      weightSquares += weight * weight;
      cross += response * weight;
    }
    return {
      phi, theta,
      intercept: cross / weightSquares,
      loss: Math.max(0, responseSquares - cross * cross / weightSquares),
    };
  }

  function makeFit(includeMA) {
    const limit = 0.98;
    let best = fitAt(0, 0);
    const consider = (phi, theta) => {
      const candidate = fitAt(Math.max(-limit, Math.min(limit, phi)),
        Math.max(-limit, Math.min(limit, theta)));
      if (candidate.loss < best.loss) best = candidate;
    };
    for (let i = -5; i <= 5; i++) {
      for (let j = includeMA ? -5 : 0; j <= (includeMA ? 5 : 0); j++) {
        consider(i * limit / 5, j * limit / 5);
      }
    }
    for (const step of [0.065, 0.022, 0.007, 0.002, 0.0005]) {
      const { phi, theta } = best;
      for (let i = -3; i <= 3; i++) {
        for (let j = includeMA ? -3 : 0; j <= (includeMA ? 3 : 0); j++) {
          consider(phi + i * step, theta + j * step);
        }
      }
    }

    const { phi, theta, intercept } = best;
    const fitted = [];
    let shock = 0;
    for (let t = 1; t < values.length; t++) {
      const estimate = intercept + phi * values[t - 1] + theta * shock;
      fitted.push(estimate + center);
      shock = values[t] - estimate;
    }
    let previous = values.at(-1);
    const forecast = Array.from({ length: heldOut.length }, () => {
      previous = intercept + phi * previous + theta * shock;
      shock = 0;
      return previous + center;
    });
    return { phi, theta, fitted, forecast };
  }

  const count = training.length - 1;
  const horizon = heldOut.length;
  const models = [
    { name: 'Training mean', fitted: Array(count).fill(center), forecast: Array(horizon).fill(center) },
    { name: 'Last observation', fitted: training.slice(0, -1), forecast: Array(horizon).fill(last) },
    { name: 'AR(1)', ...makeFit(false) },
    { name: 'ARMA(1,1)', ...makeFit(true) },
  ];
  if (period > 0) {
    const averages = Array(period).fill(0);
    const counts = Array(period).fill(0);
    training.forEach((value, i) => {
      averages[i % period] += value;
      counts[i % period]++;
    });
    for (let i = 0; i < period; i++) averages[i] /= counts[i];
    const fromCutoff = (profile, offset = 0) =>
      Array.from({ length: horizon }, (_, i) => profile[(i + offset) % period]);
    models.push(
      {
        name: 'Repeat last cycle',
        fitted: Array(period - 1).concat(training.slice(0, -period)),
        forecast: fromCutoff(training.slice(-period)),
      },
      {
        name: 'Seasonal average',
        fitted: Array.from({ length: count }, (_, i) => averages[(i + 1) % period]),
        forecast: fromCutoff(averages, training.length % period),
      },
    );
  }
  const firstScored = period || 1;
  const scoredTraining = training.slice(firstScored);
  return models.map(({ fitted, ...model }) => ({
    ...model,
    trainingMse: mse(scoredTraining, fitted.slice(firstScored - 1)),
    testMse: mse(heldOut, model.forecast),
  }));
}

if (typeof module !== 'undefined') module.exports = { generateSeries, compareForecasts };
