/** The Display options of models: how all of them are drawn, and what of this one is hidden. */
import type { ReactNode } from 'react';
import { z } from 'zod';
import { Icon } from '#page/pieces/icon.tsx';
import { LIGHT, type Look } from './painter.ts';
import { surfaces } from './surfaces.ts';

const [DARKEST, BRIGHTEST] = [20, 96] as const;

const saved = z
  .object({
    surface: z.enum(surfaces),
    light: z.number().min(DARKEST).max(BRIGHTEST),
    grid: z.boolean(),
    /** Which part of the options is open. */
    open: z.string(),
  })
  .partial();
type Choices = Look & { readonly open: string };

/** What somebody chose for all models, and the usual for the rest. */
export function choicesOf(given: unknown): Choices {
  const { surface = 'Clay', light = LIGHT, grid = false, open = 'Rendering' } = saved.safeParse(given).data ?? {};
  return { surface, light, grid, open };
}

/** What of a model is out of sight: some objects, or all but one. */
export interface Hidden {
  readonly off: readonly string[];
  readonly solo?: string | undefined;
}
export const NOTHING_HIDDEN: Hidden = { off: [] };
/** An object that a newer save doesn't have is neither hidden nor alone. */
export const hiddenOf = ({ off, solo }: Hidden, all: readonly string[]): string[] =>
  all.filter((name) => (solo !== undefined && all.includes(solo) ? name !== solo : off.includes(name)));

interface Props {
  choices: Choices;
  choose: (choices: Choices) => void;
  objects: readonly string[];
  hidden: Hidden;
  hide: (hidden: Hidden) => void;
}

export function Options({ choices, choose, objects, hidden, hide }: Props) {
  const { surface, light, grid, open } = choices;
  const part = (name: string, says: string | undefined, children: ReactNode) => (
    <Part name={name} says={says} open={open === name} onOpen={(is) => choose({ ...choices, open: is ? name : '' })}>
      {children}
    </Part>
  );
  return (
    <>
      {part(
        'Rendering',
        surface,
        surfaces.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === surface}
            onClick={() => choose({ ...choices, surface: name })}
            className={`${ROW} ${EDGE} ${name === surface ? 'bg-blue-wash font-2 text-blue' : 'hover:bg-sunk'}`}
          >
            {name}
          </button>
        )),
      )}
      {objects.length > 0 &&
        part('Objects', saysOf(hidden, objects), <Objects objects={objects} hidden={hidden} hide={hide} />)}
      {part(
        'Scene',
        grid ? 'Grid on' : undefined,
        <Scene light={light} grid={grid} choose={(change) => choose({ ...choices, ...change })} />,
      )}
    </>
  );
}

interface SceneProps {
  light: number;
  grid: boolean;
  choose: (change: { light: number } | { grid: boolean }) => void;
}

const Scene = ({ light, grid, choose }: SceneProps) => (
  <>
    <label className={`${ROW} hover:bg-sunk`}>
      Brightness
      <input
        type="range"
        min={DARKEST}
        max={BRIGHTEST}
        value={light}
        aria-label="Scene brightness"
        onChange={(event) => choose({ light: event.target.valueAsNumber })}
        className="mx-thick flex-1 accent-firm"
      />
    </label>
    <label className={`${ROW} hover:bg-sunk`}>
      <input
        type="checkbox"
        checked={grid}
        onChange={(event) => choose({ grid: event.target.checked })}
        className="h-sign w-sign accent-blue-fill"
      />
      Grid
    </label>
  </>
);

const ROW = 'flex min-h-control-2 w-full cursor-pointer items-center gap-2 rounded-2 px-2 text-left text-2';
/** A button has an edge like every other, also when you don't see it. */
const EDGE = 'border border-transparent';

interface PartProps {
  name: string;
  /** In a few words what is chosen, while it is closed. */
  says: string | undefined;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}

const Part = ({ name, says, open, onOpen, children }: PartProps) => (
  <section aria-label={name} className={`border-b border-line pl-3 ${open ? 'option-open' : 'flex-none'}`}>
    <h4 className="flex-none">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpen(!open)}
        className="flex min-h-control-3 w-full cursor-pointer items-center gap-2 border border-transparent pr-4 text-2 font-2"
      >
        <Icon name="right" className={`turns text-soft ${open ? 'turned' : ''}`} />
        {name}
        {!open && says !== undefined && <span className="ml-auto truncate font-1 text-soft">{says}</span>}
      </button>
    </h4>
    {open && <div className="grid content-start overflow-auto overscroll-contain pr-2 pb-3">{children}</div>}
  </section>
);

function saysOf({ off, solo }: Hidden, all: readonly string[]): string {
  if (solo !== undefined && all.includes(solo)) return `Solo: ${solo}`;
  const shown = all.length - hiddenOf({ off }, all).length;
  if (shown === all.length) return 'All shown';
  return shown === 0 ? 'None shown' : `${shown} of ${all.length} shown`;
}

function Objects({ objects, hidden, hide }: Pick<Props, 'objects' | 'hidden' | 'hide'>) {
  const off = hiddenOf(hidden, objects);
  return (
    <>
      <button
        type="button"
        title="Show all objects"
        disabled={off.length === 0}
        onClick={() => hide(NOTHING_HIDDEN)}
        className="cursor-pointer justify-self-start px-2 py-1 text-2 font-2 text-blue hover:underline disabled:pointer-events-none disabled:opacity-off"
      >
        Show all
      </button>
      {objects.map((name) => {
        const isOff = off.includes(name);
        const isSolo = hidden.solo === name;
        const way = isOff ? 'Show' : 'Hide';
        const others = off.filter((one) => one !== name);
        return (
          <div key={name} className={`group flex items-center rounded-2 hover:bg-sunk ${isOff ? 'text-soft' : ''}`}>
            <button
              type="button"
              title={way}
              aria-label={`${way} ${name}`}
              onClick={() => hide({ off: isOff ? others : [...off, name] })}
              className={`${ROW} ${EDGE} flex-1`}
            >
              <Icon name={isOff ? 'hidden' : 'shown'} className="text-soft" />
              <span className="truncate">{name}</span>
            </button>
            <button
              type="button"
              title={isSolo ? 'End solo' : 'Show only this object'}
              aria-label={`Solo ${name}`}
              aria-pressed={isSolo}
              onClick={() => hide(isSolo ? NOTHING_HIDDEN : { off: [], solo: name })}
              className={`mr-1 min-h-control-1 flex-none cursor-pointer rounded-2 px-2 text-1 font-2 text-blue hover:underline ${isSolo ? 'bg-blue-wash' : 'shown-by-row'}`}
            >
              Solo
            </button>
          </div>
        );
      })}
    </>
  );
}
