const rounded = number => Number(number.toFixed(3));
const fmt = (value, unit = '') => value == null ? 'Unspecified' : String(value) + (unit ? ' ' + unit : '');
const norm = value => value.trim().toUpperCase();
const exact = value => BigInt(Math.round(value * 1_000_000));
const percent = 100_000_000n;
const statuses = ['matches', 'unknown', 'incompatible'];
const packageAliases = new Map([['SOT-23', 'SOT23'], ['SOT23-3', 'SOT23'], ['SOT-23-3', 'SOT23'], ['TO-236AB', 'SOT23'],
  ['EIA 0603', '0603'], ['1608 METRIC', '0603'], ['EIA 0805', '0805'], ['2012 METRIC', '0805']]);

function band(value, tolerance) {
  const resistance = exact(value), delta = exact(tolerance);
  return [resistance * (percent - delta), resistance * (percent + delta)];
}
function bandText(bounds) {
  const divisor = 100_000_000_000_000n;
  return bounds.map(value => {
    const fraction = String(value % divisor).padStart(14, '0').replace(/0+$/, '');
    return String(value / divisor) + (fraction ? '.' + fraction : '');
  }).join('–') + ' Ω';
}
function result(id, label, status, required, available, explanation) {
  return { id, label, status, required, available, explanation };
}
function status(pass) { return pass ? 'pass' : 'fail'; }
function valueCheck(id, label, want, evidence, unit, compare, why) {
  return result(id, label, want == null || evidence == null ? 'unknown' : status(compare(want, evidence)),
    fmt(want, unit), fmt(evidence, unit), want == null ? 'The board requirement is missing.' :
      evidence == null ? 'The candidate has no recorded limit.' : why);
}
function identity(id, label, want, evidence) {
  return valueCheck(id, label, want, evidence, '', (a, b) => norm(a) === norm(b), 'The declared identifiers must match.');
}
function pinCheck(board, part) {
  const pads = part.kind === 'resistor' ? ['1', '2'] : ['1', '2', '3'];
  const describe = pins => pads.map(id => id + ': ' + (pins?.[id] ?? '?')).join(' · ');
  const entries = pads.map(id => [board.pins?.[id], part.pins?.[id]]);
  const extra = [board.pins, part.pins].some(pins => Object.keys(pins ?? {}).some(id => !pads.includes(id)));
  const invalidRoles = [board.pins, part.pins].some(pins => {
    const known = Object.values(pins ?? {}).filter(Boolean);
    return part.kind === 'resistor' ? known.some(role => role !== 'passive') :
      known.includes('passive') || new Set(known).size !== known.length;
  });
  const wrong = entries.some(([a, b]) => a && b && a !== b);
  const missing = entries.some(([a, b]) => !a || !b);
  return result('pins', 'Pin roles', extra || wrong || invalidRoles ? 'fail' : missing ? 'unknown' : 'pass',
    describe(board.pins), describe(part.pins), extra ? 'A pad number falls outside the supported pin set.' :
      wrong ? 'The electrical role differs at the same physical pad.' : invalidRoles ? 'The roles do not describe the supported component family.' :
        missing ? 'Every pad needs a role on both the board and the candidate.' : 'Each numbered pad has the expected electrical role.');
}
function footprintCheck(board, part) {
  const match = board.footprint && part.footprints?.some(value => norm(value) === norm(board.footprint));
  return result('footprint', 'Footprint declaration', !board.footprint || !part.footprints?.length ? 'unknown' : status(match),
    fmt(board.footprint), part.footprints?.join(' · ') || 'Unspecified', 'Checks the declared land-pattern identifier.');
}

function currentPower(board, spec) {
  if (spec.full_power_mw == null) return { why: 'The catalog has no full-power rating.' };
  if (board.ambient_min_c == null || board.ambient_max_c == null || board.case_max_c == null) {
    return { upper: spec.full_power_mw, why: 'Supply the ambient range and maximum case temperature to apply the rating.' };
  }
  if (spec.ambient_min_c == null || spec.ambient_max_c == null || spec.case_limit_c == null || spec.full_power_ambient_c == null) {
    return { upper: spec.full_power_mw, why: 'Catalog temperature evidence is incomplete.' };
  }
  if (board.ambient_min_c < spec.ambient_min_c || board.ambient_max_c > spec.ambient_max_c || board.case_max_c >= spec.case_limit_c) {
    return { upper: spec.full_power_mw, why: 'The board temperatures are outside the candidate rating conditions.' };
  }
  if (board.ambient_max_c > spec.full_power_ambient_c) {
    return { upper: spec.full_power_mw, why: 'The full-power rating needs derating at this ambient temperature.' };
  }
  return { value: spec.full_power_mw, upper: spec.full_power_mw,
    why: 'Full power applies at or below ' + fmt(spec.full_power_ambient_c, '°C ambient') + ' with case temperature below ' + fmt(spec.case_limit_c, '°C') + '.' };
}

