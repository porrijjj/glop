import { Files, Thumb } from '#page/for-pieces.ts';
import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { InSmall, Open, Small } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const lost = (path: string, state: string) => fileOf({ path, type: 'image', state });
const gone = lost('sketch/lantern-back.png', 'missing');
const changed = lost('sketch/lantern-side.png', 'changed');
const away = lost('build/lantern-high.png', 'not downloaded');

export default function Unavailable() {
  return (
    <Topic
      name="Unavailable files"
      about="Placeholder shown in place of an unavailable file so surrounding layout stays stable. Red is reserved for unreadable files."
    >
      <Example name="Missing" about="The file was deleted or moved.">
        <Small file={gone} />
      </Example>
      <Example name="Changed file" about="Indicates the file changed after a comment or review was recorded.">
        <Small file={changed} />
      </Example>
      <Example name="Not downloaded" about="Shown when a Git LFS pointer has not been downloaded yet.">
        <Small file={away} />
      </Example>
      <Example
        name="No preview"
        about="Shown when no installed extension handles this file type or its viewer fails to render it."
      >
        <Small file={fileOf({ path: 'sketch/lantern-layers.psd', type: null })} />
      </Example>
      <Example name="Unreadable" about="The file is there, but it is damaged.">
        <InSmall
          draw={(place) => (
            <Thumb
              place={place}
              icon="shapes"
              preview={null}
              absent={{ says: 'Unreadable file', bad: true, ...(place === 'card' && { name: 'harbor-lantern.glb' }) }}
            />
          )}
        />
      </Example>
      <Example name="On a shelf" about="Only their names stand below the other files, each with the reason." wide>
        <Files files={[FILES.lantern, gone, changed, away]} />
      </Example>
      <Example name="Full" about="The reason stands where the file would be." wide>
        <Open file={gone} />
      </Example>
    </Topic>
  );
}
