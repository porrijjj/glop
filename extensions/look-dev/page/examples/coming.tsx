import { useState } from 'react';
import { Button, Coming } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

function Try() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="stack narrow">
      <div className="three-across">
        <div className="sample-file deep">
          <Coming file={{ preview: PICTURE }} loading={loading} icon="shapes" behind="bg-deep" />
        </div>
        <div className="sample-file deep">
          <Coming file={{ preview: null }} loading={loading} icon="shapes" />
        </div>
      </div>
      <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish' : 'Reload'}</Button>
    </div>
  );
}

export default [
  {
    name: 'Loading preview',
    about: 'Shows the file’s thumbnail while it loads, or its file type icon if no thumbnail is available.',
    shown: <Try />,
  },
] satisfies Topic[];
