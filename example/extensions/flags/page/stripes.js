import { createElement as draw } from 'react';

/** The colors of a flag, from left to right. */
export default function Stripes({ value }) {
  const colors = value.split(' ');
  const width = 100 / colors.length;
  const stripes = colors.map((color, n) => `${color} ${n * width}% ${(n + 1) * width}%`);
  const background = `linear-gradient(to right, ${stripes})`;
  return draw('span', { className: 'stripes', role: 'img', 'aria-label': value, title: value, style: { background } });
}
