/** Who somebody is on this computer: a name and a color of their own, or a user who is there already. */
import { useState, type ReactNode } from 'react';
import type { ProjectId } from '#calls/shapes/ids.ts';
import { userColor, type Face as Shown, type User } from '#calls/shapes/records.ts';
import { useBeing, useFaces } from '#page/data/you.ts';
import { Button } from '#page/pieces/button.tsx';
import { Either } from '#page/pieces/either.tsx';
import { Face } from '#page/pieces/face.tsx';
import { SkeletonLine, SkeletonBox, Skeleton } from '#page/pieces/skeleton.tsx';

const colors = userColor.options;
type Color = (typeof colors)[number];
const anyColor = (): Color => colors[Math.floor(Math.random() * colors.length)] ?? 'violet';

type Person = User & { projects: readonly string[] };

interface Way {
  /** `own` is to say a name and a color, and `known` to be one of `people`. */
  id: 'own' | 'known';
  name: string;
  /** The words of the button that does it. */
  go: string;
}

interface Props {
  /** The element that says what this is about. */
  labelledBy: string;
  people: readonly Person[];
  /** The one it starts with first. Without any people, only their own name is left. */
  ways: readonly [Way, Way];
  /** Who they are already, and the project they are in, if any. */
  known?: { you: User; project: ProjectId | undefined };
  onDone?: () => void;
  children: ReactNode;
}

export function UserForm({ labelledBy, people, ways, known, onDone, children }: Props) {
  const { be, sending, failed } = useBeing();
  const [picked, setPicked] = useState<string>(ways[0].id);
  const [name, setName] = useState(known?.you.name ?? '');
  const [color, setColor] = useState(() => userColor.safeParse(known?.you.face.color).data ?? anyColor());
  const [as, setAs] = useState<string>();
  const way = ways.find(({ id }) => id === (people.length === 0 ? 'own' : picked));
  const isOwn = way?.id === 'own';
  const isReady = isOwn ? name.trim() !== '' : as !== undefined;
  const goOn = () => {
    if (isReady && !sending)
      be(isOwn ? { name: name.trim(), color, project: known?.project } : { as }, { onSuccess: () => onDone?.() });
  };
  return (
    <form
      aria-labelledby={labelledBy}
      aria-busy={sending}
      onSubmit={(event) => {
        event.preventDefault();
        goOn();
      }}
      className="grid gap-4"
    >
      {children}
      {people.length > 0 && (
        <div>
          <Either label="User options" options={ways} picked={picked} onPick={setPicked} />
        </div>
      )}
      {isOwn ? (
        <NameAndColor
          name={name}
          setName={setName}
          color={color}
          setColor={setColor}
          inProject={known?.project !== undefined}
        />
      ) : (
        <People people={people} picked={as} pick={setAs} />
      )}
      <Failed why={failed} />
      <span className="justify-self-end">
        {/* It stays on while it sends, or the browser couldn't give the focus back to what opened this */}
        <Button look="main" off={!isReady} going={sending} onClick={goOn}>
          {way?.go}
        </Button>
      </span>
    </form>
  );
}

/** In its place until Glopper has said who is there. */
export const FormComing = () => (
  <Skeleton>
    <div className="grid gap-4">
      <SkeletonBox size="h-control-2 w-menu" />
      <div className="grid gap-1">
        <SkeletonLine length="short" />
        <SkeletonBox size="h-control-2 w-full" />
        <SkeletonLine length="whole" />
        <SkeletonLine length="long" />
      </div>
      <div className="grid gap-1">
        <SkeletonLine length="short" />
        <SkeletonBox size="h-control-2 w-full" />
      </div>
      <span className="justify-self-end">
        <SkeletonBox size="h-control-2 w-share" />
      </span>
    </div>
  </Skeleton>
);

const Failed = ({ why }: { why: string | undefined }) =>
  why !== undefined && (
    <p role="alert" className="text-2 text-red">
      {why}
    </p>
  );

interface NameAndColorProps {
  name: string;
  setName: (name: string) => void;
  color: Color;
  setColor: (color: Color) => void;
  inProject: boolean;
}

function NameAndColor({ name, setName, color, setColor, inProject }: NameAndColorProps) {
  const faces = useFaces(name.trim());
  return (
    <>
      <label className="grid gap-1 text-2">
        <span className="font-2">Name</span>
        <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
          <input
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="w-full outline-none"
          />
        </span>
        <span className="text-soft">
          {inProject
            ? 'Updates this project right away if you are on its team, and other projects the next time you edit them.'
            : 'Visible to others in each project you edit.'}
        </span>
      </label>
      <fieldset className="text-2">
        <legend className="pb-1 font-2">Color</legend>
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
  <fieldset aria-label="Existing users" className="-mx-2 grid text-2">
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
    className={`relative flex items-center gap-2 rounded-2 ${children === undefined ? 'min-h-row min-w-row p-1' : 'px-2 py-1'} ${on ? 'bg-blue-wash' : 'hover:bg-sunk'}`}
  >
    <input
      type="radio"
      name={name}
      aria-label={label}
      checked={on}
      onChange={pick}
      className="absolute inset-0 cursor-pointer appearance-none rounded-2"
    />
    {face ? (
      <Face face={face} alone />
    ) : (
      <Skeleton silent>
        <SkeletonBox size="size-face" />
      </Skeleton>
    )}
    {children}
  </label>
);
