import { Thumb } from '#page/for-pieces.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function OneFile() {
  return (
    <Topic
      name="One file, three looks"
      about="A file is small where it stands for something, larger in a text, and full where people work on it. A click on a smaller one opens the full one."
    >
      <Example
        name="Small"
        about="On a card, on a tile, and at the start of a row. Without a picture, it’s the icon of its type."
      >
        <Small file={FILES.market} />
      </Example>
      <Example name="A badge" about="Says what the picture alone doesn’t, such as that it moves when you point at it.">
        <div className="framed-picture">
          <Thumb preview={FILES.gullSketch.preview} icon="image" badge="GIF" />
        </div>
      </Example>
      <Example name="In a text" about="Between the words of a document or a description.">
        <Within file={FILES.market} />
      </Example>
      <Example name="Full" about="In the viewer, which is the same for every type of file." wide>
        <Open file={FILES.market} />
      </Example>
    </Topic>
  );
}
