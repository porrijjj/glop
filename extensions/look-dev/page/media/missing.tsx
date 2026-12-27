import { Absent, Files } from '#page/for-pieces.ts';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const lost = (path: string, state: string) => fileOf({ path, type: 'image', state });
const gone = lost('sketch/lantern-back.png', 'missing');
const changed = lost('sketch/lantern-side.png', 'changed');
const away = lost('build/lantern-high.png', 'not downloaded');

export default function Missing() {
  return (
    <Topic
      name="When a file can’t be shown"
      about="It says why in its own place, so everything around it stays where it is. Red is only for a file that is damaged."
    >
      <Example name="Missing">
        <Small file={gone} />
      </Example>
      <Example name="Changed since" about="A comment or a review was about an earlier one.">
        <Small file={changed} />
      </Example>
      <Example name="Not downloaded" about="Git LFS still has to bring it.">
        <Small file={away} />
      </Example>
      <Example name="No preview" about="No extension of the project can show it, or the one that does fails.">
        <Small file={fileOf({ path: 'sketch/lantern-layers.psd', type: null })} />
      </Example>
      <Example name="Damaged">
        <div className="three-across">
          <div className="sample-file">
            <Absent says="Unreadable file" name="harbor-lantern.glb" bad />
          </div>
        </div>
      </Example>
      <Example name="On a shelf" wide>
        <Files files={[FILES.lantern, gone, changed, away]} />
      </Example>
      <Example name="Full" wide>
        <Open file={gone} />
      </Example>
    </Topic>
  );
}
