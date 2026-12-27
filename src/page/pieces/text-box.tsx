import type { KeyboardEvent, Ref } from 'react';

interface Props {
  /** What it is for, which stands in it while it is empty. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Enter sends it. */
  onSend: () => void;
  /** What Escape does in it. Left out where that belongs to what the box is in. */
  onEscape?: (() => void) | undefined;
  /** It is on its way, so nothing in it can change. */
  sending?: boolean;
  /** Nothing in it can be sent any more. Its words can still be copied. */
  locked?: boolean;
  /** Why it could not be sent. */
  failed?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** A box for a few lines. It grows with what you write, and Shift with Enter starts a new line. */
export function TextBox({
  label,
  value,
  onChange,
  onSend,
  onEscape,
  sending = false,
  locked = false,
  failed,
  ref,
}: Props) {
  const press = (event: KeyboardEvent) => {
    if (event.nativeEvent.isComposing) return; // while a word is being composed, as in Japanese, the keys belong to that
    if (event.key === 'Escape' && onEscape) {
      event.preventDefault();
      onEscape();
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    if (!sending && !locked) onSend();
  };
  return (
    <>
      <textarea
        ref={ref}
        rows={2}
        aria-label={label}
        placeholder={label}
        value={value}
        readOnly={sending || locked}
        aria-busy={sending}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={press}
        className="text-box block w-full resize-none rounded-2 border border-line bg-raised px-3 py-2 text-2"
      />
      {failed !== undefined && (
        <p role="alert" className="text-2 text-red">
          {failed}
        </p>
      )}
    </>
  );
}
