'use strict';

function forecastInnovation(scale, uniform) {
  // Only the zero endpoint of the 32-bit generator needs moving off log(0).
  const u = uniform();
  return scale * Math.sqrt(-2 * Math.log(u === 0 ? 2 ** -33 : u)) * Math.cos(2 * Math.PI * uniform());
}

function generateSeries({ count, phi, theta, scale }, uniform) {
  // Draw Gaussian innovations at successive, equally spaced times.
  let y = 0;
  let shock = 0;
  const values = [];
  for (let t = -200; t < count; t++) {
    const nextShock = forecastInnovation(scale, uniform);
    y = phi * y + nextShock + theta * shock;
    shock = nextShock;
    if (t >= 0) values.push(y);
  }
  return values;
}

// Fictional hourly electricity demand in kW. The first reading is Monday at midnight.
function generateCampusDemand(count, uniform) {
  let variation = 0;
  return Array.from({ length: count }, (_, t) => {
    const hour = t % 24;
    const day = Math.floor(t / 24) % 7;
    const occupancy = day < 4 ? 1 : day === 4 ? 0.85 : 0.16;
    // Daytime activity rises after 06:00, dips at lunch and ends at 20:00.
    const daytime = Math.max(0, Math.sin(Math.PI * (hour - 6) / 14));
    const lunch = 0.18 * Math.exp(-((hour - 12) ** 2) / 2);
    variation = 0.9 * variation + forecastInnovation(5, uniform);
    return 100 + 150 * occupancy * daytime * (1 - lunch) + variation;
  });
}

// Score the entire prefix from one fixed cutoff, without reading any later observations.
function forecastErrors(actual, forecast, steps) {
  if (!Array.isArray(actual) || !Array.isArray(forecast) || !Number.isInteger(steps) ||
      steps < 1 || steps > actual.length || steps > forecast.length) {
    throw new Error('Choose a positive whole number of steps covered by both readings and forecasts.');
  }
  let sum = 0;
  for (let i = 0; i < steps; i++) {
    if (!Number.isFinite(actual[i]) || !Number.isFinite(forecast[i])) {
      throw new Error('Forecast errors require finite readings and predictions.');
    }
    sum += (actual[i] - forecast[i]) ** 2;
  }
  const mse = sum / steps;
  if (!Number.isFinite(mse)) throw new Error('The forecast error is too large to score. Rescale the readings.');
  return { mse, rmse: Math.sqrt(mse) };
}

function compareForecasts(training, heldOut, period = 0) {
  if (training.length < 20 || !heldOut.length) {
    throw new Error('Use at least 20 training observations and one forecast step.');
  }
  const periods = Array.isArray(period) ? period : period === 0 ? [] : [period];
  if (periods.some(p => !Number.isInteger(p) || p < 2 || p * 2 > training.length)) {
    throw new Error('Choose a cycle of at least two steps and include at least two complete cycles in training, or enter 0.');
  }
  if (new Set(periods).size !== periods.length) throw new Error('Choose distinct seasonal cycles.');
  const center = training.reduce((sum, value) => sum + value, 0) / training.length;
  const values = training.map(value => value - center);
  const last = training.at(-1);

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
  for (const cycle of periods) {
    const [repeatName, averageName] = !Array.isArray(period) ? ['Repeat last cycle', 'Seasonal average']
      : cycle === 24 ? ['Repeat yesterday', 'Daily average']
      : cycle === 168 ? ['Repeat last week', 'Weekly average']
      : [`Repeat last ${cycle} steps`, `${cycle}-step average`];
    const averages = Array(cycle).fill(0);
    const counts = Array(cycle).fill(0);
    training.forEach((value, i) => {
      averages[i % cycle] += value;
      counts[i % cycle]++;
    });
    for (let i = 0; i < cycle; i++) averages[i] /= counts[i];
    const fromCutoff = (profile, offset = 0) =>
      Array.from({ length: horizon }, (_, i) => profile[(i + offset) % cycle]);
    models.push(
      {
        name: repeatName, period: cycle,
        fitted: Array(cycle - 1).concat(training.slice(0, -cycle)),
        forecast: fromCutoff(training.slice(-cycle)),
      },
      {
        name: averageName, period: cycle,
        fitted: Array.from({ length: count }, (_, i) => averages[(i + 1) % cycle]),
        forecast: fromCutoff(averages, training.length % cycle),
      },
    );
  }
  // Compare fitted values on a common span, starting when every lag is available.
  const firstScored = Math.max(1, ...periods);
  const scoredTraining = training.slice(firstScored);
  return models.map(({ fitted, ...model }) => ({
    ...model,
    trainingMse: forecastErrors(scoredTraining, fitted.slice(firstScored - 1), scoredTraining.length).mse,
    testMse: forecastErrors(heldOut, model.forecast, horizon).mse,
  }));
}

if (typeof module !== 'undefined') {
  module.exports = { generateSeries, generateCampusDemand, compareForecasts, forecastErrors };
}
