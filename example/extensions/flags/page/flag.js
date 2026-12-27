import { createElement as draw } from 'react';

const Flag = ({ file }) => {
  const stripes = file.more?.stripes ?? []; // nothing is there until glopper has read the file
  const high = 640 / stripes.length;
  const all = stripes.map((color, n) => draw('rect', { y: n * high, width: 960, height: high, fill: color }));
  return draw('svg', { className: 'flag', viewBox: '0 0 960 640', role: 'img', 'aria-label': file.name }, ...all);
};

export default {
  Small: Flag, // on a card
  Inline: Flag, // in a text
  // Open in the viewer, alone or beside another one
  useFull: ({ files, frame }) => ({
    view: frame(files.map((file) => ({ state: 'there', shows: draw(Flag, { file }) }))),
  }),
};
