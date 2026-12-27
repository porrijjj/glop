import { Middle, Notice, Problems, Says } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Messages() {
  return (
    <Topic name="Feedback" about="System notices and empty views that explain what happened and any action to take.">
      <Example
        name="Notice"
        about="Banner placed above the affected content. Multiple problems are combined into a single list."
      >
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report. Review again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
        <Problems problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />
      </Example>
      <Example name="Empty view" about="Shown in place of records when a tab or filtered view has nothing to display.">
        <Says>No matching tasks.</Says>
      </Example>
      <Example name="Empty page" about="Centered message used when an entire screen has no content to show.">
        <div className="framed low-room">
          <Middle>
            <Says>No projects yet.</Says>
          </Middle>
        </div>
      </Example>
    </Topic>
  );
}
