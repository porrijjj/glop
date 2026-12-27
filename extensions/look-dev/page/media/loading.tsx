import { useState } from 'react';
import { Button, Coming, Loading } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function LoadingFiles() {
  const [loading, setLoading] = useState(true);
  return (
    <Topic
      name="Loading"
      about="Delayed loading indicator that avoids flicker on fast loads and preserves layout while media loads."
    >
      <Example
        name="Progress ring"
        about="Displays determinate progress when file size is known, or spins while indeterminate."
      >
        <div className="three-across">
          <div className="sample-file">
            <Loading loading={loading} icon="shapes" />
          </div>
          <div className="sample-file">
            <Loading loading={loading} icon="shapes" share={0.42} />
          </div>
          <div className="sample-file">
            <Loading loading={loading} icon="image" small />
          </div>
        </div>
      </Example>
      <Example
        name="Loading placeholder"
        about="Keeps the thumbnail or file type icon visible until the full file finishes loading."
      >
        <div className="three-across">
          <div className="sample-file">
            <Coming file={{ preview: FILES.boat.preview }} loading={loading} icon="shapes" />
          </div>
          <div className="sample-file">
            <Coming file={{ preview: null }} loading={loading} icon="shapes" />
          </div>
        </div>
        <span>
          <Button onClick={() => setLoading(!loading)}>{loading ? 'Finish loading' : 'Load again'}</Button>
        </span>
      </Example>
    </Topic>
  );
}
