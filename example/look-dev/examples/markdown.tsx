import { Markdown } from '#page/pieces/markdown.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';

const TEXT = `Keep the iron hook under **600 triangles**, so twenty brackets can sit along the pier.

#### What to look at

1. The hook, from [the front view](references/front.png)
2. The glass, as on [the shop's page](https://example.com/lantern)
   - its bubbles
   - its *edge*

> Measured at noon, with \`night: false\`.

\`\`\`
glop comment lantern "Looks right"
\`\`\`

| Part | Triangles |
|---|---|
| Hook | 580 |
| Cage | 2,140 |

![The lantern at dusk](references/dusk.png)`;

export default [
  {
    name: 'Text with formatting',
    about:
      'Descriptions, comments and documents are written in Markdown. Files stand where the text names them, and nothing in it can run.',
    shown: (
      <Markdown
        text={TEXT}
        linkTo={() => '#records'}
        file={(path, words) => (
          <p className="mt-4 rounded-2 bg-deep p-3 text-2 text-firm">
            {words}, from {path}
          </p>
        )}
      />
    ),
  },
] satisfies Topic[];
