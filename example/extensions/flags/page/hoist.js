import { createElement as draw } from 'react';
import { Room } from 'glopper/page';

/** The colors of a record as one large flag. */
export default function Hoist({ record }) {
  const colors = String(record.properties['flags/colors']).split(' ');
  const stripes = colors.map((color) => draw('span', { key: color, style: { background: color } }));
  return draw(Room, null, draw('div', { className: 'hoist' }, ...stripes));
}
