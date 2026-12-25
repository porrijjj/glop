/** How File info draws what is known about a file, and where it leads. */
import { iconOf } from '#page/pieces/icons.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Value, type Shown as Drawn } from '#page/pieces/value.tsx';
import { sayBytes } from '#page/pieces/words.ts';
import type { Fact } from '#page/viewer/file-info.tsx';
import { nameOf, type Shown } from '#page/views/facts.tsx';
import { useFileLinks } from '#page/views/file-links.ts';

export function useFileFacts(shown: Shown) {
  const { byId } = shown;
  const { fileTypes } = byId.setup;
  const linkTo = useFileLinks();
  const pillOf = ({ id, name, icon }: Fact, choice: string) => {
    const color = byId.properties.get(id.replace(/^property:/u, ''))?.color ?? '';
    return <Pill name={choice} group={{ name, icon: iconOf(icon), color }} />;
  };

  const valueOf = ({ name, kind, value }: Fact): Drawn => {
    const words = String(value);
    if (kind === 'user') return { kind: 'records', records: [{ id: words, ...nameOf(shown, words) }] };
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
