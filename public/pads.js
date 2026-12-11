const svg = 'http://www.w3.org/2000/svg';
function item(tag, attributes = {}, text) {
  const element = document.createElementNS(svg, tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  if (text) element.textContent = text;
  return element;
}
const positions = { resistor: [[46, 65], [154, 65]], mosfet: [[47, 100], [153, 100], [100, 23]] };

export function padDiagram(board, part) {
  const diagram = item('svg', { viewBox: '0 0 430 162', role: 'img', 'aria-labelledby': 'pin-title pin-description' });
  diagram.append(item('title', { id: 'pin-title' }, 'Board and candidate pad roles'),
    item('desc', { id: 'pin-description' }, 'Schematic pad comparison, with details in the pin roles check.'));
  for (const [i, pins] of [board.pins, part.pins].entries()) {
    const group = item('g', { transform: 'translate(' + (i * 224) + ' 12)' });
    const kind = i ? part.kind : board.kind ?? part.kind;
    group.append(item('text', { x: 100, y: 143, class: 'pin-caption' }, i ? 'CANDIDATE' : 'BOARD'));
    group.append(item('rect', { x: 69, y: 47, width: 62, height: 38, rx: 3, class: 'package-shape' }));
    for (const [j, [x, y]] of positions[kind].entries()) {
      const id = String(j + 1);
      const role = pins?.[id];
      const other = i ? board.pins?.[id] : part.pins?.[id];
      const state = role && other && role !== other ? 'bad' : !role || !other ? 'open' : 'ok';
      group.append(item('line', { x1: x, y1: y, x2: Math.max(72, Math.min(128, x)), y2: Math.max(49, Math.min(83, y)), class: 'pin-trace' }),
        item('rect', { x: x - 12, y: y - 10, width: 24, height: 20, rx: 2, class: 'pad ' + state }),
        item('text', { x, y: y + 4, class: 'pad-number' }, id),
        item('text', { x, y: j === 2 ? y - 16 : y + 27, class: 'pad-label' }, role ?? 'unknown'));
    }
    diagram.append(group);
  }
  return diagram;
}
