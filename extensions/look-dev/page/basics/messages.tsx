import { Middle, Notice, Problems, Says } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Messages() {
  return (
    <Topic
      name="Messages"
      about="What the page itself has to say. It says what happened and, when there is something to do, what."
    >
      <Example name="Notice" about="Stands above what it is about. Several problems are one list.">
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report. Review again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
        <Problems problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />
      </Example>
      <Example name="Nothing here" about="Stands where the content would be.">
        <Says>No matching tasks.</Says>
      </Example>
      <Example name="Nothing else on the page" about="In the middle of a page without anything on it.">
        <div className="framed low-room">
          <Middle>
            <Says>No projects yet.</Says>
          </Middle>
        </div>
      </Example>
    </Topic>
  );
}
