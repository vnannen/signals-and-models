'use strict';

// The window controls only change how much of an existing forecast is shown.
function plotForecast(canvas, {training, actual, forecasts, selection, steps, dates, campus, allHistory, revealed}) {
  const cutoff = training.length;
  const history = allHistory ? cutoff : Math.min(cutoff, Math.max(10, steps >= 168 ? steps : 2 * steps));
  const start = cutoff - history;
  const last = cutoff + steps;
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const times = [];
  let label = format;
  let axis = 'Time step';
  const compact = canvas.clientWidth < 500;

  if (campus) {
    // At the weekly scale, center the labels under the days they identify.
    if (history + steps >= 168) {
      const stride = 24 * Math.ceil((history + steps) / (24 * (compact ? 6 : 14)));
      for (let t = start + 12.5; t <= last; t += stride) times.push(t);
      label = step => days[Math.floor((step - 1) / 24) % 7];
      axis = 'Day of week';
    } else {
      const stride = history + steps <= 12 ? (compact ? 3 : 2) : (compact ? 24 : 12);
      for (let t = cutoff + 1; t >= start + 1; t -= stride) times.unshift(t);
      for (let t = cutoff + 1 + stride; t <= last; t += stride) times.push(t);
      label = step => {
        const hour = (step - 1) % 24;
        return hour === 0 ? days[Math.floor((step - 1) / 24) % 7] : String(hour).padStart(2, '0') + ':00';
      };
      axis = 'Hour of day';
    }
  } else {
    const nLabels = Math.min(history + steps, compact ? 3 : 6);
    for (let i = 0; i < nLabels; i++) times.push(start + 1 + Math.round(i * (last - start - 1) / (nLabels - 1)));
    if (dates) {
      const span = dates[last - 1] - dates[start];
      const short = span < 86400000;
      // Include the hour when multiple ticks would otherwise share a date.
      const subday = span < (nLabels - 1) * 86400000;
      const fields = short ? {hour: '2-digit', minute: '2-digit'}
        : subday ? {weekday: 'short', hour: '2-digit', minute: '2-digit'}
        : {day: 'numeric', month: 'short'};
      const formatter = new Intl.DateTimeFormat('en-GB', {...fields, timeZone: 'UTC'});
      label = step => formatter.format(dates[step - 1]);
      axis = short ? 'Time' : subday ? 'Day and time' : 'Date';
    }
  }

  // Reserve room for every series before revealing answers, independently of model selection.
  let low = Infinity, high = -Infinity;
  for (const trace of [training.slice(start), actual.slice(0, steps), ...forecasts.map(m => m.forecast.slice(0, steps))]) {
    for (const value of trace) {
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
  }
  const pad = high === low ? Math.abs(low) * 0.05 || 1 : Math.max((high-low) * 0.07, Math.abs(high) * Number.EPSILON);
  const domain = [low - pad, high + pad];
  const ticks = linearTicks(...domain).filter(tick => tick >= domain[0] && tick <= domain[1]);
  const margin = Math.max(0.5, (last - start) * (dates ? (compact ? 0.085 : 0.038) : 0.009));
  const yLabel = value => Math.abs(value) >= 10000 && Math.abs(value) < 1e7
    ? format(value / 1000) + 'k' : format(value);
  const graph = plot(canvas, [start + 1 - margin, last + margin], domain, axis,
    campus ? 'kW' : 'Value', times, ticks, yLabel, label);
  const {context, x, area} = graph;
  const boundary = x(cutoff + 0.5);
  context.fillStyle = '#ffead68c';
  context.fillRect(boundary, area.top, area.right - boundary, area.bottom - area.top);
  context.beginPath();
  context.moveTo(boundary, area.top);
  context.lineTo(boundary, area.bottom);
  context.strokeStyle = '#b67a46';
  context.setLineDash([4, 3]);
  context.stroke();
  context.setLineDash([]);

  const past = training.slice(start).map((value, i) => [start + i + 1, value]);
  const future = series => series.slice(0, steps).map((value, i) => [cutoff + i + 1, value]);
  const prediction = future(forecasts[selection].forecast);
  path(graph, past, '#1162b6');
  if (history <= 48) dots(graph, past, '#1162b6');
  path(graph, [past.at(-1), ...prediction], '#6142b4', true);
  if (steps <= 24) dots(graph, prediction, '#6142b4');
  if (revealed) {
    const observed = future(actual);
    path(graph, [past.at(-1), ...observed], '#ad4b11');
    if (steps <= 24) dots(graph, observed, '#ad4b11', true);
  }
  return history;
}
