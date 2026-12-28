import { useEffect, useState } from 'react';
import { Button } from './button.tsx';

/** How long it says what became of a click. */
const LASTS = 2000;
const SAYS = {
  copied: { icon: 'check', words: 'Copied' },
  failed: { icon: 'warning', words: 'Could not copy' },
} as const;

interface Props {
  /** What it copies. */
  link: string;
  /** In the bar over a comment, or beside the title of a record. */
  place: 'bar' | 'title';
}

/** Copies the record link of a record or a comment, for whoever wants to ask about exactly that. */
export function CopyLink({ link, place }: Props) {
  const [last, setLast] = useState<{ was: keyof typeof SAYS }>();
  useEffect(() => {
    const timer = last && setTimeout(() => setLast(undefined), LASTS);
    return () => clearTimeout(timer);
  }, [last]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setLast({ was: 'copied' });
    } catch {
      setLast({ was: 'failed' });
    }
  };
  const { icon, words } = last ? SAYS[last.was] : { icon: 'link' as const, words: undefined };
  return (
    <output>
      <Button look={place === 'bar' ? 'bare' : 'plain'} icon={icon} label="Copy link" onClick={() => void copy()}>
        {words}
      </Button>
    </output>
  );
}
