import { useState } from 'react';
import { Button, Coming, Loading } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function LoadingFiles() {
  const [loading, setLoading] = useState(true);
  return (
    <Topic
      name="Loading"
      about="The ring comes after a moment, so nothing flickers when a file is there at once. Nothing on the page moves when it comes."
    >
      <Example name="Ring" about="Shows how much is there when that is known.">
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
      <Example name="Large file" about="Its small picture stands in its place until then, or the icon of its type.">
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
