/** The colors that say what belongs together, for pills and users. The names are those in `style.css`. */
interface Color {
  pill: string;
  face: string;
}

const gray: Color = { pill: 'bg-deep text-firm', face: 'fill-deep text-firm' };

const colors: Readonly<Record<string, Color>> = {
  gray,
  violet: { pill: 'bg-violet-wash text-violet', face: 'fill-violet-wash text-violet' },
  teal: { pill: 'bg-teal-wash text-teal', face: 'fill-teal-wash text-teal' },
  pink: { pill: 'bg-pink-wash text-pink', face: 'fill-pink-wash text-pink' },
  olive: { pill: 'bg-olive-wash text-olive', face: 'fill-olive-wash text-olive' },
  orchid: { pill: 'bg-orchid-wash text-orchid', face: 'fill-orchid-wash text-orchid' },
  cyan: { pill: 'bg-cyan-wash text-cyan', face: 'fill-cyan-wash text-cyan' },
  lime: { pill: 'bg-lime-wash text-lime', face: 'fill-lime-wash text-lime' },
  indigo: { pill: 'bg-indigo-wash text-indigo', face: 'fill-indigo-wash text-indigo' },
};

export const colorOf = (name: string): Color => colors[name] ?? gray;
