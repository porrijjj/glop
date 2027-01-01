/**
 * How the values of a project's properties are calculated, as Glopper, its extensions and the project itself define it, in an
 * order in which each stands behind all that it asks about. A mistake takes out only what depends on it.
 */
import { overlaps } from '#backend/rules/calculated.ts';
import { lookOf } from '#backend/rules/calculation.ts';
import { turns, walk } from '#backend/rules/graph.ts';
import { joined } from '#backend/rules/lists.ts';
import { onPage } from '#backend/rules/sentence.ts';
import { asksOf, type Calculation, goesOn, nameIn } from './calculation.ts';
import { type Defined, define } from './defined.ts';
import { Defining, isDefined } from './defining.ts';
import { type Around, OF_GLOPPER } from './known-properties.ts';
import { type Fault, Wrong } from './wrong.ts';

/** A share that goes on has one place in the order for all types of records, since those of each can be inside the others. */
const keyOf = (one: Calculation) => (goesOn(one) ? one.property : `${one.property} ${one.type}`);

type Needed = readonly [property: string, type: string];

/** All that one asks about, whether that is calculated or not. */
function neededFor(one: Calculation): Needed[] {
  const { from, type, types } = one;
  if (from === 'itself') return [];
  const name = nameIn(one);
  const isThrough = 'through' in lookOf(from);
  const asks = [...asksOf(one), ...(name === undefined || isThrough ? [] : [name])];
  return [
    ...(name !== undefined && isThrough ? [[name, type] as const] : []),
    ...types.flatMap((other) => asks.map((property) => [property, other] as const)),
  ];
}

type ByKey = ReadonlyMap<string, readonly Calculation[]>;

function walked(of: ByKey) {
  const all = Map.groupBy([...of.values()].flat(), ({ property }) => property);
  const foundFor = ([property, type]: Needed) =>
    (all.get(property) ?? []).filter((one) => overlaps(one.type, type)).map(keyOf);
  const leadsTo = (one: Calculation) =>
    neededFor(one)
      .flatMap(foundFor)
      .filter((key) => !goesOn(one) || key !== one.property);
  return walk(new Map(Array.from(of, ([key, own]) => [key, own.flatMap(leadsTo)])));
}

export class Calculations {
  readonly #defining: Defining;
  /** The IDs that those were added with, by the ones they have in the project. */
  readonly #addedAs: ReadonlyMap<string, string>;
  /** Those that nothing is wrong with, by their IDs in the project. */
  readonly defined: Map<string, Defined>;
  /** What is wrong with a property, by the ID it was added with. */
  readonly wrong = new Map<string, Fault>();

  constructor(around: Around) {
    const defining = new Defining(around);
    this.#defining = defining;
    this.defined = new Map(
      [...OF_GLOPPER.keys()].flatMap((id) => {
        const of = defining.known(id);
        return of ? [[id, define(defining, of)]] : [];
      }),
    );
    const added = around.properties.all.flatMap(({ id, wrong }) => {
      const of = defining.known(id);
      return of ? { id, wrong, of } : [];
    });
    this.#addedAs = new Map(added.map(({ id, of }) => [of.id, id]));
    for (const { id, of, wrong } of added) {
      if (wrong === undefined) this.#define(id);
      else this.#takeOut(of.id, { why: wrong });
    }
    this.#takeOutLoops();
    while (this.#takeOutLost());
  }

  #define(id: string): void {
    const of = this.#defining.known(id);
    if (!of) return;
    try {
      this.defined.set(of.id, define(this.#defining, of, id));
    } catch (error) {
      if (!(error instanceof Wrong)) throw error;
      this.#takeOut(of.id, error.fault);
    }
  }

  #takeOut(property: string, fault: Fault): void {
    const id = this.#addedAs.get(property);
    if (id === undefined) throw new Error(`types.json: ${property} ${onPage(fault.why)}`);
    this.wrong.set(id, fault);
    this.defined.delete(property);
  }

  #nameOf = (property: string): string =>
    this.#defining.known(this.#addedAs.get(property) ?? property)?.name ?? property;

  #nests = (property: string) => this.#defining.known(this.#addedAs.get(property) ?? property)?.nests === true;

  #all = (): ByKey =>
    Map.groupBy(
      [...this.defined.values()].flatMap(({ calculations }) => calculations),
      keyOf,
    );

  #takeOutLoops(): void {
    const all = this.#all();
    for (const loop of walked(all).loops)
      for (const [first = '', ...others] of turns([
        ...new Set(loop.flatMap((key) => all.get(key)?.[0]?.property ?? [])),
      ])) {
        const through = others.length > 0 ? ` through ${joined(others.map(this.#nameOf))}` : '';
        this.#takeOut(first, {
          why: `is calculated from itself${through}. Remove ${loop.length > 1 ? 'one of these references' : 'this reference'}`,
        });
      }
  }

  /** Whether a wrong property would be calculated for this type. What it has saved is still right. */
  #isLost = ([property, type]: Needed): boolean => {
    const id = this.#addedAs.get(property) ?? '';
    const from = Object.entries(this.#defining.known(id)?.types ?? {});
    return this.wrong.has(id) && from.some(([one, its]) => overlaps(one, type) && isDefined(its));
  };

  /** Whether there was one that asks about a wrong one. Others can ask about that one in turn. */
  #takeOutLost(): boolean {
    const found = [...this.#all().values()].flat().flatMap((one) => {
      const lost = neededFor(one).find(this.#isLost);
      return lost === undefined ? [] : [[one.property, lost[0]] as const];
    });
    for (const [property, other] of found) {
      const why = `uses ${this.#nameOf(other)}, which has to be fixed first`;
      this.#takeOut(property, { ...this.wrong.get(this.#addedAs.get(other) ?? ''), why });
    }
    return found.length > 0;
  }

  /** What sits under what is worked out for all records at once, since one of them can be missing or lead back to itself. */
  get inOrder(): readonly Calculation[] {
    const all = this.#all();
    return walked(all)
      .order.flatMap((key) => all.get(key) ?? [])
      .filter(({ property, from }) => from === 'itself' || !this.#nests(property));
  }
}
