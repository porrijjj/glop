/** How File info draws what is known about a file, and where it leads. */
import { iconOf } from '#page/pieces/icons.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Value, type Shown } from '#page/pieces/value.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import type { Fact } from '#page/viewer/file-info.tsx';
import { useSetupById } from '#page/views/named.ts';
import { useFileLinks } from './file-links.ts';
import { useUsers } from './users.ts';

export function useFileFacts() {
  const byId = useSetupById();
  const { fileTypes } = byId.setup;
  const userOf = useUsers();
  const linkTo = useFileLinks();
  const whoIs = (id: string): Shown => {
    const user = userOf(id);
    return user ? { kind: 'records', records: [{ id, ...user }] } : { kind: 'text', text: id };
  };
  const pillOf = ({ id, name, icon }: Fact, choice: string) => {
    const color = byId.properties.get(id.replace(/^property:/u, ''))?.color ?? '';
    return <Pill name={choice} group={{ name, icon: iconOf(icon), color }} />;
  };

  const valueOf = ({ name, kind, value }: Fact): Shown => {
    const words = String(value);
    if (kind === 'user') return whoIs(words);
    if (kind === 'share') return { kind, share: Number(value), name };
    if (kind === 'number') return { kind, number: Number(value) };
    if (kind === 'link') return { kind, name: words, href: words };
    return kind === 'date' || kind === 'date-time' ? { kind: 'time', at: words } : { kind: 'text', text: words };
  };
  const draw = (fact: Fact) => {
    const { kind, value } = fact;
    if (kind === 'choice') return pillOf(fact, String(value));
    if (kind === 'file-type') return pillOf(fact, fileTypes.find(({ id }) => id === value)?.name ?? String(value));
    return kind === 'bytes' ? sayBytes(Number(value)) : <Value value={valueOf(fact)} />;
  };
  return { draw, linkTo };
}
