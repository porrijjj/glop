/** How the page draws what somebody said. */
import type { Reply } from '#calls/shapes/activity.ts';
import type { Fact } from '#page/pieces/facts.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { ByWhom, infoOf } from '#page/views/event-words.tsx';
import type { Shown } from '#page/views/facts.tsx';
import { Files } from '#page/views/files.tsx';

/** What a comment and a reply have in common. */
export const wordsOf = (shown: Shown, { who, text, files, at }: Reply, facts: readonly Fact[] = []) => ({
  ...(who && { who: <ByWhom shown={shown} who={who} /> }),
  ...(text !== undefined && { text: <Markdown text={text} /> }),
  ...(files && { files: <Files files={files} /> }),
  line: { facts, at, ...(who && { info: infoOf(shown, who) }), ...(who?.note !== undefined && { note: who.note }) },
});

export const replyOf = (shown: Shown, reply: Reply) => {
  const { id, resolved } = reply;
  return { id, ...(resolved !== undefined && { resolved }), ...wordsOf(shown, reply) };
};
