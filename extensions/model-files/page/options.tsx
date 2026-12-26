/** The Display options of models: how all of them are drawn, and what of this one is hidden. */
import type { ReactNode } from 'react';
import { z } from 'zod';
import { Icon } from '#page/for-extensions.ts';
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
            className={`model-choice ${name === surface ? 'model-choice-on' : ''}`}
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
    <label className="model-choice">
      Brightness
      <input
        type="range"
        min={DARKEST}
        max={BRIGHTEST}
        value={light}
        aria-label="Scene brightness"
        onChange={(event) => choose({ light: event.target.valueAsNumber })}
        className="model-slider"
      />
    </label>
    <label className="model-choice">
      <input
        type="checkbox"
        checked={grid}
        onChange={(event) => choose({ grid: event.target.checked })}
        className="model-tick"
      />
      Grid
    </label>
  </>
);

interface PartProps {
  name: string;
  /** In a few words what is chosen, while it is closed. */
  says: string | undefined;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}

const Part = ({ name, says, open, onOpen, children }: PartProps) => (
  <section aria-label={name} className={`model-options ${open ? 'model-options-open' : ''}`}>
    <h4>
      <button type="button" aria-expanded={open} onClick={() => onOpen(!open)} className="model-options-name">
        <Icon name="right" className={`model-arrow ${open ? 'model-arrow-open' : ''}`} />
        {name}
        {!open && says !== undefined && <span className="model-says">{says}</span>}
      </button>
    </h4>
    {open && <div className="model-choices">{children}</div>}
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
        className="model-all"
      >
        Show all
      </button>
      {objects.map((name) => {
        const isOff = off.includes(name);
        const isSolo = hidden.solo === name;
        const way = isOff ? 'Show' : 'Hide';
        const others = off.filter((one) => one !== name);
        return (
          <div key={name} className={`model-object ${isOff ? 'model-object-off' : ''}`}>
            <button
              type="button"
              title={way}
              aria-label={`${way} ${name}`}
              onClick={() => hide({ off: isOff ? others : [...off, name] })}
              className="model-choice"
            >
              <Icon name={isOff ? 'hidden' : 'shown'} className="model-eye" />
              <span className="model-name">{name}</span>
            </button>
            <button
              type="button"
              title={isSolo ? 'Exit solo' : 'Show only this object'}
              aria-label={`Solo ${name}`}
              aria-pressed={isSolo}
              onClick={() => hide(isSolo ? NOTHING_HIDDEN : { off: [], solo: name })}
              className={`model-solo ${isSolo ? 'model-solo-on' : ''}`}
            >
              Solo
            </button>
          </div>
        );
      })}
    </>
  );
}
