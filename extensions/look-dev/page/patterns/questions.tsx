import type { Part } from '#extensions/look-dev/page/part.tsx';
import { Remark, saidOf } from '#extensions/look-dev/page/sample/comments.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';

const ASKS = { options: { '👍 Looks good': ['theo'], 'Even thicker': [] }, missing: ['maker'] };
const [open, closed] = saidOf(FILES.lantern, [
  {
    who: 'theo',
    text: 'Is the hook thick enough now?',
    reply: { who: 'maker', text: 'I can still add 1 mm.' },
  },
  { who: 'theo', text: 'Should the hook be brass too?', resolved: true },
]);

export default {
  name: 'Questions',
  about: 'Asks someone to choose from options in a comment.',
  examples: [
    { name: 'Open', size: 'half', shows: open && <Remark said={open} about={undefined} asks={ASKS} /> },
    { name: 'Closed', size: 'half', shows: closed && <Remark said={closed} about={undefined} asks={ASKS} /> },
  ],
  rules: [
    'Choosing an option records your answer; choosing it again removes it.',
    'Every question ends with Other, for an answer in your own words.',
    'Always shows who chose each option and who has not answered yet.',
    'Once closed, its options and answers stay visible but cannot be changed.',
  ],
} satisfies Part;
