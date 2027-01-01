import { type Linked, Markdown } from '#page/for-pieces.ts';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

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

const LINKS = `The hook has to hold [the lantern](lantern) and its chain.

[Lantern](lantern)

[Placing](placing)`;

const RECORDS: Record<string, Linked> = {
  lantern: {
    id: 'lantern',
    name: 'Harbor lantern',
    href: HERE,
    sign: { type: { name: 'Asset', icon: 'shapes' } },
    status: { name: 'In progress', tone: 'blue' },
  },
  placing: {
    id: 'placing',
    name: 'Place props in the harbor',
    href: HERE,
    sign: { type: { name: 'Guide', icon: 'book' } },
    about: 'When you place, move, or light a finished asset.',
  },
};

export default function Text() {
  return (
    <Topic
      name="Text"
      about="Descriptions, comments, reviews, and documents render as Markdown, capped to a comfortable reading width regardless of container size."
    >
      <Example
        name="Markdown"
        about="Supports standard Markdown formatting and inline file embeds. Raw HTML is shown as plain text."
      >
        <Markdown text={TEXT} linkTo={() => HERE} />
      </Example>
      <Example
        name="Record links"
        about="A link in a sentence opens the record. Alone on its own line, it is a card with the status, or with when to read a guide."
      >
        <Markdown text={LINKS} record={(to) => RECORDS[to]} />
      </Example>
    </Topic>
  );
}
