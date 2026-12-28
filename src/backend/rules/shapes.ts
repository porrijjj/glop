/**
 * What the rules are about: what an extension brings, and a record with its steps. How each of them is saved is in
 * `#backend/files/formats.ts`, and `now.ts` there makes these out of it.
 */
import type { IconName } from '#calls/shapes/icons.ts';
import type { Filter } from './definitions.ts';
import type { Named } from './lists.ts';
import type { Sentence } from './sentence.ts';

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

/** What an extension adds to files. */
export interface Property extends Named {
  readonly kind: 'text' | 'number' | 'share' | 'date' | 'choice';
  readonly icon?: IconName;
  readonly choices?: readonly Named[];
}

/** One value of a choice property. */
export interface Choice extends Named {
  /** When to choose it. */
  readonly about?: string;
  /** The subtypes of records that can have it, such as some asset types. Without them all can. */
  readonly subtypes?: Ids;
}

/** What kind of record something is. */
export interface Whose {
  readonly type: string;
  /** Such as its asset type. */
  readonly subtype?: string;
}

/** A property that a project or an extension adds to records. */
export interface RecordProperty extends Omit<Property, 'kind' | 'choices'> {
  readonly kind: Property['kind'] | 'date-time' | 'link' | 'user' | 'record';
  /** What it is for. */
  readonly about?: string;
  /** `any` is whatever somebody says. */
  readonly choices?: readonly Choice[] | 'any';
  /** The project and its extensions add choices to it. Those of an extension have its ID in front. */
  readonly grows?: true;
  /** The types of records that can have it. */
  readonly types: Ids;
  /** The subtypes of them that can, such as some asset types. Without them all can. */
  readonly subtypes?: Ids;
  /** Those types that can have several values. */
  readonly several?: Ids;
  /** Its choices are plain text and no pills. */
  readonly plain?: true;
  /** The types of records that it can name. */
  readonly of?: Ids;
  /** Whether it can also have the name of somebody who isn't on the team. */
  readonly others?: true;
  /** Nobody can add a record without a value for it. */
  readonly required?: true;
  /** Each change of a value is saved as something that happened, and Activity shows it. */
  readonly activity?: true;
  /** Those types for which its values are calculated, so nobody can say one. */
  readonly calculated?: Ids;
  /** Why nobody can change its values, such as that what they have to be isn't known here. */
  readonly fixed?: Sentence;
}
/** One with a list of choices. */
export interface ChoiceProperty extends RecordProperty {
  readonly choices: readonly Choice[];
}

export interface Stage extends Named {
  readonly goal: string;
  readonly done: string;
  /** Whether a step here hands in one main file or several. */
  readonly holds: 'one' | 'several';
  /** Whether links count as files here. */
  readonly links?: boolean;
  /** The properties a record needs a value for before this stage can be approved. */
  readonly requires?: Ids;
  /** Null when nobody approves it, so that somebody moves its steps by hand. Otherwise that of the type counts. */
  readonly approval?: null;
}

/** Which records and steps a validation or tool is for. */
export interface Fitting extends Named {
  readonly types: Ids;
  readonly stages: Ids;
  /** Only for records with one of these choices of each property. */
  readonly filter?: Filter;
  readonly files?: Files;
}
export interface Validation extends Fitting {
  readonly proves: string;
  readonly on: readonly ('whole' | 'part')[];
  /** What decides it: its one tool, somebody after its tools have measured, or somebody alone, with tools that only help. */
  readonly method: 'automatic' | 'assisted' | 'manual';
  /** The IDs of those tools. */
  readonly tools?: Ids;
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

/** What an extension says of a type it brings. */
interface Brought extends Named {
  readonly about: string;
  /** In the order a record goes through them. */
  readonly stages: Ids;
  readonly optional?: Ids;
  readonly approval: Approval;
}
/** A type of Glopper that this is a finer one of, such as asset, or else a type of its own. */
export type TypeOfExtension =
  | (Brought & { readonly of: 'asset' })
  | (Brought & {
      readonly of?: undefined;
      /** What several are called, as in the middle of a sentence. */
      readonly many: string;
      readonly icon: IconName;
    });

/** What an extension brings to make records with. How a tool starts is nothing for a rule. */
export interface Extension extends Named {
  readonly types: readonly TypeOfExtension[];
  readonly stages: readonly Stage[];
  /** The choice properties its rules can ask about: its own, and those of Glopper with the choices it adds. */
  readonly properties: readonly ChoiceProperty[];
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
/** What the rules went by when somebody finished a step: the values they can ask about, and all stages if that finished the record. */
export type JudgedBy = Pick<StagedWork, 'properties'> & { readonly stages?: Ids };
export interface Review {
  readonly at: string;
  readonly who: Who;
  readonly kind: 'person' | 'agent';
  readonly verdict: 'approved' | 'needs changes';
  readonly finding: string;
  /** The validations whose every result it covers, together with the approvals before it that still count. */
  readonly validations: Ids;
  readonly evidence?: readonly Fixed[];
  readonly data?: Data;
  readonly judged_by?: JudgedBy;
}
/** All that was said about one revision. */
export interface Report {
  readonly revision: string;
  readonly results: readonly Result[];
  /** The validations with a result that somebody has to look at even when no rule asks for it. */
  readonly unseen?: Ids;
  readonly review?: Review;
}

/** Where somebody can move a step by hand. */
export const MOVES = ['to do', 'in progress', 'done'] as const;
type Moved = (typeof MOVES)[number];

/** The work on the whole record, or on one part, in one stage. */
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
  /** Where somebody moved it last. It only counts in a stage without approval. */
  readonly moved?: Moved;
  /** Somebody moved it to done. For this revision that also counts when its stage needs an approval later. None for other files. */
  readonly finished?: { readonly revision?: string; readonly judged_by?: JudgedBy };
  readonly data?: Data;
}

export interface StagedWork extends Named {
  /** That of the type whose stages it goes through, such as `flags/banner`. */
  readonly type: string;
  readonly about?: string;
  readonly properties?: Readonly<Record<string, string | number | readonly (string | number)[]>>;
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
  /** The stages it had when the last approval or move to done finished it. None when that didn't, or when nobody knows. */
  readonly had?: Ids;
  readonly data?: Data;
}

/** A type with everything that a record of it can have. */
export interface StagedType {
  /** Such as `flags/banner`. */
  readonly id: string;
  /** What its extension calls it, such as `banner`. */
  readonly own: string;
  /** What its records are, which is also this ID unless it is a finer type of one of Glopper. */
  readonly record: Whose;
  readonly name: string;
  /** What several of those records are called, as in the middle of a sentence. */
  readonly many: string;
  /** The one that says all this. */
  readonly extension: { readonly id: string; readonly name: string };
  /** In the order a record goes through them. */
  readonly stages: readonly Stage[];
  /** The IDs of the stages it can do without. */
  readonly optional: readonly string[];
  /** The properties that a stage, a validation or a tool of its extension names, also those for other types. */
  readonly asked: readonly ChoiceProperty[];
  readonly validations: readonly Validation[];
  readonly tools: readonly Tool[];
  readonly approval: Approval;
  readonly file_properties: NonNullable<Extension['file_properties']>;
  /** What the fields that its extension adds have to be. */
  readonly data: NonNullable<Extension['data']>;
}
