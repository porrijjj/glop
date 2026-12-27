import { Markdown } from '#page/for-pieces.ts';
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
    </Topic>
  );
}
