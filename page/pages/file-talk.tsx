/** The comments on a file at one place, for the viewer to show. */
import type { Comment } from '#calls/shapes/activity.ts';
import type { File } from '#calls/shapes/files.ts';
import type { RecordId, StepId } from '#calls/shapes/ids.ts';
import { useNewComment } from '#page/data/comments.ts';
import { memory, useMemory } from '#page/data/memory.ts';
import { useProject } from '#page/data/project.ts';
import type { Fact } from '#page/pieces/facts.tsx';
import type { Talk } from '#page/viewer/talk.ts';
import type { Shown } from '#page/views/facts.tsx';
import { Said } from './said.tsx';

interface Known {
  shown: Shown;
  file: File;
  /** The step it is a file of. */
  of: { record: RecordId; step: StepId };
  comments: readonly Comment[];
}

export function useTalk(place: string, { shown, file, of, comments }: Known): Talk {
  const { setup } = useProject();
  const [text = '', write] = useMemory(memory.text, place);
  const [spot, hold] = useMemory(memory.spot, place);
  const [chosen, choose] = useMemory(memory.chosen, place);
  const { failed, sending, add } = useNewComment(of.record);
  const { path, mark } = file;
  const canAdd = mark !== undefined && setup.you !== null;
  return {
    comments,
    draw: (comment, where) => (
      <Said shown={shown} record={of.record} comment={comment} facts={factsOf(comment, where)} />
    ),
    ...(canAdd && { add: (words, at) => add(words, { path, mark, step: of.step, ...(at && { spot: at }) }) }),
    failed,
    sending,
    text,
    write,
    spot,
    hold,
    chosen,
    choose,
  };
}

const factsOf = ({ earlier }: Comment, where?: string): Fact[] => [
  ...(where === undefined ? [] : [{ id: 'spot', value: where, goesOn: true }]),
  ...(earlier === true ? [{ id: 'earlier', value: 'Earlier file' }] : []),
];
