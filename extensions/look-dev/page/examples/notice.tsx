import { Notice, Problems } from '#page/for-pieces.ts';
import type { Topic } from '#extensions/look-dev/page/topic.tsx';

export default [
  {
    name: 'Notices',
    about:
      'Shown where a note or problem occurs. Gray informs, green confirms, amber warns and red marks failure. Several problems are a list.',
    shown: (
      <>
        <Notice tone="plain">No open comments on this step.</Notice>
        <Notice tone="green">Front outline matches the lantern sketch.</Notice>
        <Notice tone="amber">Files changed after this report, so it needs to be reviewed again.</Notice>
        <Notice tone="red">Could not load the lantern.</Notice>
        <Problems problems={['Could not read reviews.json.', 'The stage “colour” is not known.']} />
      </>
    ),
  },
] satisfies Topic[];
