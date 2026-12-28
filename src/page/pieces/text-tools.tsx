/** The buttons over what somebody writes. Whatever they do, the keyboard goes on in the words. */
import { use, useId, useState, type ReactNode, type Ref, type RefObject } from 'react';
import { AttachButton, type Attached } from './attached.tsx';
import { Button } from './button.tsx';
import type { MenuRow, MenuRows } from './choices.ts';
import type { Deed, Now } from './editor/open.ts';
import { EmojiButton, InTextContext } from './emoji.tsx';
import { Menu } from './menu.tsx';
import { Panel, useOpen } from './panel.tsx';
import type { Writing } from './words-field.tsx';

const IS_MAC = /mac/iu.test(navigator.platform);
/** The keys that do the same, as people read them on their computer. */
const keysOf = (key: string, shift = false) =>
  IS_MAC ? `${shift ? '⇧' : ''}⌘${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`;

interface Tool extends Pick<MenuRow, 'name' | 'drawn'> {
  id: Deed;
  says: string;
}
const LOOKS: readonly Tool[] = [
  { id: 'bold', name: 'Bold', drawn: <strong className="font-3">Bold</strong>, says: keysOf('B') },
  { id: 'italic', name: 'Italic', drawn: <em>Italic</em>, says: keysOf('I') },
  { id: 'strike', name: 'Strikethrough', drawn: <del>Strikethrough</del>, says: keysOf('X', true) },
];
const LISTS: readonly Tool[] = [
  { id: 'bullets', name: 'Bulleted list', says: keysOf('8', true) },
  { id: 'numbers', name: 'Numbered list', says: keysOf('7', true) },
];

interface Props {
  /** How what is chosen looks now. None until the words can have looks. */
  now: Now | undefined;
  writing: RefObject<Writing | null>;
  /** Around the button for a link. */
  link: Ref<HTMLSpanElement>;
  /** Adds files. Left out where none can be. */
  onAdd: Attached['onAdd'] | undefined;
}

export function TextTools({ now, writing, link, onAdd }: Props) {
  const picker = use(InTextContext);
  const off = now === undefined;
  const isOn = (id: Deed) => now?.list === id || (id !== 'bullets' && id !== 'numbers' && now?.[id] === true);
  const rows = (tools: readonly Tool[]): MenuRows => ({
    kind: 'deeds',
    rows: tools.map((tool) => ({
      ...tool,
      ...(isOn(tool.id) && { sign: 'check' }),
      onChoose: () => writing.current?.does(tool.id),
    })),
  });
  const menu = { look: 'bare', arrow: true, off } as const;
  return (
    <Keeping>
      <Menu
        {...menu}
        icon="bold"
        label="Text formatting"
        name="Text formatting"
        rows={rows(LOOKS)}
        on={LOOKS.some(({ id }) => isOn(id))}
      />
      <Menu {...menu} icon="bullets" label="List" name="List" rows={rows(LISTS)} on={now?.list !== undefined} />
      <Button
        look="bare"
        icon="code"
        label={`Code (${keysOf('E')})`}
        on={now?.code ?? false}
        off={off}
        onClick={() => writing.current?.does('code')}
      />
      <span ref={link} className="contents">
        <LinkButton address={now?.link} off={off} onLink={(address) => writing.current?.link(address)} />
      </span>
      {onAdd && <AttachButton onAdd={onAdd} />}
      {picker && (
        <EmojiButton
          look="bare"
          icon="emoji"
          label="Emoji"
          off={off}
          picker={picker}
          onPick={(emoji) => writing.current?.insert(emoji)}
        />
      )}
    </Keeping>
  );
}

/** A click on one of them leaves the focus where it is. */
const Keeping = ({ children }: { children: ReactNode }) => (
  <div
    role="toolbar"
    tabIndex={-1}
    aria-label="Formatting"
    onMouseDown={(event) => {
      if (!(event.target instanceof HTMLElement && event.target.closest('[popover]'))) event.preventDefault();
    }}
    className="flex items-center gap-1 px-2 pt-2 outline-none"
  >
    {children}
  </div>
);

interface LinkProps {
  /** Where the link leads that somebody is in. */
  address: string | undefined;
  off: boolean;
  /** Without an address the link goes. */
  onLink: (address: string) => void;
}

function LinkButton({ address, off, onLink }: LinkProps) {
  const id = useId();
  const { open, onToggle, onBeforeToggle } = useOpen();
  const send = (to: string) => {
    document.querySelector<HTMLElement>(`#${CSS.escape(id)}`)?.hidePopover();
    onLink(to);
  };
  return (
    <>
      <Button
        look="bare"
        icon="link"
        label={`Link (${keysOf('K')})`}
        on={address !== undefined}
        off={off}
        opens={{ id, kind: 'dialog', open }}
      />
      <Panel
        id={id}
        label="Link"
        kind="dialog"
        open={open}
        onBeforeToggle={onBeforeToggle}
        onToggle={(event) => {
          onToggle(event);
          if (event.newState === 'open') event.currentTarget.querySelector('input')?.focus();
        }}
      >
        <LinkForm address={address} onSend={send} />
      </Panel>
    </>
  );
}

function LinkForm({ address, onSend }: { address: string | undefined; onSend: (address: string) => void }) {
  const [typed, setTyped] = useState(address ?? '');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(typed);
      }}
      className="grid w-glance max-w-full gap-2 p-1"
    >
      <span className="field flex min-h-control-2 items-center rounded-2 border border-line bg-raised px-3">
        <input
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          aria-label="Link URL"
          placeholder="https://"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          className="w-full outline-none"
        />
      </span>
      <span className="flex justify-end gap-2">
        {address !== undefined && (
          <Button look="plain" onClick={() => onSend('')}>
            Remove link
          </Button>
        )}
        <Button look="main" onClick={() => onSend(typed)}>
          {address === undefined ? 'Add link' : 'Save'}
        </Button>
      </span>
    </form>
  );
}
