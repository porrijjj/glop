import { useState } from 'react';
import { Button } from '#page/pieces/button.tsx';
import { Coming } from '#page/pieces/coming.tsx';
import type { Topic } from '#example/look-dev/topic.tsx';
import { PICTURE } from './thumb.tsx';

function Try() {
  const [loading, setLoading] = useState(true);
  return (
    <div className="grid justify-items-start gap-3">
      <div className="three-across w-full">
        <div className="sample-file relative bg-deep">
          <Coming file={{ preview: PICTURE }} loading={loading} icon="shapes" behind="bg-deep" />
        </div>
        <div className="sample-file relative bg-deep">
          <Coming file={{ preview: null }} loading={loading} icon="shapes" />
        </div>
      </div>
      <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish' : 'Load again'}</Button>
    </div>
  );
}

export default [
  {
    name: 'In the place of a file',
    about: 'Until the file is there, its small picture stands for it. Without one, the icon of its type does.',
    shown: <Try />,
  },
] satisfies Topic[];
