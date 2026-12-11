import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { evaluate, rank } from '../public/checks.js';
import { boardRow, maxBytes, mergeCatalog, readBom, readCatalog } from '../public/input.js';

const fixture = name => readFileSync(new URL('../examples/' + name, import.meta.url), 'utf8');
const [switchBoard, divider, logic, hot] = readBom(fixture('board.csv'));
const catalog = readCatalog(fixture('catalog.json'));
const get = mpn => catalog.find(part => part.mpn === mpn);
const condition = (report, id) => report.checks.find(row => row.id === id);

test('published 10 V, 100 mA, 25 °C MOSFET point matches independent expectations', () => {
  const part = get('BSS138AK-Q');
  const report = evaluate(switchBoard, part);
  assert.equal(part.source.datasheet, 'https://assets.nexperia.com/documents/data-sheet/BSS138AK-Q.pdf');
  assert.equal(report.verdict, 'matches');
  assert.equal(condition(report, 'on-resistance').available, '3 Ω maximum');
  assert.equal(condition(report, 'current').available, '250 mA · nexperia-fr4-drain-1cm2');
  assert.ok(report.checks.every(row => row.status === 'pass'));
  assert.equal(evaluate(switchBoard, get('2N7002AK-Q')).verdict, 'matches');
  assert.equal(condition(evaluate({ ...switchBoard, package: 'SOT-23' }, part), 'package').status, 'pass');
  assert.equal(condition(evaluate({ ...switchBoard, package: 'SOT-23-5' }, part), 'package').status, 'fail');
});

test('the same land pattern and pin numbers do not make opposite-channel MOSFETs compatible', () => {
  const report = evaluate(switchBoard, get('BSS84AK'));
  assert.equal(report.verdict, 'incompatible');
  for (const id of ['package', 'footprint', 'pins']) assert.equal(condition(report, id).status, 'pass');
  assert.equal(condition(report, 'channel').status, 'fail');
  assert.equal(condition(report, 'on-resistance').status, 'unknown');
});

test('absent test conditions, mounting and worst-case junction do not extrapolate MOSFET evidence', () => {
  const candidate = get('BSS138AK-Q');
  const at33 = evaluate(logic, candidate);
  assert.equal(at33.verdict, 'unknown');
  assert.equal(condition(at33, 'on-resistance').status, 'unknown');
  assert.equal(condition(at33, 'current').status, 'unknown');
  const tested = evaluate(boardRow({ ...logic, gate_drive_v: 4.5, gate_peak_v: 5, rds_max_ohm: 3.9 }), candidate);
  assert.equal(condition(tested, 'on-resistance').status, 'pass');
  assert.equal(condition(tested, 'on-resistance').available, '3.9 Ω maximum');
  assert.equal(condition(tested, 'current').status, 'unknown');
  const hotter = evaluate(boardRow({ ...switchBoard, junction_max_c: 80 }), candidate);
  assert.equal(condition(hotter, 'junction').status, 'pass');
  assert.equal(condition(hotter, 'on-resistance').status, 'unknown');
  const otherBoard = evaluate(boardRow({ ...switchBoard, mounting: 'tiny-pad' }), candidate);
  assert.equal(condition(otherBoard, 'current').status, 'unknown');
  const rating = evaluate(boardRow({ ...switchBoard, drain_voltage_v: 60 }), candidate);
  assert.equal(condition(rating, 'drain').status, 'fail');
});

test('junction range needs an explicit cold endpoint distinct from the characterization point', () => {
  const candidate = get('BSS138AK-Q');
  const unknown = evaluate(boardRow({ ...switchBoard, junction_min_c: '' }), candidate);
  assert.equal(condition(unknown, 'junction').status, 'unknown');
  assert.equal(condition(unknown, 'on-resistance').status, 'pass');
  assert.equal(unknown.verdict, 'unknown');

  const cold = evaluate(boardRow({ ...switchBoard, junction_min_c: -56 }), candidate);
  assert.equal(condition(cold, 'junction').status, 'fail');
  assert.equal(condition(cold, 'junction').required, '-56 to 25 °C');
  assert.equal(cold.verdict, 'incompatible');
  assert.equal(condition(evaluate(boardRow({ ...switchBoard, junction_min_c: -55 }), candidate), 'junction').status, 'pass');
  assert.throws(() => boardRow({ ...switchBoard, junction_min_c: 26 }), /Minimum operating junction/);
  assert.throws(() => boardRow({ ...switchBoard, junction_min_c: 0, junction_c: -1 }), /test point must be within/);
});

