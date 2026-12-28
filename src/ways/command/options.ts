/** What a call takes, the way somebody types it: words in their order, and options with a name. */
import { z } from 'zod';
import type { AnyCall } from '#calls/call.ts';

/** What a value can be. */
export interface Form {
  /** Stands alone, without a value. */
  readonly isFlag: boolean;
  readonly isMany: boolean;
  readonly isNumber: boolean;
  /** Names a file, so it can be typed from the folder somebody is in. */
  readonly isPath: boolean;
  /** Names one that somebody has, wherever it is, and not one that Glopper knows already. */
  readonly isFromAnywhere: boolean;
  /** Names a record, so a record link is as good. */
  readonly isRecord: boolean;
  /** Has fields of its own, so it is typed as JSON. */
  readonly isJson: boolean;
  /** Can also be typed as a text, which says the most important of those fields. */
  readonly isAlsoText: boolean;
  /** Whether it can be taken away. */
  readonly isNothing: boolean;
  /** Takes the place of all there were, so nothing can be left of them. */
  readonly isAll: boolean;
  /** All there is to choose from. Left out when it can be anything. */
  readonly oneOf?: readonly string[];
}

export interface Option extends Form {
  /** What the call has it as. */
  readonly field: string;
  readonly help: string;
  readonly isNeeded: boolean;
  /** It is typed as NAME=VALUE, and this is what each value can be. */
  readonly pairs?: Form;
  /** What each NAME can be. */
  readonly under?: Form;
}

export interface Options {
  /** In the order they are typed. */
  readonly words: readonly Option[];
  /** Whether the last one of them takes all the rest. */
  readonly takesRest: boolean;
  readonly named: readonly Option[];
  /** What gets every other option, under the name it was typed with. */
  readonly others: Option | undefined;
}

type Shape = z.core.JSONSchema.BaseSchema;

const isShape = (one: unknown): one is Shape => typeof one === 'object';
/** All that a value can be, one after another. */
const shapesIn = (shape: Shape): Shape[] =>
  shape.anyOf ? shape.anyOf.filter(isShape).flatMap((one) => shapesIn(one)) : [shape];

function formOf(shapes: readonly Shape[]): Form {
  const is = (...types: readonly unknown[]) => shapes.some(({ type }) => types.includes(type));
  const all = shapes.flatMap(({ items }) => (isShape(items) ? shapesIn(items) : [])).concat(shapes);
  const oneOf = shapes.flatMap((one) => one.enum ?? []).map(String);
  return {
    isFlag: is('boolean'),
    isMany: is('array'),
    isNumber: is('number', 'integer'),
    isPath: all.some((one) => one['isPath'] === true),
    isFromAnywhere: all.some((one) => one['isFull'] === true),
    isRecord: shapes.some((one) => one['isRecord'] === true),
    isJson: shapes.some(({ properties }) => properties !== undefined),
    isAlsoText: is('string'),
    isNothing: is('null'),
    isAll: shapes.some((one) => one['isAll'] === true),
    ...(oneOf.length > 0 && { oneOf }),
  };
}

function optionOf(field: string, shape: Shape, isNeeded: boolean): Option {
  const shapes = shapesIn(shape);
  const pairs = shapes.map((one) => one.additionalProperties).find(isShape);
  const names = shapes.map((one) => one.propertyNames).find(isShape);
  return {
    field,
    help: shape.description ?? '',
    isNeeded,
    ...formOf(shapes),
    ...(pairs && { pairs: formOf(shapesIn(pairs)) }),
    ...(names && { under: formOf(shapesIn(names)) }),
  };
}

const REST = '...';
/** Nobody types these: the project is the one around somebody, and `me` whoever they work as. */
const KNOWN = ['project', 'me'];

export function optionsOf({ takes, fromTerminal = takes, words = [], others, onlyPage = [] }: AnyCall): Options {
  const { properties = {}, required = [] } = z.toJSONSchema(fromTerminal, { io: 'input' });
  const all = Object.entries(properties)
    .filter(([field]) => ![...KNOWN, ...onlyPage].includes(field))
    .map(([field, shape]) => optionOf(field, isShape(shape) ? shape : {}, required.includes(field)));
  const order = words.map((word) => word.replace(REST, ''));
  return {
    words: order.flatMap((field) => all.find((one) => one.field === field) ?? []),
    takesRest: words.at(-1)?.endsWith(REST) ?? false,
    named: all.filter(({ field }) => !order.includes(field)),
    others: all.find(({ field }) => field === others),
  };
}

const typed = (field: string) => field.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** What people type for a call. */
export const commandFor = (call: string): string => typed(call);
/** What people type for it. */
export const nameOf = (field: string): string => `--${typed(field)}`;
/** What stands for it where it is only a word. */
export const wordFor = (field: string): string => typed(field).toUpperCase();
