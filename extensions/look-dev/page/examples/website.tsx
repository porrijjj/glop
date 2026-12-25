import { Icon, Thumb, Website } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

/** Its icon would come from the website, and Look dev asks no other one, so the names lead nowhere and get the globe. */
const lamp = { link: 'https://lamps.invalid/harbor', site: 'lamps.invalid', preview: null };
const badge = <Icon name="open" size={1} label="Opens in a new tab" />;

export default [
  {
    name: 'Files on other websites',
    about:
      'In the place of a file that only opens on its own website: the icon and the name of that, over its picture if there is one.',
    shown: (
      <div className="stack">
        <div className="three-across">
          <Thumb preview={null} icon="globe" badge={badge} instead={<Website file={lamp} />} />
          <Thumb preview={null} icon="play" badge={badge} instead={<Website file={{ ...lamp, preview: PICTURE }} />} />
        </div>
        <span className="small-picture">
          <Thumb preview={null} icon="globe" place="row" instead={<Website file={lamp} small />} />
        </span>
      </div>
    ),
  },
] satisfies Topic[];
