'use strict';

function parseSeriesCsv(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const fields = line => line.split(',').map(field => field.trim().replace(/^"([^"]*)"$/, '$1'));
  const header = fields(lines[0]).map(field => field.toLowerCase());
  if (header.length !== 2 || header[0] !== 'date' || header[1] !== 'value') {
    throw new Error('Use a two-column CSV with the header date,value.');
  }
  if (lines.length < 22) throw new Error('Include at least 21 observations so the series can be split into training and test.');

  const times = [];
  const values = [];
  let cadence;
  for (let i = 1; i < lines.length; i++) {
    const row = fields(lines[i]);
    const [date, value] = row;
    const stamp = date.replace(' ', 'T').replace(/Z$/, '');
    const supported = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2})?)?$/.test(stamp);
    const iso = stamp.length === 10 ? `${stamp}T00:00:00Z` : `${stamp}Z`;
    const time = supported ? Date.parse(iso) : NaN;
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, stamp.length) !== stamp) {
      throw new Error(`Check the date on CSV line ${i + 1}. Use YYYY-MM-DD or YYYY-MM-DDTHH:MM.`);
    }
    if (row.length !== 2 || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) || !Number.isFinite(Number(value))) {
      throw new Error(`CSV line ${i + 1} needs one numeric value.`);
    }
    if (i > 1) {
      const interval = time - times.at(-1);
      if (interval <= 0 || (cadence !== undefined && interval !== cadence)) {
        throw new Error(`Check the timestamp on CSV line ${i + 1}. Use increasing dates with no duplicates or gaps and a constant interval.`);
      }
      cadence = interval;
    }
    times.push(time);
    values.push(Number(value));
  }
  return { times, values, cadence };
}

if (typeof module !== 'undefined') module.exports = { parseSeriesCsv };
