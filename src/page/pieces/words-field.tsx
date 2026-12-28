/** Where the words of a box are written. They look as they will be read, and only as Markdown until the code for that is there. */
import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
  type Ref,
  type RefObject,
} from 'react';
import { useCode } from './editor/code.ts';
import type { Deed, open as openIn, Options, Pasted } from './editor/open.ts';

/** What can be done with it from outside. */
export interface Writing {
  focus: () => void;
  does: (deed: Deed) => void;
  link: (address: string) => void;
  insert: (text: string) => void;
}

const NONE = () => {};

interface Props extends Options {
  ref: Ref<Writing>;
}

export function WordsField({ ref, ...options }: Props) {
  const code = useCode(options.value !== '');
  const had = useRef(false);
  const pastedRef = useRef<Pasted>(null);
  return code.there ? (
    <Formatted ref={ref} options={options} open={code.there.open} had={had} pastedRef={pastedRef} />
  ) : (
    <Plain ref={ref} options={options} code={code} had={had} pastedRef={pastedRef} />
  );
}

interface FieldProps {
  ref: Ref<Writing>;
  options: Options;
  /** Whether the plain one had the focus when it went. */
  had: RefObject<boolean>;
  /** What somebody pasted there, which would be read as Markdown. */
  pastedRef: RefObject<Pasted | null>;
}

function Formatted({ ref, options, open, had, pastedRef }: FieldProps & { open: typeof openIn }) {
  const place = useRef<HTMLDivElement>(null);
  const editor = useRef<ReturnType<typeof open>>(null);
  const first = useRef(options);
  useLayoutEffect(() => {
    if (!place.current) return NONE;
    const opened = open(place.current, first.current);
    editor.current = opened;
    if (had.current) opened.focus();
    if (pastedRef.current) opened.paste(pastedRef.current);
    pastedRef.current = null;
    return opened.close;
  }, [open, had, pastedRef]);
  useLayoutEffect(() => editor.current?.update(options));
  useImperativeHandle(
    ref,
    () => ({
      focus: () => editor.current?.focus(),
      does: (deed) => editor.current?.does(deed),
      link: (address) => editor.current?.link(address),
      insert: (text) => editor.current?.insert(text),
    }),
    [],
  );
  return <div ref={place} />;
}

/** Enter sends, and Shift with Enter starts a new line. */
function press(event: KeyboardEvent, { onEscape, onSend }: Options) {
  if (event.nativeEvent.isComposing) return; // while a word is being composed, as in Japanese, the keys belong to that
  if (event.key === 'Escape' && onEscape) {
    event.preventDefault();
    onEscape();
  }
  if (event.key !== 'Enter' || event.shiftKey) return;
  event.preventDefault();
  onSend();
}

function Plain({ ref, options, code, had, pastedRef }: FieldProps & { code: ReturnType<typeof useCode> }) {
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const { current } = field;
    current?.setSelectionRange(current.value.length, current.value.length);
    return () => {
      had.current = current !== null && current === document.activeElement;
    };
  }, [had]);
  useImperativeHandle(
    ref,
    () => ({ focus: () => field.current?.focus(), does: NONE, link: NONE, insert: NONE }), // its buttons are off
    [],
  );
  const { label, value, locked, onChange } = options;
  const paste = async (event: ClipboardEvent) => {
    const { clipboardData: data } = event;
    const [html, text] = [data.getData('text/html'), data.getData('text/plain')];
    if (locked || text === '') return;
    event.preventDefault();
    pastedRef.current = { html, text };
    if (await code.want()) return;
    pastedRef.current = null;
    onChange(value + text); // better than nothing
  };
  return (
    <textarea
      ref={field}
      rows={1}
      aria-label={label}
      placeholder={label}
      value={value}
      readOnly={locked}
      onPointerEnter={() => void code.want()}
      onFocus={() => void code.want()}
      onPaste={(event) => void paste(event)}
      onCompositionStart={() => code.composes(true)}
      onCompositionEnd={() => code.composes(false)}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => press(event, options)}
      className={`text-box block w-full resize-none px-3 py-2 outline-none ${code.isComing ? 'opacity-none' : ''}`}
    />
  );
}
