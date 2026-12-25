/**
 * What the page shows before anything else while nobody has said who they are on this computer. From then on they are that
 * user in every project here. There is no account and no password.
 */
import { useState, type ReactNode } from 'react';
import { userColor, type Face as Shown, type User } from '#calls/shapes/records.ts';
import { useBeing, useFaces, usePeople } from '#page/data/you.ts';
import { Button } from '#page/pieces/button.tsx';
import { Either } from '#page/pieces/either.tsx';
import { Face } from '#page/pieces/face.tsx';
import { Says } from '#page/pieces/says.tsx';

const colors = userColor.options;
type Color = (typeof colors)[number];
const anyColor = (): Color => colors[Math.floor(Math.random() * colors.length)] ?? 'violet';

/** With people in the projects here, it starts with them, so nobody is on a team twice by mistake. */
const ways = [
  { id: 'known', name: 'On a team already' },
  { id: 'new', name: 'New here' },
];

export function SetUp() {
  const { data, error } = usePeople();
  if (error) return <Says>{error.message}</Says>;
  if (!data) return null;
  return (
    <main className="keeps-place min-h-0 flex-1 overflow-auto px-side pt-4 pb-6">
      <YourUser people={data.people} />
    </main>
  );
}

type Person = User & { projects: readonly string[] };

function YourUser({ people }: { people: readonly Person[] }) {
  const { be, sending, failed } = useBeing();
  const [way, setWay] = useState('known');
  const [name, setName] = useState('');
  const [color, setColor] = useState(anyColor);
  const [as, setAs] = useState<string>();
  const isNew = people.length === 0 || way === 'new';
  const isReady = !sending && (isNew ? name.trim() !== '' : as !== undefined);
  const goOn = () => {
    if (isReady) be(isNew ? { name: name.trim(), color } : { as });
  };
  return (
    <form
      aria-labelledby="set-up"
      aria-busy={sending}
      onSubmit={(event) => {
        event.preventDefault();
        goOn();
      }}
      className="mx-auto grid max-w-glance gap-4"
    >
      <h1 id="set-up" className="text-4 leading-1 font-2 tracking-snug">
        Set up your user
      </h1>
      {people.length > 0 && (
        <div>
          <Either label="Your user" options={ways} picked={way} onPick={setWay} />
        </div>
      )}
      {isNew ? (
        <New name={name} setName={setName} color={color} setColor={setColor} />
      ) : (
        <People people={people} picked={as} pick={setAs} />
      )}
      {failed !== undefined && (
        <p role="alert" className="text-2 text-red">
          {failed}
        </p>
      )}
      <span className="justify-self-end">
        <Button look="main" off={!isReady} onClick={goOn}>
          Continue
        </Button>
      </span>
    </form>
  );
}

interface NewProps {
  name: string;
  setName: (name: string) => void;
  color: Color;
  setColor: (color: Color) => void;
}

function New({ name, setName, color, setColor }: NewProps) {
  const faces = useFaces(name.trim());
  return (
    <>
      <label className="grid gap-1 text-2">
        <span className="font-2">Your name</span>
        <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
          <input
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full outline-none"
          />
        </span>
        <span className="text-soft">Others in a project see it.</span>
      </label>
      <fieldset className="text-2">
        <legend className="pb-1 font-2">Your color</legend>
        <div className="-ml-1 flex flex-wrap gap-1">
          {colors.map((one, i) => (
            <Pick key={one} name="color" label={one} on={one === color} pick={() => setColor(one)} face={faces?.[i]} />
          ))}
        </div>
      </fieldset>
    </>
  );
}

interface PeopleProps {
  people: readonly Person[];
  picked: string | undefined;
  pick: (id: string) => void;
}

const People = ({ people, picked, pick }: PeopleProps) => (
  <fieldset aria-label="People" className="-mx-2 grid text-2">
    {people.map(({ id, name, face, projects }) => (
      <Pick key={id} name="person" on={id === picked} pick={() => pick(id)} face={face}>
        <span className="grid">
          <span className="truncate">{name}</span>
          <span className="truncate text-1 text-soft">{projects.join(', ')}</span>
        </span>
      </Pick>
    ))}
  </fieldset>
);

interface PickProps {
  /** What it is one of. */
  name: string;
  /** What it is, when nothing beside its picture says it. */
  label?: string;
  on: boolean;
  pick: () => void;
  face: Shown | undefined;
  children?: ReactNode;
}

/** One picture to choose, which the arrows of the keyboard do as well. */
const Pick = ({ name, label, on, pick, face, children }: PickProps) => (
  <label
    title={label}
    className={`relative flex items-center gap-2 rounded-2 ${children === undefined ? 'p-1' : 'px-2 py-1'} ${on ? 'bg-blue-wash' : 'hover:bg-sunk'}`}
  >
    <input
      type="radio"
      name={name}
      aria-label={label}
      checked={on}
      onChange={pick}
      className="absolute inset-0 cursor-pointer appearance-none rounded-2"
    />
    {face && <Face face={face} alone />}
    {children}
  </label>
);
