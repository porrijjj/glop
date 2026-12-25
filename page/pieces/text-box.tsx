import type { KeyboardEvent, Ref } from 'react';

interface Props {
  /** What it is for, which stands in it while it is empty. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Enter sends it. */
  onSend: () => void;
  /** Why it could not be sent. */
  failed?: string;
  ref?: Ref<HTMLTextAreaElement>;
}

/** A box for a few lines. It grows with what you write, and Shift with Enter starts a new line. */
export function TextBox({ label, value, onChange, onSend, failed, ref }: Props) {
  const press = (event: KeyboardEvent) => {
    // While a word is being composed, as in Japanese, Enter belongs to that
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    onSend();
  };
  return (
    <>
      <textarea
        ref={ref}
        rows={2}
        aria-label={label}
        placeholder={label}
        value={value}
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
