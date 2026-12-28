/** What the keys do in the box. Enter always sends, and Shift with Enter always goes on. */
import {
  baseKeymap,
  chainCommands,
  createParagraphNear,
  liftEmptyBlock,
  newlineInCode,
  splitBlock,
} from 'prosemirror-commands';
import { redo, undo } from 'prosemirror-history';
import { undoInputRule } from 'prosemirror-inputrules';
import { keymap } from 'prosemirror-keymap';
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list';
import { TextSelection, type Command } from 'prosemirror-state';
import { DEEDS } from './deeds.ts';
import { schema } from './schema.ts';

const { nodes } = schema;

/** On an empty last line of a block of code. */
const leaveCode: Command = (state, dispatch) => {
  const { $from, empty } = state.selection;
  const { parent } = $from;
  if (!empty || parent.type.spec.code !== true || $from.parentOffset !== parent.content.size) return false;
  if (parent.content.size > 0 && !parent.textContent.endsWith('\n')) return false;
  const { tr } = state;
  if (parent.content.size > 0) tr.delete($from.pos - 1, $from.pos);
  const after = tr.selection.$from.after();
  tr.insert(after, nodes.paragraph.create());
  dispatch?.(tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView());
  return true;
};

/** A second empty line starts a new paragraph, since that is how Markdown writes one. */
const newLine: Command = (state, dispatch) => {
  const { $from, $to } = state.selection;
  if ($from.parent.type !== nodes.paragraph || $from.parent !== $to.parent) return false;
  const { tr } = state;
  tr.deleteSelection();
  const { pos, nodeBefore } = tr.selection.$from;
  if (nodeBefore?.type === nodes.break) tr.delete(pos - 1, pos).split(pos - 1);
  else tr.insert(pos, nodes.break.create());
  dispatch?.(tr.scrollIntoView());
  return true;
};

const goOn = chainCommands(
  leaveCode,
  newlineInCode,
  splitListItem(nodes.item),
  liftEmptyBlock,
  newLine,
  createParagraphNear,
  splitBlock,
);

const { Backspace: back = undo } = baseKeymap;

export const keys = ({ send, link }: { send: () => void; link: () => void }) => [
  keymap({
    Enter: () => {
      send();
      return true;
    },
    'Shift-Enter': goOn,
    Backspace: chainCommands(undoInputRule, back),
    'Mod-z': undo,
    'Shift-Mod-z': redo,
    'Mod-y': redo,
    'Mod-b': DEEDS.bold,
    'Mod-i': DEEDS.italic,
    'Mod-Shift-x': DEEDS.strike,
    'Mod-e': DEEDS.code,
    'Mod-k': () => {
      link();
      return true;
    },
    'Mod-Shift-7': DEEDS.numbers,
    'Mod-Shift-8': DEEDS.bullets,
    'Mod-]': sinkListItem(nodes.item),
    'Mod-[': liftListItem(nodes.item),
  }),
  keymap(baseKeymap),
];
