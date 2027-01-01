import { Lost, Says, Thumb } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { ASSETS } from '#extensions/look-dev/page/sample/tabs.ts';
import { InPlace } from '#extensions/look-dev/page/sample/viewing.tsx';
import { type Has, Tab } from '#extensions/look-dev/page/sample/whole.tsx';

const NO_MATCH: Has = { ...ASSETS, filters: { stage: ['sketch'], tags: ['metal'] } };
const FAILS: Has = { ...ASSETS, view: 'map' };

const lost = (name: string, state: string) => fileOf({ path: `sketch/${name}.png`, type: 'image', state });

export default {
  name: 'Empty',
  about: 'Stands in when content is missing or unavailable.',
  examples: [
    { name: 'Missing file', shows: <InPlace file={lost('lantern-back', 'missing')} place="card" /> },
    { name: 'Not downloaded', shows: <InPlace file={lost('lantern-high', 'not downloaded')} place="card" /> },
    {
      name: 'Unknown type',
      shows: <InPlace file={fileOf({ path: 'sketch/lantern-layers.psd', type: null })} place="card" />,
    },
    {
      name: 'Unreadable file',
      shows: (
        <div className="small-file">
          <Thumb
            place="card"
            icon="shapes"
            preview={null}
            absent={{ says: 'Unreadable file', name: 'harbor-lantern.glb', bad: true }}
          />
        </div>
      ),
    },
    { name: 'Missing asset', size: 'card', shows: <Lost names={['Pier bollard']} /> },
    {
      name: 'Empty page',
      size: 'wide',
      shows: (
        <div className="framed">
          <Says>No projects yet.</Says>
        </div>
      ),
    },
    { name: 'No matches', size: 'wide', shows: <Tab name="No matches" start={NO_MATCH} views={['grid', 'table']} /> },
    { name: 'View error', size: 'wide', shows: <Tab name="View error" start={FAILS} views={['grid', 'map']} /> },
  ],
  rules: [
    'One short sentence says what is missing and, when possible, what to do about it.',
    'Fills the space of the missing content so nothing around it shifts.',
    'Use red only for errors, not for empty or missing content.',
  ],
} satisfies Part;
