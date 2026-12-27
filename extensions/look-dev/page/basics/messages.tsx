import { Middle, Notice, Says } from '#page/for-pieces.ts';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

export default function Messages() {
  return (
    <Topic name="Feedback" about="Explains what happened in context and what to do next.">
      <Example
        name="Notice"
        about="Appears above the content it refers to. Neutral for info, green for success, amber for warnings, and red for errors."
      >
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report. Review again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
      </Example>
      <Example name="Empty page" about="Centered message shown when a page has no content.">
        <div className="framed low-room">
          <Middle>
            <Says>No projects yet.</Says>
          </Middle>
        </div>
      </Example>
    </Topic>
  );
}
