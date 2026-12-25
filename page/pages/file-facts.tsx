/** How File info draws what is known about a file, and where it leads. */
import { recordId, type Path } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Value, type Shown } from '#page/pieces/value.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import type { Fact } from '#page/viewer/file-info.tsx';
import { signOf, useLinks, useSetupById } from '#page/views/named.ts';

export function useFileFacts() {
  const byId = useSetupById();
  const { users, fileTypes, types } = byId.setup;
  const recordAt = useLinks();
  const here = usePlace();
  const linkTo = (path: Path) => toAddress(withLink(here, { kind: 'file', path }));

  const userOf = (id: string): Shown => {
    const user = users.find((one) => String(one.id) === id);
    if (!user) return { kind: 'text', text: id };
    const type = types.find(({ picture }) => picture === 'face')?.id;
    const sign = signOf(byId, { face: user.face, ...(type && { type }) });
    return {
      kind: 'records',
      records: [{ id, name: user.name, record: { id, href: recordAt(recordId.parse(id)), sign } }],
    };
  };
  const pillOf = ({ id, name, icon = '' }: Fact, choice: string) => {
    const color = byId.properties.get(id.replace(/^property:/u, ''))?.color ?? '';
    return <Pill name={choice} group={{ name, icon, color }} />;
  };

  const valueOf = ({ name, kind, value }: Fact): Shown => {
    const words = String(value);
    if (kind === 'user') return userOf(words);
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
