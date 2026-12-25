/** Short names for what the rules talk about, taken from the formats of the saved files. */
import type { Formats } from './formats.ts';

export type Area = Omit<Formats['area'], 'format'>;
export type AssetType = Area['types'][number];
export type Stage = Area['stages'][number];
export type Validation = Area['validations'][number];
export type Tool = Area['tools'][number];

export type Asset = Formats['asset'];
export type Step = Asset['steps'][number];
export type Report = NonNullable<Step['report']>;
export type Review = NonNullable<Report['review']>;
export type Result = Report['results'][number];
export type Outcome = Result['outcome'];

/** A file, or a link to another website, with what is known about it. */
export type ListedFile = Exclude<Formats['files'][number], string>;

/** What an area or a project declares its tags with. */
export type TagGroup = NonNullable<Area['tag_groups']>[number];
export type Tag = Formats['tags']['tags'][number];

export type Property = Formats['properties'][number];
