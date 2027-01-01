import { Markdown, Time, Value } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';

const YEAR = new Date().getFullYear();

const TEXT = `Keep the iron hook under **600 triangles**, so twenty brackets can sit along the pier.

#### What to look at

1. The hook, from [the front view](references/front.png)
2. The glass, as on [the shop's page](https://example.com/lantern)
   - its bubbles
   - its *edge*

> Measured at noon, with \`night: false\`.

\`\`\`
glopper comment lantern "Looks right"
\`\`\`

| Part | Triangles |
|---|---|
| Hook | 580 |
| Cage | 2,140 |`;

export default {
  name: 'Text',
  about: 'Words, dates, numbers, and links.',
  examples: [
    { name: 'Date', shows: <Time at={`${YEAR}-03-12`} /> },
    { name: 'Date and time', shows: <Time at={`${YEAR}-03-12T20:00:00Z`} /> },
    { name: 'Time only', shows: <Time at={`${YEAR}-03-12T20:00:00Z`} how="clock" /> },
    { name: 'Another year', shows: <Time at="2024-03-12" /> },
    { name: 'Number', shows: <Value value={{ kind: 'number', number: 12_400 }} /> },
    {
      name: 'Link',
      shows: <Value value={{ kind: 'link', name: 'The pier in winter', href: 'https://example.com/pier' }} />,
    },
    { name: 'Description', size: 'wide', shows: <Markdown text={TEXT} linkTo={() => HERE} /> },
  ],
  rules: [
    'User-written text uses Markdown and stays within a comfortable reading width.',
    'A date shows the year only when it is not the current year.',
    'Under a day heading, show only the time.',
    'A web link is blue and underlined, and opens outside Glopper.',
  ],
} satisfies Part;
