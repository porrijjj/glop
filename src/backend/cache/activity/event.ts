/** One thing that happened, as an item of its own. */
import { type Facts, filled, type Item } from '#backend/cache/item.ts';
import { withoutNames } from '#backend/cache/said-names.ts';
import type { AssetEvent } from '#backend/files/events.ts';
import { calledOf } from '#backend/files/who.ts';
import { addressOf, asFile } from '#backend/rules/files.ts';
import type { Asked } from '#backend/rules/comments.ts';
import { infoProperties } from '#backend/rules/event-info.ts';
import { pairsOf } from '#backend/rules/reactions.ts';
import type { ListedFile, Result } from '#backend/rules/shapes.ts';

type Commented = Extract<AssetEvent, { what: 'commented' }>;

/** A question as it is now, with whoever chose each option. */
interface Question extends Asked {
  /** Whoever has to answer it, also once they have. */
  readonly for: readonly string[];
  readonly options: readonly { readonly text: string; readonly by: readonly string[] }[];
  /** Whoever says something else, in a reply. */
  readonly other: readonly string[];
}

/** What there is to know about a comment besides its words and files. */
interface Said extends Pick<Commented, 'answers' | 'resolved' | 'edited' | 'deleted' | 'reactions'> {
  readonly id: string;
  readonly question?: Question;
  /** With the name the asset gives it now, if it still lists it with one. */
  readonly file?: NonNullable<Commented['file']> & { readonly name?: string };
}

export interface Happening {
  readonly id: string;
  readonly at: Date;
  /** What puts it in order, whenever it happened. */
  readonly order: Date;
  readonly kind: 'moved' | 'assigned' | 'property' | 'updated' | 'plan' | 'review' | 'comment' | 'comment-action';
  /** With the ID of whatever it names, see `said-names.ts`. */
  readonly says: string;
  /** Left out when nobody knows. */
  readonly who?: AssetEvent['who'];
  /** The value that a property got, which ends what it says. */
  readonly set?: {
    /** The ID it has in the project. */
    readonly property: string;
    /** What the cache would keep of a record with that value. */
    readonly facts: Facts;
    /** What it says before the value. */
    readonly says: string;
  };
  /** Where the record stood then, by the ID its status has in the project. */
  readonly status?: string;
  /** Where the step it is about stood then. */
  readonly workflow?: string;
  readonly text?: string | undefined;
  readonly files?: readonly ListedFile[] | undefined;
  /** The files somebody made for a step, by their paths in the folder of the asset. */
  readonly made?: { readonly step: string; readonly files: readonly string[] };
  /** What a reviewer saw. */
  readonly results?: readonly Result[];
  /** The files those are about, with what is recorded about them. */
  readonly beside?: readonly ListedFile[];
  readonly comment?: Said;
  /** Of an answer to a question: the comment that this is in, also when a reply asks it. */
  readonly answered?: string;
}

/** What somebody made for a step. */
export const madeFor = (step: string, files: readonly (string | ListedFile)[]): Pick<Happening, 'made'> => ({
  made: { step, files: files.map((file) => addressOf(asFile(file))) },
});

export interface Owner {
  readonly id: string;
  readonly type: string;
  /** Only of an asset. */
  readonly assetType?: string;
}

const factsOf = ({ stands, for: whom }: Question) => ({ question: stands, for: whom });

/** Somebody can write anything there by hand, also the names of other properties of an event. */
const infoIn = (who: Happening['who']) =>
  Object.fromEntries(
    infoProperties.flatMap(({ id }) => {
      const said = who?.info?.[id];
      return said === undefined ? [] : [[id, said]];
    }),
  );

export function eventItem(owner: Owner, happening: Happening): Item {
  const { id, at, order, kind, says, who, text, ...more } = happening;
  const isLate = at.getTime() !== order.getTime();
  return {
    id: `${owner.id}/${id}`,
    kind: 'activity',
    type: 'event',
    record: owner.id,
    name: says,
    order: order.toISOString(),
    words: [withoutNames(says), text ?? ''],
    facts: {
      ...infoIn(who),
      kind,
      type: owner.type, // an event goes by what it is about
      ...(owner.assetType !== undefined && { 'asset-type': owner.assetType }),
      ...(more.comment?.question && factsOf(more.comment.question)),
      ...(more.comment?.reactions && { reactions: pairsOf(more.comment.reactions) }),
      ...(who && { by: calledOf(who) }),
      ...(isLate && { when: at.getTime() }),
    },
    row: filled<unknown>({ who, text, ...(isLate && { at: at.toISOString() }), ...more }),
  };
}
