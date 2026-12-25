import { Thumb } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

/** A drawing made here, since Look dev has no files. */
export const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" fill="#d9b77e"/><path d="M0 70 60 40l50 25 40-20 50 30v25H0z" fill="#6f8f7a"/><circle cx="150" cy="25" r="10" fill="#fff4d6"/></svg>',
)}`;

export default [
  {
    name: 'Small pictures of files',
    about: 'On a card and at the start of a row. While one is drawn, the icon of its type stands there.',
    shown: (
      <div className="stack">
        <div className="three-across">
          <Thumb preview={PICTURE} icon="image" badge="3D" behind="bg-deep" />
          <Thumb preview={null} icon="sound" />
          <Thumb preview={null} icon="image" absent={{ says: 'Missing file', name: 'lantern-front.png' }} />
          <Thumb preview={null} icon="shapes" coming behind="bg-deep" badge="3D" />
          <Thumb preview={null} icon="shapes" absent={{ says: 'Unreadable file', name: 'gull.glb', bad: true }} />
        </div>
        <div className="side-by-side">
          {[
            { preview: PICTURE },
            { preview: null },
            { preview: null, absent: { says: 'Missing file' } },
            { preview: null, absent: { says: 'Unreadable file', bad: true } },
          ].map((small) => (
            <span key={JSON.stringify(small)} className="small-picture">
              <Thumb icon="sound" place="row" {...small} />
            </span>
          ))}
        </div>
      </div>
    ),
  },
] satisfies Topic[];
