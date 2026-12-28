/** What becomes something else as soon as somebody has typed it, such as "- " or the second ` around some code. */
import { InputRule, inputRules } from 'prosemirror-inputrules';
import type { Attrs, MarkType } from 'prosemirror-model';
import type { Transaction } from 'prosemirror-state';
import { setApart, toBlock, toList, toQuote } from './lines.ts';
import { schema } from './schema.ts';

const { nodes, marks } = schema;
/** How a new line stands in what a rule reads. */
const LINE = '\uFFFC';
const NOT_IN_CODE = { inCodeMark: false };

/** Something at the start of a line. */
const atStart = (sign: string, turn: (tr: Transaction, signs: readonly string[]) => boolean) =>
  new InputRule(
    new RegExp(`(?:^|${LINE})${sign}$`, 'u'),
    (state, [all, ...signs], start, end) => {
      if (state.doc.resolve(start).parent.type !== nodes.paragraph) return null;
      const tr = state.tr.delete(start + (all.startsWith(LINE) ? 1 : 0), end);
      setApart(tr);
      return turn(tr, signs) ? tr : null;
    },
    NOT_IN_CODE,
  );

/** Something around words. The first group is what stands before them, and the second is the words. */
const around = (rule: RegExp, type: MarkType, attrsOf?: (signs: readonly string[]) => Attrs) =>
  new InputRule(
    rule,
    (state, [all, sign = '', words = '', ...rest], start, end) => {
      const from = start + all.indexOf(sign + words);
      const to = from + sign.length + words.length;
      if (!state.doc.resolve(from).parent.type.allowsMarkType(type)) return null;
      const tr = state.tr.delete(to, end).delete(from, from + sign.length);
      return tr.addMark(from, from + words.length, type.create(attrsOf?.(rest))).removeStoredMark(type);
    },
    NOT_IN_CODE,
  );

/** Never right after a letter, so `snake_case_name` stays as it is. */
const FREE = String.raw`(?:^|[^\p{L}\p{N}*_~\\])`;
const wordsIn = (sign: string) => String.raw`(?!\s)([^${LINE}${sign}]*[^\s${LINE}${sign}])`;

export const typed = () =>
  inputRules({
    rules: [
      atStart(String.raw`([-+*])\s`, (tr, [sign]) => toList(tr, nodes.bullets, { sign })),
      atStart(String.raw`(\d{1,9})([.)])\s`, (tr, [start, sign]) =>
        toList(tr, nodes.numbers, { start: Number(start), sign }),
      ),
      atStart(String.raw`>\s`, toQuote),
      atStart(String.raw`(#{1,6})\s`, (tr, [signs = '']) => toBlock(tr, nodes.heading, { level: signs.length })),
      atStart('```', (tr) => toBlock(tr, nodes.lines)),
      around(new RegExp(String.raw`${FREE}(\*\*|__)${wordsIn('*_')}\1$`, 'u'), marks.bold),
      around(new RegExp(String.raw`${FREE}(\*|_)${wordsIn('*_')}\1$`, 'u'), marks.italic),
      around(new RegExp(`${FREE}(~~)${wordsIn('~')}~~$`, 'u'), marks.strike),
      around(new RegExp(`(?:^|[^\`])(\`)([^${LINE}\`]+)\`$`, 'u'), marks.code),
      around(
        new RegExp(String.raw`(\[)([^${LINE}\]]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)$`, 'u'),
        marks.link,
        ([href]) => ({
          href,
        }),
      ),
    ],
  });
