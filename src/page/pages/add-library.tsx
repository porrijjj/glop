/** Adds a library: the address of its repo, what that lists, and only then the button. Nothing but this field gives an address. */
import { useEffect, useId, useRef, useState, type Ref } from 'react';
import { useAddingLibrary, useFound } from '#page/data/adding-library.ts';
import { Button } from '#page/pieces/button.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { SkeletonLine, Skeleton } from '#page/pieces/skeleton.tsx';
import { deedOf } from './extension-rows.tsx';
import { Failed } from './updates.tsx';
import { Retry } from './with-retry.tsx';

export const ADD = 'Add library';

interface Props {
  onAdded: (library: string) => void;
  /** Whether somebody came here with a button to add one. */
  isAsked: boolean;
  /** Hears that the form is open. */
  onOpened: () => void;
  /** Around its button. */
  ref: Ref<HTMLSpanElement>;
}

export function AddLibrary({ onAdded, isAsked, onOpened, ref }: Props) {
  const id = useId();
  const { open, onBeforeToggle, onToggle } = useOpen();
  const panel = useRef<HTMLDivElement>(null);
  const adding = useAddingLibrary((library) => {
    panel.current?.closest<HTMLElement>('[popover]')?.hidePopover();
    onAdded(library);
  });
  const own = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    // The same as a press, so it lies at its button and gives the focus back to it
    const isOpen = panel.current !== null;
    if (!isAsked || isOpen) return;
    const button = own.current?.querySelector('button');
    button?.focus();
    button?.click();
  }, [isAsked]);
  return (
    <span ref={ref}>
      <span ref={own} className="contents">
        <Button opens={{ id, kind: 'dialog', open }}>{ADD}</Button>
      </span>
      <Panel
        id={id}
        label={ADD}
        kind="dialog"
        place="hangs-end"
        open={open}
        onBeforeToggle={onBeforeToggle}
        onToggle={(event) => {
          onToggle(event);
          if (event.newState === 'open') {
            event.currentTarget.querySelector('input')?.focus();
            onOpened();
          } else adding.reset();
        }}
      >
        <div ref={panel} className="p-2">
          <div className="w-glance max-w-full">
            <Form adding={adding} />
          </div>
        </div>
      </Panel>
    </span>
  );
}

function Form({ adding }: { adding: ReturnType<typeof useAddingLibrary> }) {
  const [typed, setTyped] = useState('');
  const { address, found: now, isReading, failed, canRetry, read } = useFound(typed);
  const found = adding.isFinal ? undefined : now;
  return (
    <form
      aria-label={ADD}
      aria-busy={adding.isAdding}
      onSubmit={(event) => {
        event.preventDefault();
        read(); // and no more, or holding Enter would add what nobody has seen
      }}
      className="grid gap-3"
    >
      <Address
        value={typed}
        off={adding.isAdding}
        onChange={(value) => {
          setTyped(value);
          adding.reset();
        }}
      />
      <div>
        <div aria-live="polite" className="not-empty:mb-3">
          {found && <Found name={found.name} extensions={found.extensions} isChanged={adding.changed === address} />}
          <Failed why={adding.failed ?? failed} />
          {isReading && <FoundComing />}
        </div>
        <p className="text-1 text-soft">Only add libraries you trust.</p>
      </div>
      <span className="flex justify-end gap-2">
        <Button onClick={(event) => event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()}>
          Cancel
        </Button>
        {adding.failed === undefined && failed !== undefined && canRetry && <Retry isRetrying={false} onRetry={read} />}
        {/* It stays on while it sends, or the browser couldn't give the focus back to what opened this */}
        <Button
          look="main"
          off={!found}
          going={adding.isAdding}
          onClick={() => {
            if (found && !adding.isAdding) adding.add({ address, seen: found.seen });
          }}
        >
          {adding.isAdding ? deedOf.add.running : ADD}
        </Button>
      </span>
    </form>
  );
}

interface AddressProps {
  value: string;
  onChange: (value: string) => void;
  /** Nobody writes in it while what it names is being added. */
  off: boolean;
}

const Address = ({ value, onChange, off }: AddressProps) => (
  <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
    <input
      type="text"
      inputMode="url"
      autoComplete="off"
      spellCheck={false}
      aria-label="GitHub repo URL"
      placeholder="https://github.com/OWNER/NAME"
      value={value}
      readOnly={off}
      onChange={(event) => onChange(event.target.value)}
      className="w-full outline-none"
    />
  </span>
);

interface FoundProps {
  name: string;
  /** The repo is what somebody trusts, so it stands beside each name. */
  extensions: readonly { id: string; name: string; repo: string }[];
  /** Whether it was something else when somebody wanted to add it. */
  isChanged: boolean;
}

const FoundComing = () => (
  <Skeleton>
    <div className="grid gap-1">
      <SkeletonLine />
      <span className="text-1">
        <SkeletonLine length="long" />
      </span>
    </div>
  </Skeleton>
);

const Found = ({ name, extensions, isChanged }: FoundProps) => (
  <div className="grid gap-1 wrap-anywhere">
    <p className="font-2">{name}</p>
    <p className="text-1 text-soft">
      {extensions.length} {extensions.length === 1 ? 'extension' : 'extensions'}
    </p>
    {extensions.length > 0 && (
      <ul className="grid gap-1">
        {extensions.map(({ id, name: called, repo }) => (
          <li key={id} className="flex flex-wrap items-baseline gap-x-2">
            {called}
            <span className="text-1 text-soft">{repo.replace('https://github.com/', '')}</span>
          </li>
        ))}
      </ul>
    )}
    {isChanged && <p className="text-1">This library changed. Look it over before adding.</p>}
  </div>
);
