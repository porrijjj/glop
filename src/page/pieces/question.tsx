/** The options of a question, each with whoever chose it, and after them whoever has not answered. */
import type { ComponentProps, KeyboardEvent, ReactNode, Ref } from 'react';
import { looks, ON } from './button-looks.ts';
import { Face } from './face.tsx';
import { besideIt } from './glance.tsx';
import { RecordName } from './record-name.tsx';
import { useRefocus } from './refocus.ts';

type Somebody = ComponentProps<typeof RecordName>;

interface Option {
  text: string;
  /** Whoever chose it. */
  by: readonly Somebody[];
  /** Whether you did, or are about to. */
  on: boolean;
  onPress: () => void;
}

export interface QuestionProps {
  options: readonly Option[];
  /** Something else, in their own words. Every question has it. */
  other: Omit<Option, 'text'>;
  /** Where you write those, right under the options, while that is open. */
  box?: ReactNode;
  /** Whether anybody can still choose, or change what they chose. */
  open: boolean;
  /** Those who have not answered, under what that is called now. None once everyone has. */
  others?: { name: string; who: readonly Somebody[] };
  /** Why the last answer could not be sent. */
  failed?: string | undefined;
}

export function Question({ options, other, box, open, others, failed }: QuestionProps) {
  const isWriting = Boolean(box);
  const opener = useRefocus<HTMLButtonElement>(isWriting);
  /** Out of a box with words, which stay. Without any it has closed by itself. */
  const escape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.defaultPrevented || event.nativeEvent.isComposing) return;
    event.preventDefault();
    opener.current?.focus();
  };
  return (
    <>
      <fieldset aria-label="Answer options" className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Choice key={option.text} {...option} open={open} />
        ))}
        <Choice ref={opener} {...other} text="Other…" open={open} />
        {others && (
          <span
            role="note"
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard gets to the list of names with it
            tabIndex={0}
            aria-label={saying(others.name, ': ', others.who)}
            {...listOf(others.who)}
            className={`${BOX} ${OFF}`}
          >
            <Inside look={looks.usual} off by={others.who}>
              {others.name}
            </Inside>
          </span>
        )}
        {failed !== undefined && (
          <p role="alert" className="w-full text-2 text-red">
            {failed}
          </p>
        )}
      </fieldset>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- Escape leaves the box in it */}
      {isWriting && <div onKeyDown={escape}>{box}</div>}
    </>
  );
}

interface ChoiceProps extends Option {
  ref?: Ref<HTMLButtonElement>;
  open: boolean;
}

const Choice = ({ ref, text, by, on, onPress, open }: ChoiceProps) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={on}
    aria-disabled={!open}
    aria-label={saying(text, ', chosen by ', by)}
    onClick={open ? onPress : undefined}
    {...listOf(by)}
    className={`${BOX} ${open ? `cursor-pointer ${on ? ON : looks.usual}` : `${OFF} ${on ? 'text-blue' : ''}`}`}
  >
    <Inside look={on ? ON : looks.usual} off={!open} by={by}>
      {text}
    </Inside>
  </button>
);

const BOX = 'relative inline-flex min-h-control-2 max-w-full items-center gap-2 rounded-2 px-3 py-1 text-2 font-2';
/** Its look is a layer of its own then, so the pictures stay clear. */
const OFF = 'border border-transparent';

/** With the names of all of them, for whoever can't see the pictures. */
const saying = (text: string, joined: string, who: readonly Somebody[]) =>
  who.length === 0 ? text : text + joined + who.map(({ name }) => name).join(', ');

/** The names of all of them, for when you point at their pictures. */
const listOf = (who: readonly Somebody[]) =>
  who.length === 0
    ? {}
    : besideIt(
        <div className="grid w-fit max-w-full gap-1 rounded-3 border border-line bg-raised px-3 py-2 text-2">
          {who.map((one) => (
            <RecordName key={one.record?.id ?? one.name} {...one} />
          ))}
        </div>,
      );

interface InsideProps {
  look: string;
  /** Nobody can press it. It looks like any button that is off, but for the pictures. */
  off: boolean;
  by: readonly Somebody[];
  children: ReactNode;
}

const Inside = ({ look, off, by, children }: InsideProps) => (
  <>
    {off && <span aria-hidden className={`pointer-events-none absolute -inset-px opacity-off ${look}`} />}
    <span className={`wrap-anywhere ${off ? 'opacity-off' : ''}`}>{children}</span>
    {by.length > 0 && <Faces of={by} />}
  </>
);

/** More than these is only a number. */
const MOST = 3;

const Faces = ({ of }: { of: readonly Somebody[] }) => (
  <span aria-hidden className="relative inline-flex flex-none items-center gap-1">
    {of.slice(0, MOST).map(({ name, record }) => record?.sign.face && <Face key={name} face={record.sign.face} />)}
    {of.length > MOST && <span className="text-1 text-soft">+{of.length - MOST}</span>}
  </span>
);
