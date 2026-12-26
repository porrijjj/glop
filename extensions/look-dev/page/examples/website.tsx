import { Thumb, Website } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

const lamp = { path: 'https://lamps.example/harbor', site: 'lamps.example', preview: null };

export default [
  {
    name: 'Links to web pages',
    about:
      'A link to a web page shows its preview picture, or its site icon and website name. Nothing is known about the last one.',
    shown: (
      <div className="stack">
        <div className="three-across">
          {[{ ...lamp, preview: PICTURE }, { ...lamp, icon: PICTURE }, lamp].map((file) => (
            <Thumb key={JSON.stringify(file)} preview={null} icon="globe" instead={<Website file={file} />} />
          ))}
        </div>
        <span className="small-picture">
          <Thumb preview={null} icon="globe" place="row" instead={<Website file={lamp} small />} />
        </span>
      </div>
    ),
  },
] satisfies Topic[];
