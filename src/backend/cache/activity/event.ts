/** One thing that happened, as an item of its own. */
import { filled, type Item } from '#backend/cache/item.ts';
import type { AssetEvent } from '#backend/files/events.ts';
import { calledOf } from '#backend/files/who.ts';
import { addressOf, asFile } from '#backend/rules/files.ts';
import type { Response } from '#backend/rules/comments.ts';
import type { ListedFile, Result } from '#backend/rules/shapes.ts';

type Commented = Extract<AssetEvent, { what: 'commented' }>;

/** What there is to know about a comment besides its words and files. */
interface Said extends Pick<Commented, 'answers' | 'resolved' | 'edited' | 'deleted' | 'buttons'> {
  readonly id: string;
  /** With the name the asset gives it now, if it still lists it with one. */
  readonly file?: NonNullable<Commented['file']> & { readonly name?: string };
}

export interface Happening {
  readonly id: string;
  readonly at: Date;
  /** What puts it in order, whenever it happened. */
  readonly order: Date;
  readonly kind: 'moved' | 'assigned' | 'updated' | 'plan' | 'review' | 'comment';
  readonly says: string;
  /** Left out when nobody knows. */
  readonly who?: AssetEvent['who'];
  /** Whoever it was given to, whose name ends what it says. */
  readonly whom?: string;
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
  /** Only of a comment or a reply that asked for one. */
  readonly response?: Response;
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
    words: [says, text ?? ''],
    facts: {
      ...who?.info, // it can say anything, but not what the event itself is
      kind,
      type: owner.type, // an event goes by what it is about
      ...(owner.assetType !== undefined && { 'asset-type': owner.assetType }),
      ...(more.response && { response: more.response }),
      ...(who && { by: calledOf(who) }),
      ...(isLate && { at: at.getTime() }),
    },
    row: filled<unknown>({ who, text, ...(isLate && { at: at.toISOString() }), ...more }),
  };
}
