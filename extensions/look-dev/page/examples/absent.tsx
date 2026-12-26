import { Absent } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'File placeholder',
    about: 'Shown when a file cannot be displayed, filling its container.',
    shown: (
      <div className="three-across">
        <div className="sample-file">
          <Absent says="Missing file" name="lantern-front.png" />
        </div>
        <div className="sample-file">
          <Absent says="No preview" name="lantern-notes.psd" />
        </div>
        <div className="sample-file">
          <Absent says="Unreadable file" name="harbor-lantern.glb" bad />
        </div>
      </div>
    ),
  },
] satisfies Topic[];
