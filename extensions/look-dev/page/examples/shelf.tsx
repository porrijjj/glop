import { PlainFiles, Thumb, Tile, Tiles } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

export default [
  {
    name: 'Files side by side',
    about:
      'Each opens in full size, or on its own site when it can only be seen there. Those nobody can show are a list, and one that is gone says so.',
    shown: (
      <div className="stack">
        <Tiles>
          <Tile name="lantern-front.png" href={HERE} comments={2}>
            <Thumb place="tile" preview={PICTURE} icon="image" />
          </Tile>
          <Tile name="harbor-lantern.glb" href={HERE}>
            <Thumb place="tile" preview={null} icon="shapes" badge="3D" />
          </Tile>
          <Tile name="How glass is blown" href="https://example.com" away="Open link">
            <Thumb place="tile" preview={null} icon="globe" />
          </Tile>
          <Tile name="lantern-back.png">
            <Thumb place="tile" preview={null} icon="image" absent={{ says: 'Missing file' }} />
          </Tile>
        </Tiles>
        <PlainFiles
          files={[
            { id: 'psd', name: 'lantern-notes.psd', href: HERE, size: '2.4 MB' },
            { id: 'zip', name: 'exports.zip', href: HERE, size: '310 KB' },
            { id: 'gone', name: 'lantern-back.png is missing' },
          ]}
        />
      </div>
    ),
  },
] satisfies Topic[];
