/** The box in which somebody writes a comment. Outside of it, what is in it is Markdown. */
import { history } from 'prosemirror-history';
import type { Node } from 'prosemirror-model';
import { EditorState, Selection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { clipboard } from './clipboard.ts';
import { DEEDS, linkTo, nowIn, type Deed, type Now } from './deeds.ts';
import { keys } from './keys.ts';
import { read } from './read.ts';
import { typed } from './typed.ts';
import { write } from './write.ts';

export type { Deed, Now } from './deeds.ts';

export interface Options {
  /** What it is for, which stands in it while it is empty. */
  label: string;
  value: string;
  /** Nothing in it can change now. */
  locked: boolean;
  onChange: (value: string) => void;
  onSend: () => void;
  /** Left out where Escape belongs to what the box is in. */
  onEscape: (() => void) | undefined;
  /** Somebody wants to set a link. */
  onLink: () => void;
  /** How what is chosen looks now. */
  onNow: (now: Now) => void;
}

/** What somebody pasted before the box was there. */
export interface Pasted {
  html: string;
  text: string;
}

const isEmpty = ({ childCount, firstChild }: Node) =>
  childCount === 1 && firstChild?.type.name === 'paragraph' && firstChild.content.size === 0;

const attributesOf =
  ({ label, locked }: Options) =>
  ({ doc }: EditorState) => ({
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-label': label,
    'aria-readonly': String(locked),
    'data-says': label,
    tabindex: '0', // so it keeps the focus while it is locked
    class: `text-box formatted px-3 py-2 outline-none ${isEmpty(doc) ? 'formatted-empty' : ''}`,
  });

/** `now` gives what was asked of the box last. */
function start(text: string, now: () => Options) {
  const doc = read(text);
  const does = keys({ send: () => now().onSend(), link: () => now().onLink() });
  return EditorState.create({ doc, selection: Selection.atEnd(doc), plugins: [typed(), ...does, history()] });
}

export function open(place: HTMLElement, first: Options) {
  let now = first;
  let { value } = first;
  const begin = () => start(value, () => now);
  const tell = () => now.onNow(nowIn(view.state));
  const view: EditorView = new EditorView(place, {
    state: begin(),
    attributes: attributesOf(first),
    editable: () => !now.locked,
    ...clipboard,
    handleDOMEvents: {
      keydown: (_, event) => {
        if (event.isComposing) return true; // while a word is being composed, as in Japanese, the keys belong to that
        if (event.key !== 'Escape') return false;
        // Before the box takes it for itself, since elsewhere it closes what the box is in
        if (now.onEscape) event.preventDefault();
        now.onEscape?.();
        return true;
      },
    },
    dispatchTransaction: (tr) => {
      view.updateState(view.state.apply(tr));
      if (tr.docChanged) {
        const next = write(view.state.doc);
        if (next !== value) now.onChange((value = next));
      }
      tell();
    },
  });
  tell();
  return {
    /** Hears of whatever is different around it, such as the words when another window wrote some. */
    update: (next: Options) => {
      now = next;
      if (next.value !== value) {
        ({ value } = next);
        view.updateState(begin());
        tell();
      }
      view.setProps({ attributes: attributesOf(next) });
    },
    ...handsOf(view),
  };
}

/** What can be done with it from outside. */
function handsOf(view: EditorView) {
  const focus = () => {
    view.focus();
    view.dom.scrollIntoView({ block: 'nearest' });
  };
  const doing =
    <T>(change: (what: T) => void) =>
    (what: T) => {
      if (view.editable) change(what);
      focus();
    };
  return {
    focus,
    /** Has the focus from the plain box it takes the place of. Nothing scrolls, since they may have scrolled on by now. */
    goOn: () => view.focus(),
    does: doing((deed: Deed) => DEEDS[deed](view.state, view.dispatch, view)),
    link: doing((address: string) => linkTo(address)(view.state, view.dispatch, view)),
    insert: doing((text: string) => view.dispatch(view.state.tr.insertText(text).scrollIntoView())),
    paste: ({ html, text }: Pasted) => (html === '' ? view.pasteText(text) : view.pasteHTML(html)),
    close: () => view.destroy(),
  };
}
