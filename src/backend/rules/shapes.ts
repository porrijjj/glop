/**
 * What the rules are about: what an extension brings, and an asset with its steps. How each of them is saved is in
 * `#backend/files/formats.ts`, and `now.ts` there makes these out of it.
 */
import type { IconName } from '#calls/shapes/icons.ts';
import type { Named } from './lists.ts';

type Ids = readonly string[];
type Data = Readonly<Record<string, unknown>>;

/** Whoever did something, by the ID of a user or any other name. `info` has what else is known, such as an agent's harness. */
export interface Who {
  readonly by: string;
  readonly info?: Readonly<Record<string, string>>;
}

/** What went into a file, or a tool that made it. With a path it is another file of the same list. */
interface Origin {
  readonly name?: string;
  readonly link?: string;
  readonly path?: string;
  readonly author?: string;
  readonly version?: string;
  /** Whether it was edited before it went into the file. */
  readonly changed?: boolean;
  /** The page it was really downloaded from, when that isn't the author's own. */
  readonly via?: string;
  readonly note?: string;
  readonly license?: {
    readonly name: string;
    readonly link?: string;
    readonly copy?: string;
    readonly credit?: string;
  };
}
interface Known {
  readonly name?: string;
  readonly note?: string;
  /** None at all, or left out while nobody has said it. */
  readonly sources?: 'none' | readonly Origin[];
  readonly tools?: readonly Origin[];
  readonly properties?: Readonly<Record<string, string | number>>;
}
interface Linked extends Known {
  readonly link: string;
}
interface Placed extends Known {
  readonly path: string;
}
/** A file that is part of a hand-in or a report, as it was then. */
interface Fixed extends Placed {
  readonly sha256: string;
}
/** A file, or a link to another website, with what is known about it. */
export type ListedFile = Linked | Placed;
/** One that nothing is known about can be its path alone. */
export type Files = readonly (string | ListedFile)[];

/** One of the fields that a project or an extension adds. */
export interface Property extends Named {
  readonly kind: 'text' | 'number' | 'share' | 'date' | 'choice';
  readonly icon?: IconName;
  readonly choices?: readonly Named[];
}

/** A tag group. An asset has at most one tag of it, unless it allows several. */
export interface TagGroup extends Named {
  readonly about: string;
  readonly icon?: IconName;
  readonly several?: boolean;
}
export interface Tag extends Named {
  readonly about: string;
  readonly group?: string;
}
/** A tag group with the tags in it, or those of them that can be chosen. */
export interface GroupWithTags<T extends Tag = Tag> {
  readonly group: TagGroup;
  readonly tags: readonly T[];
}

export interface Stage extends Named {
  readonly goal: string;
  readonly done: string;
  /** Whether a step here hands in one main file or several. */
  readonly holds: 'one' | 'several';
  /** Whether links count as files here. */
  readonly links?: boolean;
  /** The tag groups an asset needs a tag of before this stage can be approved. */
  readonly requires?: Ids;
}

/** Which assets and steps a validation or tool is for. */
interface Fitting extends Named {
  readonly types: Ids;
  readonly stages: Ids;
  /** Only for assets with at least one of these. */
  readonly tags?: Ids;
  readonly files?: Files;
}
export interface Validation extends Fitting {
  readonly proves: string;
  readonly on: readonly ('whole' | 'part')[];
  /** Whether a step can't be approved without its result. */
  readonly required: boolean;
  /** Whether its result only counts with a file. */
  readonly evidence: boolean;
}
export interface Tool extends Fitting {
  readonly use: string;
  readonly args?: string;
}

interface Approval {
  readonly by: readonly ('person' | 'agent')[];
  readonly open_results: 'allowed' | 'block';
}

