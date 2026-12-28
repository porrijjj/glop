/** Turns the lines somebody is in into something else, such as a list. */
import type { Attrs, NodeType } from 'prosemirror-model';
import { wrapRangeInList } from 'prosemirror-schema-list';
import type { Transaction } from 'prosemirror-state';
import { canJoin } from 'prosemirror-transform';
import { schema } from './schema.ts';

const { nodes } = schema;

/** Makes a paragraph of each of these lines, so what becomes of them is not what the others in that paragraph become. */
export function setApart(tr: Transaction): void {
  const { $from, $to } = tr.selection;
  const breaks: number[] = [];
  tr.doc.nodesBetween($from.start(), $to.end(), (node, at) => {
    if (node.type === nodes.break) breaks.push(at);
  });
  const first = breaks.findLast((at) => at < $from.pos) ?? -1;
  const last = breaks.find((at) => at >= $to.pos) ?? Infinity;
  for (const at of breaks.toReversed()) if (at >= first && at <= last) tr.delete(at, at + 1).split(at);
}

export function toList(tr: Transaction, type: NodeType, attrs: Attrs | null = null): boolean {
  const range = tr.selection.$from.blockRange(tr.selection.$to);
  if (!range || !wrapRangeInList(tr, range, type, attrs)) return false;
  const { $from } = tr.selection;
  const depth = Array.from({ length: $from.depth }, (_, i) => $from.depth - i).find(
    (at) => $from.node(at).type === type,
  );
  if (depth === undefined) return true;
  // One right after another of its kind goes on with that
  const start = $from.before(depth);
  if (tr.doc.resolve(start).nodeBefore?.type === type && canJoin(tr.doc, start)) tr.join(start);
  return true;
}

export function toQuote(tr: Transaction): boolean {
  const range = tr.selection.$from.blockRange(tr.selection.$to);
  if (!range) return false;
  tr.wrap(range, [{ type: nodes.quote }]);
  return true;
}

export function toBlock(tr: Transaction, type: NodeType, attrs: Attrs | null = null): boolean {
  const { $from, from, to } = tr.selection;
  const at = $from.index(-1);
  if (!$from.node(-1).canReplaceWith(at, $from.indexAfter(-1), type)) return false;
  tr.setBlockType(from, to, type, attrs);
  return true;
}
