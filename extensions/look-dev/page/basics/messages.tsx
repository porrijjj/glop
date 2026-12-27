import { Middle, Notice, Says } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Messages() {
  return (
    <Topic name="Feedback" about="Says what happened, right where it happened, and what to do about it.">
      <Example
        name="Notice"
        about="Stands above what it is about. Plain for a hint, green for a success, amber for a warning, and red for a failure."
      >
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report. Review again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
      </Example>
      <Example name="Empty page" about="In the middle, when there is nothing on the whole page.">
        <div className="framed low-room">
          <Middle>
            <Says>No projects yet.</Says>
          </Middle>
        </div>
      </Example>
    </Topic>
  );
}
