'use strict';

function format(value) {
  if (value === 0) return '0';
  if (Math.abs(value) >= 10000 || Math.abs(value) < 0.001) return value.toExponential(2);
  return Number(value.toPrecision(4)).toString();
}

function noiseLabel(law, scale) {
  if (law === 'none') return 'No noise';
  const [name, parameter] = {
    gaussian: ['Gaussian', 'σ = '], uniform: ['Uniform', '±'],
    exponential: ['Symmetric exponential', 'b = '], cauchy: ['Cauchy', 'γ = '],
  }[law];
  return Number.isFinite(scale) ? name + ' (' + parameter + scale + ')' : name;
}

function plot(canvas, xDomain, yDomain, xLabel, yLabel, xTicks, yTicks, yFormat = format, xFormat = format) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const context = canvas.getContext('2d');
  context.scale(ratio, ratio);
  context.font = '13px system-ui, sans-serif';
  const labelWidth = canvas.id === 'error-plot' ? Math.max(...yTicks.map(t => context.measureText(yFormat(t)).width)) : 0;
  const left = Math.max(66, Math.min(width * 0.4, 28 + labelWidth));
  const area = { left, right: width - 14, top: 12, bottom: height - 44 };
  const x = value => area.left + (value - xDomain[0]) / (xDomain[1] - xDomain[0]) * (area.right - area.left);
  const y = value => area.bottom - (value - yDomain[0]) / (yDomain[1] - yDomain[0]) * (area.bottom - area.top);
  context.fillStyle = '#465875';
  context.strokeStyle = '#e3ebf4';
  context.lineWidth = 1;

  for (const value of yTicks) {
    context.beginPath();
    context.moveTo(area.left, y(value));
    context.lineTo(area.right, y(value));
    context.stroke();
    context.textAlign = 'right';
    context.fillText(yFormat(value), area.left - 7, y(value) + 4);
  }
  context.strokeStyle = '#9badc3';
  context.strokeRect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  context.textAlign = 'center';
  for (const value of xTicks) context.fillText(xFormat(value), x(value), area.bottom + 17);
  context.fillText(xLabel, (area.right + area.left) / 2, height - 7);
  context.save();
  context.translate(13, (area.top + area.bottom) / 2);
  context.rotate(-Math.PI / 2);
  context.fillText(yLabel, 0, 0);
  context.restore();
  context.beginPath();
  context.rect(area.left, area.top, area.right - area.left, area.bottom - area.top);
  context.clip();
  return { context, x, y, area };
}

function path({ context, x, y }, points, color, dashed = false) {
  context.beginPath();
  context.strokeStyle = color;
  context.lineWidth = 2.2;
  context.setLineDash(dashed ? [7, 4] : []);
  let start = true;
  for (const [a, b] of points) {
    if (!Number.isFinite(b)) { start = true; continue; }
    if (start) context.moveTo(x(a), y(b));
    else context.lineTo(x(a), y(b));
    start = false;
  }
  context.stroke();
  context.setLineDash([]);
}

function dots({ context, x, y }, points, color, diamond = false) {
  context.strokeStyle = color;
  context.fillStyle = color;
  context.lineWidth = 1.4;
  for (const [a, b] of points) {
    const px = x(a);
    const py = y(b);
    context.beginPath();
    if (diamond) {
      context.moveTo(px, py - 4.5);
      context.lineTo(px + 4.5, py);
      context.lineTo(px, py + 4.5);
      context.lineTo(px - 4.5, py);
      context.closePath();
      context.stroke();
    } else {
      context.arc(px, py, 3.25, 0, 2 * Math.PI);
      context.fill();
    }
  }
}

function linearTicks(min, max) {
  const rough = Math.max((max - min) / 4, Number.MIN_VALUE);
  const factor = Math.max(10 ** Math.floor(Math.log10(rough)), Number.MIN_VALUE);
  const step = ([1, 2, 2.5, 5, 10].find(n => n * factor >= rough) || 10) * factor;
  const start = Math.floor(min / step);
  const end = Math.ceil(max / step);
  return Array.from({ length: end - start + 1 }, (_, i) => (start + i) * step);
}

function sourcePlot(canvas, curve, observations = [], xDomain = [-1, 1], xLabel = 'x', yLabel = 'y') {
  let min = Infinity, max = -Infinity;
  for (const trace of [curve, observations]) {
    for (const [, value] of trace) {
      if (!Number.isFinite(value)) continue;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
  }
  if (min === Infinity) min = max = 0;
  const magnitude = Math.max(Math.abs(min), Math.abs(max));
  const padding = max === min ? magnitude * 0.05
    : Math.max((max - min) * 0.025, magnitude * (Number.EPSILON * 16));
  const margin = magnitude === 0 ? 1 : Math.max(padding, Number.MIN_VALUE);
  const ticks = linearTicks(min - margin, max + margin);
  const xTicks = Array.from({ length: 5 }, (_, i) => xDomain[0] + i * (xDomain[1] - xDomain[0]) / 4);
  return plot(canvas, xDomain, [ticks[0], ticks.at(-1)], xLabel, yLabel, xTicks, ticks);
}

function shadeGaps({ context, x, area }, regions) {
  for (const [from, to] of regions) {
    const left = x(from);
    const right = x(to);
    context.save();
    context.beginPath();
    context.rect(left, area.top, right - left, area.bottom - area.top);
    context.clip();
    context.fillStyle = '#e5f1ef';
    context.fillRect(left, area.top, right - left, area.bottom - area.top);
    context.strokeStyle = '#c9dfdb';
    context.lineWidth = 1;
    context.beginPath();
    const height = area.bottom - area.top;
    for (let px = left - height; px < right; px += 12) {
      context.moveTo(px, area.bottom);
      context.lineTo(px + height, area.top);
    }
    context.stroke();
    context.restore();
  }
}

function sourceWithin(graph, curve, from, to, color) {
  if (from >= to) return;
  const { context, x, area } = graph;
  context.save();
  context.beginPath();
  context.rect(x(from), area.top, x(to) - x(from), area.bottom - area.top);
  context.clip();
  path(graph, curve, color, true);
  context.restore();
}

// Project just the out-of-range parts of each fitted segment onto the plot frame.
function markClippedFit({context, x, y, area}, curve) {
  context.beginPath();
  let clipped = false;
  for (const [edge, direction] of [[area.top, -1], [area.bottom, 1]]) {
    for (let i = 1; i < curve.length; i++) {
      const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
      const d0 = direction * (y(y0) - edge), d1 = direction * (y(y1) - edge);
      if (!(d0 > 0 || d1 > 0)) continue;
      const cross = x0 + (x1 - x0) * (d0 / (d0 - d1));
      const from = d0 > 0 ? x0 : cross, to = d1 > 0 ? x1 : cross;
      context.moveTo(x(from) - 0.6, edge - direction * 1.5);
      context.lineTo(x(to) + 0.6, edge - direction * 1.5);
      clipped = true;
    }
  }
  context.strokeStyle = '#b62727';
  context.lineWidth = 3;
  context.stroke();
  return clipped;
}
