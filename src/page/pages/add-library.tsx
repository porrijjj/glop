/** Adds a library: the address of its repo, what that lists, and only then the button. Nothing but this field gives an address. */
import { useId, useRef, useState, type Ref } from 'react';
import { useAddingLibrary, useFound } from '#page/data/adding-library.ts';
import { Button } from '#page/pieces/button.tsx';
import { Loading } from '#page/pieces/loading.tsx';
import { Panel, useOpen } from '#page/pieces/panel.tsx';
import { Failed } from './updates.tsx';

const ADD = 'Add library';

interface Props {
  onAdded: (library: string) => void;
  /** Around its button. */
  ref: Ref<HTMLSpanElement>;
}

export function AddLibrary({ onAdded, ref }: Props) {
  const id = useId();
  const { open, onBeforeToggle, onToggle } = useOpen();
  const panel = useRef<HTMLDivElement>(null);
  const adding = useAddingLibrary((library) => {
    panel.current?.closest<HTMLElement>('[popover]')?.hidePopover();
    onAdded(library);
  });
  return (
    <span ref={ref}>
      <Button opens={{ id, kind: 'dialog', open }}>{ADD}</Button>
      <Panel
        id={id}
        label={ADD}
        kind="dialog"
        place="hangs-end"
        open={open}
        onBeforeToggle={onBeforeToggle}
        onToggle={(event) => {
          onToggle(event);
          if (event.newState === 'open') event.currentTarget.querySelector('input')?.focus();
          else adding.reset();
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
  const { address, found, isReading, failed, read } = useFound(typed);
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
        onChange={(now) => {
          setTyped(now);
          adding.reset();
        }}
      />
      <div>
        <div aria-live="polite" className={`relative not-empty:mb-3 ${isReading ? 'min-h-ring' : ''}`}>
          {found && <Found name={found.name} extensions={found.extensions} isChanged={adding.changed === address} />}
          <Failed why={adding.failed ?? failed} />
          <Loading loading={isReading} icon="layers" clear />
        </div>
        <p className="text-1 text-soft">Extensions can run code on your computer. Only add libraries you trust.</p>
      </div>
      <span className="flex justify-end gap-2">
        <Button onClick={(event) => event.currentTarget.closest<HTMLElement>('[popover]')?.hidePopover()}>
          Cancel
        </Button>
        {/* It stays on while it sends, or the browser couldn't give the focus back to what opened this */}
        <Button
          look="main"
          off={!found}
          onClick={() => found && !adding.isAdding && adding.add({ address, seen: found.seen })}
        >
          {ADD}
        </Button>
      </span>
    </form>
  );
}

const Address = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
    <input
      type="text"
      inputMode="url"
      autoComplete="off"
      spellCheck={false}
      aria-label="Repo URL"
      placeholder="https://github.com/OWNER/NAME"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="w-full outline-none"
    />
  </span>
);

interface FoundProps {
  name: string;
  extensions: readonly { id: string; name: string }[];
  /** Whether it was something else when somebody wanted to add it. */
  isChanged: boolean;
}

const Found = ({ name, extensions, isChanged }: FoundProps) => (
  <div className="grid gap-1 wrap-anywhere">
    <p className="font-2">{name}</p>
    <p className="text-1 text-soft">
      {extensions.length} {extensions.length === 1 ? 'extension' : 'extensions'}
      {extensions.length > 0 && `: ${extensions.map((one) => one.name).join(', ')}`}
    </p>
    {isChanged && <p className="text-1">This library has changed. Check it before you add it.</p>}
  </div>
);
