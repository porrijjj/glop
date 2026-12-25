/** How File info draws what is known about a file, and where it leads. */
import { recordId, type Path } from '#calls/shapes/ids.ts';
import { toAddress, usePlace, withLink } from '#page/data/address.ts';
import { iconOf } from '#page/pieces/icons.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Value, type Shown } from '#page/pieces/value.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import type { Fact } from '#page/viewer/file-info.tsx';
import type { Shown as Known } from '#page/views/facts.tsx';
import { signOf } from '#page/views/named.ts';

export function useFileFacts({ byId, names, linkTo: recordAt }: Known) {
  const { fileTypes } = byId.setup;
  const here = usePlace();
  const whoIs = (id: string): Shown => {
    const user = names[id];
    if (!user) return { kind: 'text', text: id };
    const record = { id, href: recordAt(recordId.parse(id)), sign: signOf(byId, user) };
    return { kind: 'records', records: [{ id, name: user.name, record }] };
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
  return { draw, linkTo: (path: Path) => toAddress(withLink(here, { kind: 'file', path })) };
}
