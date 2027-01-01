/** What the rules are about. How it is saved is in `#backend/files/formats.ts`, and `now.ts` there makes these out of it. */
import type { IconName } from '#calls/shapes/icons.ts';
import type { Filter } from './definitions.ts';
import type { GivenDone, GivenFor, Looked, Required } from './given.ts';
import type { Named } from './lists.ts';
import type { Made } from './makers.ts';
import type { Origin } from './origin.ts';
import type { StatusOfStep } from './progress.ts';
import type { Sentence } from './sentence.ts';
import type { Approval } from './team.ts';
import type { Used } from './uses.ts';

type Ids = readonly string[];
type Data = Readonly<Record<string, unknown>>;

/** Whoever did something, by the ID of a user or any other name. `info` has what else is known, such as an agent's harness. */
export interface Who {
  readonly by: string;
  readonly info?: Readonly<Record<string, string>>;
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
type Fixed = Placed & { readonly sha256: string };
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
  /** Somebody moves it by hand. Of a type that an extension brings, only the record itself can tell. */
  readonly withoutSteps?: true;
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
  /** Those of them where a record without steps says its one value itself. */
  readonly savedWithoutSteps?: Ids;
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
  /** Whether a step here has one main file or several. */
  readonly holds: 'one' | 'several';
  /** Whether links count as files here. */
  readonly links?: boolean;
  /** The types its main files can have when somebody attaches them. Without it, that is any. */
  readonly file_types?: Ids;
  /** The properties a record needs a value for before this stage can be in review. */
  readonly requires?: Ids;
  /** What a part waits for besides its own stage before: the whole, done with the stage that it goes on from itself. */
  readonly parts_wait_for?: 'whole';
  /** Null when it needs no review. Otherwise that of the type counts. */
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
  /** Whether a step can't be done without its result. */
  readonly required: boolean;
  /** Whether its result only counts with a file. */
  readonly evidence: boolean;
  /** Whether its result is about the files of its own step alone. Otherwise it is also about all that this is built on. */
  readonly looks_at?: 'step' | 'below';
}
export interface Tool extends Fitting {
  readonly use: string;
  readonly args?: string;
  /** What starts it when it has to decide a validation. Without it, somebody runs it and records what it says. */
  readonly validate?: readonly string[];
}

interface Described extends Named {
  readonly about: string;
}
/** What an extension says of a type it brings that goes through stages. */
interface Staged extends Described {
  /** In the order a record goes through them. */
  readonly stages: Ids;
  readonly optional?: Ids;
  readonly approval: Approval;
}
/** A type that is beside those of Glopper. */
interface OfItsOwn {
  readonly of?: undefined;
  /** What several are called, as in the middle of a sentence. */
  readonly many: string;
  readonly icon: IconName;
}
/** Either a finer one of a type of Glopper, such as asset, or a type of its own. */
export type TypeWithStages = Staged & ({ readonly of: 'asset' } | OfItsOwn);
/** One without stages works like a task. */
export type TypeOfExtension =
  | TypeWithStages
  | (Described & OfItsOwn & { readonly stages?: undefined; readonly optional?: undefined });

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
export interface Result extends Looked {
  readonly id: string;
  readonly at: string;
  readonly validation: string;
  /** What it is about, by its path or address. Without one it is about the whole step. */
  readonly file?: string;
  /** What was in that file, which finds it when it is called something else. */
  readonly sha256?: string;
  /** Tells several results of one validation apart. */
  readonly where?: string;
  readonly outcome: Outcome;
  readonly finding: string;
  readonly who?: Who;
  readonly evidence?: readonly (Fixed & { readonly against?: string })[];
  /** What decided it, when Glopper ran it. All that it said at once has the same run. Without one somebody recorded it. */
  readonly tool?: { readonly id: string; readonly version?: string; readonly run: string };
  readonly data?: Data;
}
/** What somebody set, and all that they said with it. */
export interface GivenStatus {
  /** The ID of the event. */
  readonly id: string;
  readonly at: string;
  readonly to: StatusOfStep;
  readonly who?: Who;
  readonly note?: string;
  /** What a reviewer is. None when it was no review, as in a stage that needed none then. */
  readonly kind?: 'person' | 'agent';
  /** None for one that is about no files, such as To do. */
  readonly given?: GivenDone;
  /** What the rules asked for when somebody set Done. */
  readonly required?: Required;
  /** Whoever had made the files by then. */
  readonly makers: readonly Who[];
  /** The IDs of the results that a reviewer saw. */
  readonly results?: Ids;
  /** Why the reviewer set Done although a tool hadn't let these validations pass, by the ID of each. */
  readonly overridden?: Readonly<Record<string, string>>;
  readonly evidence?: readonly Fixed[];
  readonly data?: Data;
}

/** A file that somebody attached. Its fingerprint is missing while nobody knows what is in it. */
export type FileOfStep = Linked | (Placed & { readonly sha256?: string });

/** The work on the whole record, or on one part, in one stage. */
export interface Step {
  readonly part?: string;
  readonly stage: string;
  /** What has to be done first besides what the rules say anyway, each as `stage` or `part.stage`. */
  readonly after?: Ids;
  /** Steps of other work whose files it uses. */
  readonly uses?: readonly Used[];
  readonly files?: readonly FileOfStep[];
  /** Such as the working file that a main file was made from. */
  readonly supporting?: readonly FileOfStep[];
  readonly made?: Made;
  /** The last status that somebody set. Without one it is To do. */
  readonly status?: GivenStatus;
  /** Every Needs changes that nobody knew of who set Done, by its ID. */
  readonly needed?: Ids;
  /** What it was given for each time somebody set it to Done, with the stages that came after its own and all there were then, oldest first. */
  readonly finished?: readonly (GivenFor & { readonly place: number; readonly later: Ids; readonly known?: Ids })[];
  /** Everything that was found, whatever it is about. Of several about the same the last one counts. */
  readonly results?: readonly Result[];
  readonly data?: Data;
}

export interface StagedWork extends Named {
  /** That of the type whose stages it goes through, such as `flags/banner`. */
  readonly type: string;
  readonly about?: string;
  readonly properties?: Readonly<Record<string, string | number | readonly (string | number)[]>>;
  readonly canceled?: { readonly who: Who; readonly at: string; readonly why: string };
  readonly parts?: readonly (Named & { readonly parent?: string })[];
  readonly steps: readonly Step[];
  /** Its stages when the last step that was done finished it, and the files that all of them had. None when it didn't. */
  readonly had?: { readonly stages: Ids; readonly files: Readonly<Record<string, string>> };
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
  /** Those that a stage, a validation or a tool of its extension names, also for other types. */
  readonly asked: readonly ChoiceProperty[];
  /** Those that a validation or a tool of the project or of another extension names. */
  readonly also: StagedType['asked'];
  readonly validations: readonly Validation[];
  /** Every validation that nobody can go by until somebody corrects `why`, whoever brings it, also for other types. `where` is the place for that. */
  readonly wrong: readonly { readonly id: string; readonly why: readonly string[]; readonly where: string }[];
  /** Why nobody can tell on this computer which validations others add to it, one sentence each. */
  readonly unsure: readonly Sentence[];
  readonly tools: readonly Tool[];
  readonly approval: Approval;
  readonly file_properties: NonNullable<Extension['file_properties']>;
  /** What the fields that its extension adds have to be. */
  readonly data: NonNullable<Extension['data']>;
}
