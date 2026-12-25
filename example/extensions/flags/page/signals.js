import { createElement as draw } from 'react';

const COLORS = { must: ['crimson', 'gold'], nice: ['seagreen'] };

/** The priority of a record as signal flags. */
export default function Signals({ record }) {
  const colors = record.properties.priority.flatMap((one) => COLORS[one] ?? []);
  const flags = colors.map((color) => draw('span', { key: color, style: { background: color } }));
  return draw('div', { className: 'signals' }, ...flags);
}
