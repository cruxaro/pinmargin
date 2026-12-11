export const maxBytes = 1_000_000;
export const maxBom = 600;
export const maxCatalog = 320;

export function requireValue(test, message) { if (!test) throw new Error(message); }
const own = (obj, name) => Object.hasOwn(obj, name);
const knownKinds = ['resistor', 'mosfet'];
const roles = ['passive', 'gate', 'source', 'drain'];
const identifiers = /^(?:[A-Za-z0-9][A-Za-z0-9_./:+-]*)$/;

function bounded(source, label) {
  requireValue(typeof source === 'string' && source.length <= maxBytes && new TextEncoder().encode(source).length <= maxBytes,
    label + ' can contain up to 1 MB.');
  return source.replace(/^\uFEFF/, '');
}

function str(value, label, limit = 100, optional = true) {
  if (value === undefined || value === null || value === '') {
    requireValue(optional, label + ' is required.');
    return null;
  }
  requireValue(typeof value === 'string' && value.length <= limit && !/[\x00-\x1f\x7f]/.test(value) && value.trim(),
    'Invalid ' + label + '.');
  return value.trim();
}
function id(value, label, optional = true) {
  const result = str(value, label, 100, optional);
  requireValue(!result || identifiers.test(result), 'Invalid ' + label + ' identifier.');
  return result;
}
function choice(value, values, label, optional = true) {
  if (value === undefined || value === null || value === '') {
    requireValue(optional, label + ' is required.');
    return null;
  }
  requireValue(values.includes(value), 'Unsupported ' + label + '.');
  return value;
}
function numeric(value, label, range, optional = true) {
  if (value === undefined || value === null || value === '') {
    requireValue(optional, label + ' is required.');
    return null;
  }
  const spelling = String(value);
  requireValue(['number', 'string'].includes(typeof value) && /^-?(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(spelling),
    label + ' needs a decimal with up to six fractional digits.');
  const number = Number(spelling);
  requireValue(Number.isFinite(number) && number >= range[0] && number <= range[1], label + ' is outside the supported range.');
  return number;
}
function object(value, label) {
  requireValue(value && typeof value === 'object' && !Array.isArray(value), label + ' must be an object.');
  return value;
}
function only(value, keys, label) {
  requireValue(Object.keys(value).every(key => keys.includes(key)), label + ' has an unsupported field.');
}
function array(value, max, label) {
  requireValue(Array.isArray(value) && value.length <= max, label + ' must have at most ' + max + ' entries.');
  return value;
}

export const commonFields = [
  ['kind', 'Component family'], ['package', 'Package'], ['footprint', 'Board footprint'], ['pins', 'Pad roles'],
];
export const resistorFields = [
  ['resistance_ohm', 'Resistance (Ω)', [.000001, 100_000_000]], ['tolerance_pct', 'Initial tolerance (±%)', [0, 50]],
  ['tcr_ppm_c', 'Maximum TCR (ppm/°C)', [0, 10_000]], ['ambient_min_c', 'Minimum ambient (°C)', [-100, 300]],
  ['ambient_max_c', 'Maximum ambient (°C)', [-100, 300]], ['case_max_c', 'Maximum case (°C)', [-100, 300]],
  ['voltage_v', 'Continuous voltage (V)', [0, 10_000]], ['power_mw', 'Continuous dissipation (mW)', [0, 1_000_000]],
];
export const mosfetFields = [
  ['channel', 'Channel polarity'], ['drain_voltage_v', 'Peak drain-source voltage magnitude (V)', [0, 10_000]],
  ['gate_peak_v', 'Peak gate-source voltage magnitude (V)', [0, 500]], ['gate_drive_v', 'Gate drive magnitude (V)', [.000001, 500]],
  ['load_ma', 'Continuous drain current magnitude (mA)', [.000001, 100_000]], ['rds_max_ohm', 'Maximum on-resistance (Ω)', [.000001, 1000]],
  ['junction_c', 'On-resistance junction test point (°C)', [-100, 300]],
  ['junction_min_c', 'Minimum operating junction (°C)', [-100, 300]], ['junction_max_c', 'Maximum operating junction (°C)', [-100, 300]],
  ['ambient_c', 'Ambient for current check (°C)', [-100, 300]], ['mounting', 'Current-rating mounting profile'],
];
const fields = [...resistorFields, ...mosfetFields];
const knownHeaders = new Set(['reference', 'quantity', 'original_mpn', 'value', 'note', ...commonFields.map(row => row[0]), ...fields.map(row => row[0])]);
const aliases = { ref: 'reference', references: 'reference', designator: 'reference', designators: 'reference',
  qty: 'quantity', mpn: 'original_mpn', manufacturer_part_number: 'original_mpn', mounted_part: 'original_mpn' };

export function pins(value, label = 'Pad roles') {
  if (value === undefined || value === null || value === '') return null;
  const result = {};
  const entries = typeof value === 'string' ? value.split(';').map(piece => piece.trim().split(':')) : Object.entries(object(value, label));
  requireValue(entries.length <= 12, 'Too many ' + label.toLowerCase() + '.');
  for (const entry of entries) {
    requireValue(entry.length === 2 && /^[1-9][0-9]?$/.test(entry[0]) && !own(result, entry[0]), 'Invalid or duplicate pad in ' + label.toLowerCase() + '.');
    result[entry[0]] = choice(entry[1] === '?' ? null : entry[1], roles, label.toLowerCase());
  }
  return result;
}

export function boardRow(input) {
  const result = {
    reference: str(input.reference, 'Reference', 120, false),
    quantity: numeric(input.quantity, 'Quantity', [1, 100_000]),
    original_mpn: str(input.original_mpn, 'Original MPN'),
    value: str(input.value, 'BOM value'),
    note: str(input.note, 'Design note', 180),
    kind: choice(input.kind, knownKinds, 'component family'),
    package: str(input.package, 'Package'),
    footprint: str(input.footprint, 'Footprint'),
    pins: pins(input.pins),
    channel: choice(input.channel, ['n', 'p'], 'channel polarity'),
    mounting: id(input.mounting, 'Mounting profile'),
  };
  requireValue(result.quantity === null || Number.isInteger(result.quantity), 'Quantity must be a whole number.');
  for (const [name, label, range] of fields) if (range) result[name] = numeric(input[name], label, range);
  requireValue(result.ambient_min_c === null || result.ambient_max_c === null || result.ambient_min_c <= result.ambient_max_c,
    'Minimum ambient must be at or below maximum ambient.');
  requireValue(result.junction_min_c === null || result.junction_max_c === null || result.junction_min_c <= result.junction_max_c,
    'Minimum operating junction must be at or below maximum operating junction.');
  requireValue(result.junction_c === null || ((result.junction_min_c === null || result.junction_c >= result.junction_min_c) &&
    (result.junction_max_c === null || result.junction_c <= result.junction_max_c)),
    'The junction test point must be within the declared operating range.');
  requireValue(result.gate_peak_v === null || result.gate_drive_v === null || result.gate_peak_v >= result.gate_drive_v,
    'Peak gate voltage must be at least the gate drive.');
  return result;
}

function csv(source) {
  const input = bounded(source, 'BOM files');
  const rows = [];
  let row = [], cell = '', quoted = false, closed = false;
  function field() {
    requireValue(row.length < 100, 'BOM has too many columns.');
    row.push(cell.trim()); cell = ''; closed = false;
  }
  function line() {
    field();
    if (row.some(Boolean)) {
      requireValue(rows.length <= maxBom, 'BOM can contain at most 600 rows.');
      rows.push(row);
    }
    row = [];
  }
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (input[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (ch === ',') field();
    else if (ch === '\r' || ch === '\n') {
      line();
      if (ch === '\r' && input[i + 1] === '\n') i++;
    } else if (closed) throw new Error('Unexpected text after a quoted BOM field.');
    else if (ch === '"') {
      requireValue(!cell, 'A quoted BOM field must start with a quote.');
      quoted = true;
    } else cell += ch;
    requireValue(cell.length <= 600, 'A BOM field exceeds 600 characters.');
  }
  requireValue(!quoted, 'BOM contains an unclosed quote.');
  if (row.length || cell || closed) line();
  return rows;
}

export function readBom(source) {
  const [head, ...rows] = csv(source);
  requireValue(head && rows.length, 'A BOM requires a header and at least one row.');
  const headers = head.map(raw => {
    const normalized = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return own(aliases, normalized) ? aliases[normalized] : normalized;
  });
  const recognized = headers.filter(name => knownHeaders.has(name));
  requireValue(recognized.includes('reference') && new Set(recognized).size === recognized.length, 'A BOM needs a reference column and unique recognized headers.');
  const references = new Set();
  return rows.map((row, i) => {
    requireValue(row.length === headers.length, 'BOM row ' + (i + 2) + ' has the wrong field count.');
    try {
      const result = boardRow(Object.fromEntries(headers.map((name, col) => [name, row[col]])));
      const designators = result.reference.split(/[ ,]+/).filter(Boolean).map(value => value.toUpperCase());
      requireValue(designators.length > 0, 'Reference needs at least one designator.');
      for (const designator of designators) {
        requireValue(!references.has(designator), 'Repeated designator ' + designator + '.');
        references.add(designator);
      }
      return result;
    } catch (error) { throw new Error('BOM row ' + (i + 2) + ' — ' + error.message); }
  });
}

function sourceLink(value, label) {
  const raw = str(value, label, 480, false);
  let url;
  try { url = new URL(raw); } catch { throw new Error('Invalid ' + label + ' URL.'); }
  requireValue(url.protocol === 'https:' && !url.username && !url.password, label + ' requires HTTPS without credentials.');
  return url.href;
}

const partRanges = {
  resistance_ohm: [.000001, 100_000_000], tolerance_pct: [0, 50], tcr_ppm_c: [0, 10_000],
  ambient_min_c: [-100, 300], ambient_max_c: [-100, 300], case_limit_c: [-100, 300],
  element_max_v: [.000001, 10_000], full_power_mw: [.000001, 1_000_000], full_power_ambient_c: [-100, 300],
  junction_min_c: [-100, 300], junction_max_c: [-100, 300],
};
const resistorSpec = ['resistance_ohm', 'tolerance_pct', 'tcr_ppm_c', 'ambient_min_c', 'ambient_max_c',
  'case_limit_c', 'element_max_v', 'full_power_mw', 'full_power_ambient_c'];
const mosfetSpec = ['channel', 'junction_min_c', 'junction_max_c', 'drain', 'gate', 'current', 'on_resistance'];
const pointFormats = {
  drain: { max_v: [0, 10_000], at_junction_c: [-100, 300] },
  gate: { max_v: [0, 500], at_junction_c: [-100, 300] },
  current: { gate_v: [0, 500], ambient_c: [-100, 300], mounting: null, max_ma: [.000001, 100_000] },
  on_resistance: { gate_v: [0, 500], load_ma: [.000001, 100_000], junction_c: [-100, 300], max_ohm: [.000001, 1000] },
};
function point(value, label) {
  const input = object(value, label);
  const spec = pointFormats[label];
  only(input, Object.keys(spec), label);
  return Object.fromEntries(Object.entries(spec).map(([name, range]) => [name, range ?
    numeric(input[name], label + ' ' + name, range, false) : id(input[name], name, false)]));
}
function points(input, label, ceiling) {
  const found = new Set();
  return array(input ?? [], 24, label).map(row => {
    const item = point(row, label);
    const context = JSON.stringify(Object.entries(item).filter(([key]) => key !== ceiling));
    requireValue(!found.has(context), 'Duplicate ' + label + ' conditions.');
    found.add(context);
    return item;
  });
}
function part(input) {
  const row = object(input, 'Catalog part');
  only(row, ['id', 'mpn', 'manufacturer', 'kind', 'package', 'footprints', 'pins', 'source', 'specs'], 'Catalog part');
  const kind = choice(row.kind, knownKinds, 'component family', false);
  const src = row.source == null ? null : object(row.source, 'Evidence source');
  if (src) only(src, ['datasheet', 'product', 'note'], 'Evidence source');
  const evidence = src && { datasheet: sourceLink(src.datasheet, 'Datasheet'), product: src.product ? sourceLink(src.product, 'Product page') : null,
    note: str(src.note, 'Evidence note', 240, false) };
  const footprints = row.footprints == null ? null : array(row.footprints, 16, 'Footprints').map(value => str(value, 'Footprint', 100, false));
  const raw = object(row.specs ?? {}, 'Part specifications');
  only(raw, kind === 'resistor' ? resistorSpec : mosfetSpec, 'Part specifications');
  const specs = Object.fromEntries(Object.entries(raw).map(([name, value]) => [name,
    partRanges[name] ? numeric(value, name, partRanges[name]) : value]));
  if (kind === 'mosfet') {
    specs.channel = choice(raw.channel, ['n', 'p'], 'channel polarity');
    specs.drain = raw.drain == null ? null : point(raw.drain, 'drain');
    specs.gate = raw.gate == null ? null : point(raw.gate, 'gate');
    specs.current = points(raw.current, 'current', 'max_ma');
    specs.on_resistance = points(raw.on_resistance, 'on_resistance', 'max_ohm');
    requireValue(specs.junction_min_c == null || specs.junction_max_c == null || specs.junction_min_c <= specs.junction_max_c,
      'Part junction range is reversed.');
  } else {
    requireValue(specs.ambient_min_c == null || specs.ambient_max_c == null || specs.ambient_min_c <= specs.ambient_max_c,
      'Part ambient range is reversed.');
  }
  return {
    id: id(row.id, 'Catalog ID', false), mpn: str(row.mpn, 'MPN', 100, false), manufacturer: str(row.manufacturer, 'Manufacturer'),
    kind, package: str(row.package, 'Package'), footprints, pins: pins(row.pins), source: evidence, specs,
  };
}
export function readCatalog(source) {
  const raw = bounded(source, 'Catalog files');
  let doc;
  try { doc = JSON.parse(raw); } catch { throw new Error('The catalog is not valid JSON.'); }
  object(doc, 'Catalog');
  only(doc, ['version', 'parts'], 'Catalog');
  requireValue(doc.version === 1, 'Expected version 1 catalog JSON.');
  const found = new Set();
  return array(doc.parts, maxCatalog, 'Catalog').map((row, index) => {
    try {
      const item = part(row);
      requireValue(!found.has(item.id.toUpperCase()), 'Duplicate catalog ID ' + item.id + '.');
      found.add(item.id.toUpperCase());
      return item;
    } catch (error) { throw new Error('Catalog row ' + (index + 1) + ' — ' + error.message); }
  });
}

export function mergeCatalog(builtin, custom) {
  const ids = new Set(builtin.map(row => row.id.toUpperCase()));
  requireValue(custom.every(row => !ids.has(row.id.toUpperCase())), 'An imported ID duplicates a curated catalog entry.');
  return [...builtin, ...custom];
}
