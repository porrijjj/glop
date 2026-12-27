import { Thumb } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function OneFile() {
  return (
    <Topic
      name="File previews"
      about="Files appear at three scales: thumbnails in lists and cards, inline previews in documents, and full view for inspection. Clicking a shelf tile or an inline image opens the full viewer."
    >
      <Example
        name="Thumbnail"
        about="Used on cards, shelf tiles, and row icons. Falls back to the file type icon when no preview image exists."
      >
        <Small file={FILES.boat} />
      </Example>
      <Example
        name="Media badge"
        about="Small overlay label indicating extra media behavior, such as animation on hover or external links."
      >
        <div className="framed-picture">
          <Thumb preview={FILES.gull.preview} icon="image" badge="GIF" />
        </div>
      </Example>
      <Example
        name="Inline"
        about="Embedded directly inside a document or description without a separate frame or toolbar."
      >
        <Within file={FILES.boat} />
      </Example>
      <Example name="Full" about="Full-size interactive view shared across all file types." wide>
        <Open file={FILES.boat} />
      </Example>
    </Topic>
  );
}