function resistorChecks(board, part) {
  const spec = part.specs;
  const want = board.resistance_ohm == null || board.tolerance_pct == null ? null : band(board.resistance_ohm, board.tolerance_pct);
  const offers = spec.resistance_ohm == null || spec.tolerance_pct == null ? null : band(spec.resistance_ohm, spec.tolerance_pct);
  const items = [result('resistance', 'Initial resistance window', !want || !offers ? 'unknown' :
    status(offers[0] >= want[0] && offers[1] <= want[1]), want ? bandText(want) : 'Unspecified',
  offers ? bandText(offers) : 'Unspecified', 'The entire candidate tolerance interval must fit inside the board interval.')];
  if (board.tcr_ppm_c !== null) items.push(valueCheck('tcr', 'Temperature coefficient', board.tcr_ppm_c,
    spec.tcr_ppm_c, 'ppm/°C', (a, b) => b <= a, 'Compares the maximum absolute coefficient separately from initial tolerance.'));
  const ambientFail = (board.ambient_min_c != null && spec.ambient_min_c != null && board.ambient_min_c < spec.ambient_min_c) ||
    (board.ambient_max_c != null && spec.ambient_max_c != null && board.ambient_max_c > spec.ambient_max_c);
  const ambientKnown = [board.ambient_min_c, board.ambient_max_c, spec.ambient_min_c, spec.ambient_max_c].every(value => value != null);
  items.push(result('ambient', 'Ambient range', ambientFail ? 'fail' : ambientKnown ? 'pass' : 'unknown',
    fmt(board.ambient_min_c) + ' to ' + fmt(board.ambient_max_c, '°C'),
    fmt(spec.ambient_min_c) + ' to ' + fmt(spec.ambient_max_c, '°C'), 'Both range endpoints must be supported.'));
  items.push(valueCheck('case', 'Case-temperature ceiling', board.case_max_c, spec.case_limit_c, '°C',
    (a, b) => a < b, 'The declared worst-case temperature must stay below the category ceiling.'));
  const power = currentPower(board, spec);
  const powerFails = board.power_mw != null && power.upper != null && board.power_mw > power.upper;
  items.push(result('power', 'Continuous dissipation', powerFails ? 'fail' : board.power_mw == null || power.value == null ? 'unknown' : 'pass',
    fmt(board.power_mw, 'mW'), power.value == null ? 'No applicable rating' : fmt(power.value, 'mW'),
    powerFails ? 'The board exceeds the candidate’s recorded full-power ceiling.' : power.why));

  const v = board.voltage_v;
  const hasWorkingLimit = power.value != null && spec.resistance_ohm != null && spec.element_max_v != null;
  const aboveElement = v != null && spec.element_max_v != null && v > spec.element_max_v;
  const abovePower = v != null && hasWorkingLimit && exact(v) ** 2n * 1000n > exact(power.value) * exact(spec.resistance_ohm);
  const voltage = hasWorkingLimit ? Math.min(spec.element_max_v, Math.sqrt(power.value / 1000 * spec.resistance_ohm)) : null;
  items.push(result('voltage', 'Continuous working voltage',
    aboveElement || abovePower ? 'fail' : v == null || !hasWorkingLimit ? 'unknown' : 'pass',
    fmt(v, 'V'), voltage == null ? 'No applicable continuous limit' : '≈ ' + fmt(rounded(voltage), 'V'),
    aboveElement ? 'The board exceeds the limiting element voltage.' : hasWorkingLimit ?
      'Uses the lower of the element limit and √(applicable watts × nominal resistance).' : 'A voltage verdict needs the element limit and an applicable continuous power rating.'));
  return items;
}