test('three real resistors separate tolerance from package and footprint failures', () => {
  const tighter = evaluate(divider, get('ERJ3RBD1002V'));
  assert.equal(tighter.verdict, 'matches');
  assert.equal(condition(tighter, 'resistance').required, '9900–10100 Ω');
  assert.equal(condition(tighter, 'resistance').available, '9950–10050 Ω');
  const loose = evaluate(divider, get('ERJ3GEYJ103V'));
  assert.equal(condition(loose, 'resistance').available, '9500–10500 Ω');
  assert.equal(condition(loose, 'resistance').status, 'fail');
  assert.equal(condition(loose, 'footprint').status, 'pass');
  const larger = evaluate(divider, get('ERJ6ENF1002V'));
  assert.equal(condition(larger, 'resistance').status, 'pass');
  assert.deepEqual(larger.checks.filter(row => row.status === 'fail').map(row => row.id), ['package', 'footprint']);
  assert.deepEqual(rank(divider, catalog).slice(0, 2).map(row => row.part.mpn), ['ERJ3EKF1002V', 'ERJ3RBD1002V']);
});

test('exact resistance bounds, working-voltage formula and thermal conditions are applied conservatively', () => {
  const source = get('ERJ3RBD1002V');
  const point = candidate => condition(evaluate(divider, { ...source,
    specs: { ...source.specs, resistance_ohm: candidate, tolerance_pct: 0 } }), 'resistance').status;
  assert.equal(point(10100), 'pass');
  assert.equal(point(10100.000001), 'fail');
  const voltage = value => condition(evaluate(boardRow({ ...divider, voltage_v: value }), source), 'voltage').status;
  assert.equal(voltage(31.622776), 'pass');
  assert.equal(voltage(31.622777), 'fail');
  assert.equal(condition(evaluate(hot, source), 'power').status, 'unknown');
  assert.equal(condition(evaluate(hot, source), 'voltage').status, 'unknown');
  const caseEdge = evaluate(boardRow({ ...divider, case_max_c: 155 }), source);
  assert.equal(condition(caseEdge, 'case').status, 'fail');
  const ceiling = evaluate(boardRow({ ...hot, power_mw: 110 }), source);
  assert.equal(condition(ceiling, 'power').status, 'fail');
});

test('custom evidence remains attributed, swapped roles fail, and partial pins stay unknown', () => {
  const [swapped, sparse] = readCatalog(fixture('custom-catalog.json'));
  const fail = evaluate(switchBoard, swapped);
  assert.equal(condition(fail, 'pins').status, 'fail');
  assert.equal(condition(fail, 'source').status, 'unknown');
  assert.equal(fail.verdict, 'incompatible');
  assert.equal(evaluate(switchBoard, sparse).verdict, 'unknown');
  const candidate = { ...get('BSS138AK-Q'), pins: { '1': 'gate', '2': 'source' } };
  assert.equal(condition(evaluate(switchBoard, candidate), 'pins').status, 'unknown');
  const repeatedRoles = { '1': 'gate', '2': 'source', '3': 'source' };
  assert.equal(condition(evaluate({ ...switchBoard, pins: repeatedRoles }, { ...candidate, pins: repeatedRoles }), 'pins').status, 'fail');
  assert.throws(() => mergeCatalog(catalog, [{ ...swapped, id: 'BSS138AK-Q' }]), /duplicates/);
});

test('a conventional BOM imports without fabricating design requirements', () => {
  const [part] = readBom('\uFEFF"Reference",Value,Footprint,Quantity,MPN,Description\r\n"R1, R2",10k,Resistor_SMD:R_0603_1608Metric,2,ERJ3EKF1002V,"notes, here"\r\n');
  assert.equal(part.reference, 'R1, R2');
  assert.equal(part.quantity, 2);
  assert.equal(part.resistance_ohm, null);
  assert.equal(part.pins, null);
  assert.equal(evaluate(part, get('ERJ3RBD1002V')).verdict, 'unknown');
  assert.throws(() => readBom('reference\nR1\nr1'), /Repeated/);
  assert.throws(() => readBom('Reference,Ref\nR1,R2'), /unique/);
  assert.throws(() => readBom('Reference,Quantity\nR1,1.5'), /whole number/);
  assert.throws(() => readBom('reference\n"open'), /unclosed/);
  assert.throws(() => readBom(' '.repeat(maxBytes + 1)), /1 MB/);
});

test('invalid catalog evidence and duplicate conditioned rows fail import', () => {
  const raw = JSON.parse(fixture('catalog.json'));
  raw.parts[0].source.datasheet = 'http://example.invalid/reference';
  assert.throws(() => readCatalog(JSON.stringify(raw)), /requires HTTPS/);
  raw.parts[0].source.datasheet = 'https://assets.nexperia.com/documents/data-sheet/2N7002AK-Q.pdf';
  raw.parts[0].specs.on_resistance.push({ ...raw.parts[0].specs.on_resistance[0], max_ohm: 4 });
  assert.throws(() => readCatalog(JSON.stringify(raw)), /Duplicate on_resistance conditions/);
  assert.throws(() => readCatalog('{"version":2,"parts":[]}'), /version 1/);
  assert.throws(() => boardRow({ ...switchBoard, pins: '1:gate;1:source' }), /duplicate pad/);
  assert.throws(() => boardRow({ ...switchBoard, gate_peak_v: 8 }), /at least the gate drive/);
});
