'use strict';

const maxPreviewEvents = 30;

const eventWaveforms = {
  heartbeat: {
    type: 'pulse', name: 'Heartbeat',
    description: 'A small P wave precedes the sharp QRS complex and a broader T wave. The QRS width is limited to 42% of each pulse.',
    defaults: { rate: 72, activePercent: 48, variation: 10, amplitude: 2, qrsMs: 80 },
  },
  blink: {
    type: 'pulse', name: 'Eye blink',
    description: 'Each blink rises quickly and recovers slowly. A paired blink shortens one gap and adds that time to the next.',
    defaults: { rate: 18, activePercent: 9, variation: 30, amplitude: 1.5, pairPercent: 15 },
  },
  muscle: {
    type: 'burst', name: 'Diaphragm muscle',
    description: 'A smooth activation envelope shapes fast, irregular oscillations during each burst. The signal returns to zero between bursts.',
    defaults: { rate: 15, activePercent: 40, variation: 10, amplitude: 1, carrierHz: 32 },
  },
  vibration: {
    type: 'burst', name: 'Regular vibration',
    description: 'The same burst envelope shapes a regular, single-frequency vibration.',
    defaults: { rate: 15, activePercent: 40, variation: 10, amplitude: 1, carrierHz: 32 },
  },
};

// Label, minimum, maximum and increment for the shared source editor.
const eventParameters = {
  rate: ['Events per minute', 3, 240, 1],
  activePercent: ['Active time (%)', 5, 90, 1],
  variation: ['Timing variation (±%)', 0, 50, 1],
  amplitude: ['Amplitude', 0, 20, 0.1],
  qrsMs: ['QRS width (ms)', 20, 160, 5],
  pairPercent: ['Paired blink chance (%)', 0, 100, 1],
  carrierHz: ['Carrier frequency (Hz)', 2, 80, 1],
};

function createEventSources(randomSequence) {
  const seconds = 10;
  const cache = new WeakMap();

  function preset(type, shape = type === 'pulse' ? 'heartbeat' : 'muscle') {
    const spec = eventWaveforms[shape];
    if (!spec || spec.type !== type) throw new Error('Choose a waveform from this source family.');
    return { type, shape, seed: 23, ...spec.defaults };
  }

  function realization(source) {
    const saved = cache.get(source);
    if (saved && saved.keys.every(key => saved.settings[key] === source[key])) return saved.events;
    const spec = eventWaveforms[source.shape];
    if (!spec || spec.type !== source.type) throw new Error('Choose a waveform from this source family.');
    for (const key of Object.keys(spec.defaults)) {
      const [label, min, max] = eventParameters[key];
      if (!Number.isFinite(source[key]) || source[key] < min || source[key] > max) {
        throw new Error(label + ' must be between ' + min + ' and ' + max + '.');
      }
    }
    if (!Number.isInteger(source.seed) || source.seed < 0 || source.seed > 999999) {
      throw new Error('Choose a source seed between 0 and 999999.');
    }
    // Changing the carrier keeps the same event onsets, durations and pauses.
    const timing = randomSequence(source.seed);
    const pairs = randomSequence(source.seed ^ 0x7d42a913);
    const carrier = randomSequence(source.seed ^ 0x39b82507);
    const vary = mean => mean * (1 + (2 * timing() - 1) * source.variation / 100);
    const cycle = 60 / source.rate;
    const active = cycle * source.activePercent / 100;
    const quiet = cycle - active;
    const events = [];
    let start = vary(quiet) / 2;
    let deferredQuiet = 0;
    while (start < seconds || events.length < maxPreviewEvents) {
      const duration = vary(active);
      const end = start + duration;
      let gap = vary(quiet);
      if (deferredQuiet) {
        gap += deferredQuiet;
        deferredQuiet = 0;
      } else if (source.shape === 'blink' && pairs() * 100 < source.pairPercent) {
        deferredQuiet = 0.82 * gap;
        gap -= deferredQuiet;
      }
      const tones = source.shape === 'muscle' ? Array.from({ length: 8 }, () => ({
        hz: source.carrierHz * (0.55 + 0.9 * carrier()), phase: 2 * Math.PI * carrier(),
      })) : [];
      events.push({ start, end, gap, tones });
      start = end + gap;
    }
    cache.set(source, { settings: { ...source }, keys: Object.keys(source), events });
    return events;
  }

  function gaussian(u, center, width) {
    return Math.exp(-0.5 * ((u - center) / width) ** 2);
  }

  function sample(source, event, time) {
    if (time <= event.start || time >= event.end) return 0;
    const elapsed = time - event.start;
    const duration = event.end - event.start;
    const u = elapsed / duration;
    if (source.shape === 'heartbeat') {
      const width = Math.min(0.42, source.qrsMs / (1000 * duration));
      const qrs = -0.19 * gaussian(u, 0.43 - 0.26 * width, 0.09 * width)
        + gaussian(u, 0.43, 0.13 * width) - 0.28 * gaussian(u, 0.43 + 0.29 * width, 0.10 * width);
      const taper = Math.min(1, u / 0.04, (1 - u) / 0.04);
      return source.amplitude * taper * (0.14 * gaussian(u, 0.16, 0.043) + qrs + 0.25 * gaussian(u, 0.73, 0.083));
    }
    if (source.shape === 'blink') {
      const peak = 0.28;
      const shape = u < peak ? 1 - Math.cos(Math.PI * u / peak) : 1 + Math.cos(Math.PI * (u - peak) / (1 - peak));
      return source.amplitude * shape / 2;
    }
    const envelope = 4 * u * (1 - u);
    const signal = source.shape === 'vibration' ? Math.sin(2 * Math.PI * source.carrierHz * elapsed)
      : event.tones.reduce((sum, tone) => sum + Math.sin(2 * Math.PI * tone.hz * elapsed + tone.phase), 0)
          / Math.sqrt(event.tones.length);
    return source.amplitude * envelope * signal;
  }

  function value(source, time) {
    const event = realization(source).find(e => time >= e.start && time < e.end);
    return event ? sample(source, event, time) : 0;
  }

  function preview(source, window = 'recording') {
    const events = realization(source);
    let end = seconds;
    if (window !== 'recording') {
      const count = window === 'one' ? 1 : window === 'three' ? 3 : window;
      if (!Number.isInteger(count) || count < 1 || count > maxPreviewEvents) {
        throw new Error('Enter a whole number from 1 to ' + maxPreviewEvents + '.');
      }
      const last = events[count - 1];
      end = last.end + last.gap / 2;
    }
    const points = [[0, 0]];
    const intervals = [];
    for (const event of events) {
      if (event.start >= end) break;
      intervals.push({ start: event.start, end: event.end });
      const stop = Math.min(event.end, end);
      const span = stop - event.start;
      const steps = source.type === 'pulse' ? 200 : Math.max(100, Math.ceil(12 * 1.45 * source.carrierHz * span));
      for (let i = 0; i <= steps; i++) {
        const time = i === steps ? stop : event.start + span * i / steps;
        points.push([time, sample(source, event, time)]);
      }
    }
    if (points.at(-1)[0] < end) points.push([end, 0]);
    return { points, end, intervals };
  }

  return { seconds, preset, value, preview };
}

if (typeof module !== 'undefined') module.exports = { createEventSources };
