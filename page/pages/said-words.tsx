/** How the page draws what somebody said. */
import type { Reply, Who } from '#calls/shapes/activity.ts';
import { useProject } from '#page/data/project.ts';
import type { Fact } from '#page/pieces/facts.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { RecordName } from '#page/pieces/record-name.tsx';
import { PlainFiles } from '#page/pieces/shelf.tsx';
import { useFileLinks } from './file-links.ts';
import { useUsers } from './users.ts';

/** What a comment and a reply have in common. */
export function useWords() {
  const { setup } = useProject();
  const userOf = useUsers();
  const linkTo = useFileLinks();
  const nameOf = (who: Who) => {
    if ('name' in who) return <RecordName name={who.name} />;
    return <RecordName {...(userOf(who.user) ?? { name: who.user })} />;
  };
  const infoOf = ({ info, note }: Who) => ({
    ...(note !== undefined && { note }),
    info: Object.entries(info).map(([id, value]) => ({
      id,
      name: setup.properties.find((one) => String(one.id) === id)?.name ?? id,
      value,
    })),
  });
  const wordsOf = ({ who, text, files, at }: Reply, facts: readonly Fact[] = []) => ({
    ...(who && { who: nameOf(who) }),
    ...(text !== undefined && { text: <Markdown text={text} /> }),
    ...(files && {
      files: <PlainFiles files={files.map(({ path, name }) => ({ id: path, name, href: linkTo(path) }))} />,
    }),
    line: { facts, at, ...(who && infoOf(who)) },
  });
  const replyOf = (reply: Reply) => {
    const { id, resolved } = reply;
    return { id, ...(resolved !== undefined && { resolved }), ...wordsOf(reply) };
  };
  return { wordsOf, replyOf };
}
