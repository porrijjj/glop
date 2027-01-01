import { type Linked, Markdown, nameOf, useShown, Value } from '#page/for-pieces.ts';
import { HERE, type Part } from '#extensions/look-dev/page/part.tsx';
import { names } from '#extensions/look-dev/page/sample/records.ts';

/** One or several, as a property names them. */
function Names({ of }: { of: readonly string[] }) {
  const shown = useShown()(names);
  return <Value value={{ kind: 'records', records: of.map((id) => Object.assign({ id }, nameOf(shown, id))) }} />;
}

const RECORDS: Record<string, Linked> = {
  lantern: {
    id: 'lantern',
    name: 'Harbor lantern',
    href: HERE,
    sign: { type: { name: 'Asset', icon: 'shapes' } },
    status: { name: 'In progress', tone: 'blue' },
  },
};
const Within = ({ text }: { text: string }) => <Markdown text={text} record={(to) => RECORDS[to]} />;

export default {
  name: 'Name',
  about: 'Displays a record or user name and opens it.',
  examples: [
    { name: 'Task', shows: <Names of={['hook']} /> },
    { name: 'Asset', shows: <Names of={['lantern']} /> },
    { name: 'Person', shows: <Names of={['theo']} /> },
    { name: 'Agent', shows: <Names of={['maker']} /> },
    { name: 'Not on the team', shows: <Names of={['Aunt May']} /> },
    { name: 'Several names', shows: <Names of={['maker', 'theo']} /> },
    { name: 'In a text', shows: <Within text="The hook has to hold [the lantern](lantern) and its chain." /> },
    { name: 'Alone on a line', shows: <Within text="[Lantern](lantern)" /> },
  ],
  rules: [
    'The type’s icon or the user’s picture precedes the name; omit it where already shown.',
    'People have round pictures; agents have square ones.',
    'Pointing at a name shows its card, except in a row or a heading.',
    'A truncated name shows in full when you point at it.',
  ],
} satisfies Part;