function conditionedVoltage(id, label, value, junction, evidence, comparable) {
  const applicable = comparable && evidence && junction != null && junction === evidence.at_junction_c;
  return result(id, label, value == null || !applicable ? 'unknown' : status(value < evidence.max_v),
    fmt(value, 'V') + ' at ' + fmt(junction, '°C junction'),
    evidence ? fmt(evidence.max_v, 'V') + ' at ' + fmt(evidence.at_junction_c, '°C junction') : 'No rating',
    !comparable ? 'The absolute magnitude does not qualify a replacement with a different or unknown channel.' :
      applicable ? 'Compares the stated stress against the datasheet ceiling at the same junction point.' :
      'This recorded stress ceiling requires a matching worst-case junction point.');
}
function mosfetChecks(board, part) {
  const m = part.specs;
  const name = value => value ? value.toUpperCase() + '-channel' : null;
  const items = [identity('channel', 'Channel polarity', name(board.channel), name(m.channel))];
  const tooCold = m.junction_min_c != null && [board.junction_min_c, board.junction_c]
    .some(value => value != null && value < m.junction_min_c);
  const tooHot = m.junction_max_c != null && [board.junction_max_c, board.junction_c]
    .some(value => value != null && value >= m.junction_max_c);
  const junctionFail = tooCold || tooHot;
  const junctionKnown = [board.junction_min_c, board.junction_max_c, m.junction_min_c, m.junction_max_c]
    .every(value => value != null);
  items.push(result('junction', 'Junction temperature', junctionFail ? 'fail' : junctionKnown ? 'pass' : 'unknown',
    fmt(board.junction_min_c) + ' to ' + fmt(board.junction_max_c, '°C'),
    fmt(m.junction_min_c) + ' to ' + fmt(m.junction_max_c, '°C'),
    tooCold ? 'A declared junction value is below the candidate minimum.' : tooHot ?
      'A declared junction value reaches or exceeds the candidate ceiling.' :
      'Both operating endpoints must be known. The maximum must stay below the candidate ceiling.'));
  const comparable = board.channel && board.channel === m.channel;
  items.push(conditionedVoltage('drain', 'Drain-source stress ceiling', board.drain_voltage_v, board.junction_max_c, m.drain, comparable),
    conditionedVoltage('gate', 'Gate-source stress ceiling', board.gate_peak_v, board.junction_max_c, m.gate, comparable));
  const continuous = comparable ? m.current.find(point => point.gate_v === board.gate_drive_v && point.ambient_c === board.ambient_c &&
    point.mounting === board.mounting) : undefined;
  items.push(result('current', 'Continuous drain-current ceiling', !continuous || board.load_ma == null ? 'unknown' : status(board.load_ma < continuous.max_ma),
    fmt(board.load_ma, 'mA') + ' · ' + fmt(board.gate_drive_v, 'V drive') + ' · ' + fmt(board.ambient_c, '°C ambient'),
    continuous ? fmt(continuous.max_ma, 'mA') + ' · ' + continuous.mounting : 'No matching current row',
    continuous ? 'Compares the ambient, gate drive and mounting profile recorded for the ceiling.' :
      'The current row must match channel, gate drive, ambient temperature and mounting profile.'));
  const worstPoint = board.junction_c === board.junction_max_c;
  const match = comparable && worstPoint ? m.on_resistance.find(point => point.gate_v === board.gate_drive_v &&
    point.load_ma === board.load_ma && point.junction_c === board.junction_c) : undefined;
  items.push(result('on-resistance', 'Guaranteed on-resistance', !match || board.rds_max_ohm == null ? 'unknown' :
    status(match.max_ohm <= board.rds_max_ohm), fmt(board.rds_max_ohm, 'Ω') + ' at ' + fmt(board.gate_drive_v, 'V') +
    ' / ' + fmt(board.load_ma, 'mA') + ' / ' + fmt(board.junction_c, '°C'),
  match ? fmt(match.max_ohm, 'Ω maximum') : 'No matching maximum', !worstPoint ?
    'The documented on-resistance point needs to cover the declared maximum junction temperature.' :
    'Requires a guaranteed maximum at matching gate drive, current, junction temperature and channel.'));
  return items;
}

export function evaluate(board, part) {
  const packageKey = value => packageAliases.get(norm(value)) ?? norm(value);
  const checks = [identity('kind', 'Component family', board.kind, part.kind), valueCheck('package', 'Package designation',
    board.package, part.package, '', (a, b) => packageKey(a) === packageKey(b), 'The declared package or a documented alias must match.'),
    footprintCheck(board, part), pinCheck(board, part),
    result('source', 'Datasheet evidence', part.source ? 'pass' : 'unknown', 'Identifiable source',
      part.source ? part.source.note : 'No source supplied', part.source ? 'A supplier or manufacturer reference is recorded.' :
        'Supply a datasheet link and a table or test-condition note.')];
  if (board.kind === part.kind) {
    checks.push(...(part.kind === 'resistor' ? resistorChecks(board, part) : mosfetChecks(board, part)));
  }
  const verdict = checks.some(row => row.status === 'fail') ? 'incompatible' :
    checks.some(row => row.status === 'unknown') ? 'unknown' : 'matches';
  return { verdict, checks, part };
}

export function rank(board, catalog) {
  return catalog.map(part => evaluate(board, part)).sort((a, b) => statuses.indexOf(a.verdict) - statuses.indexOf(b.verdict) ||
    a.part.mpn.localeCompare(b.part.mpn) || a.part.id.localeCompare(b.part.id));
}