/** What an extension brings to make assets with. How a tool starts is nothing for a rule. */
export interface Extension extends Named {
  readonly asset_types: readonly (Named & {
    readonly about: string;
    /** In the order an asset goes through them. */
    readonly stages: Ids;
    readonly optional?: Ids;
    readonly approval: Approval;
  })[];
  readonly stages: readonly Stage[];
  readonly tags: readonly (Tag & { readonly types: Ids })[];
  readonly tag_groups?: readonly TagGroup[];
  readonly validations: readonly Validation[];
  readonly tools: readonly Tool[];
  readonly file_properties?: readonly Property[];
  /** JSON Schemas for the fields it adds itself. */
  readonly data?: { readonly [Of in 'asset' | 'step' | 'result' | 'review']?: Data };
}

export type Outcome = 'pass' | 'fail' | 'open';
export interface Result {
  readonly at: string;
  readonly validation: string;
  /** What it is about, by its path or address. Without one it is about the whole step. */
  readonly file?: string;
  /** Tells several results of one validation apart. */
  readonly where?: string;
  readonly outcome: Outcome;
  readonly finding: string;
  readonly who?: Who;
  readonly evidence?: readonly (Fixed & { readonly against?: string })[];
  readonly data?: Data;
}
export interface Review {
  readonly at: string;
  readonly who: Who;
  readonly kind: 'person' | 'agent';
  readonly verdict: 'approved' | 'needs changes';
  readonly finding: string;
  /** The validations whose results the reviewer saw. */
  readonly validations: Ids;
  readonly evidence?: readonly Fixed[];
  readonly data?: Data;
}
/** All that was said about one revision. */
export interface Report {
  readonly revision: string;
  readonly results: readonly Result[];
  readonly review?: Review;
}

/** The work on the whole asset, or on one part, in one stage. */
export interface Step {
  readonly part?: string;
  readonly stage: string;
  /** What has to be done first besides what the rules say anyway, each as `stage` or `part.stage`. */
  readonly after?: Ids;
  readonly maker?: Who;
  /** Whoever else made the same files without knowing of it. */
  readonly other_makers?: readonly Who[];
  readonly note?: string;
  readonly live?: Files;
  readonly files?: readonly (Linked | Fixed)[];
  readonly attachments?: readonly (Linked | Fixed)[];
  readonly report?: Report;
  readonly data?: Data;
}

export interface Asset extends Named {
  /** A whole ID, such as `flags/banner`. */
  readonly type: string;
  readonly tags?: Ids;
  readonly project_tags?: Ids;
  readonly about?: string;
  readonly canceled?: { readonly who: Who; readonly at: string; readonly why: string };
  readonly fork?: {
    readonly origin: Named;
    /** The first stage that can differ from the origin. */
    readonly stage: string;
    /** What each earlier step handed in, as a fingerprint. */
    readonly inherited: Readonly<Record<string, string>>;
  };
  readonly parts?: readonly (Named & { readonly parent?: string })[];
  readonly steps: readonly Step[];
  readonly data?: Data;
}

/** An asset type with everything that an asset of it can have. */
export interface AssetType {
  /** Such as `flags/banner`. */
  readonly id: string;
  /** What its extension calls it, such as `banner`. */
  readonly own: string;
  readonly name: string;
  /** The one that says all this. */
  readonly extension: { readonly id: string; readonly name: string };
  /** In the order an asset goes through them. */
  readonly stages: readonly Stage[];
  /** The IDs of the stages it can do without. */
  readonly optional: readonly string[];
  /** Every tag and tag group of its extension, also those for other types. */
  readonly tags: Extension['tags'];
  readonly tag_groups: readonly TagGroup[];
  /** The tags that fit it. */
  readonly choices: readonly GroupWithTags[];
  readonly validations: readonly Validation[];
  readonly tools: readonly Tool[];
  readonly approval: Approval;
  readonly file_properties: NonNullable<Extension['file_properties']>;
  /** What the fields that its extension adds have to be. */
  readonly data: NonNullable<Extension['data']>;
}
