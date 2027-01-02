/** IDs, each with a type of its own, so nothing takes one for another. */
import { z } from 'zod';
import { orPath } from './address.ts';
import { MADE } from './record-link.ts';

declare const what: unique symbol;
interface Closed<What> {
  readonly [what]: What;
}

/**
 * An ID whose meaning only the backend knows. It is text, but not for TypeScript, which so refuses to compare it with a
 * word, as in `status === 'done'`. Two of them can be compared, and `String` makes text of one.
 */
const closed = <What extends string>(): z.ZodType<Closed<What>, string | Closed<What>> =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- hiding that it is text is all this does
  z.string() as unknown as z.ZodType<Closed<What>, string | Closed<What>>;

/** A project is a folder on this computer. Two checkouts of one hold the same records, so every call names it. */
export const projectId = z.string().brand<'Project'>();
export const recordId = z.string().brand<'Record'>();
/** Digits and letters that look like nothing else, and no vowels, so none is a word. */
const made = z.string().regex(MADE, 'use 10 characters from 23456789bcdfghjkmnpqrstvwxz');
/** One for a record that isn't there yet. */
export const newRecordId = made.brand<'Record'>();
/** What a record is. */
export const typeId = closed<'Type'>();
export const propertyId = z.string().brand<'Property'>();
/**
 * One value of a property with a fixed list of them. It is in the `choices` of that property, or a record in `names`.
 * Any other is a name itself, such as that of a branch. An empty one stands for having no value.
 */
export const choiceId = closed<'Choice'>();
/** STAGE, or PART.STAGE. */
export const stepId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)?$/u, 'use STAGE or PART.STAGE')
  .brand<'Step'>();
/** One that another step is built on. That can be one of other work whose files it uses, which is ID/STAGE or ID/PART.STAGE. */
export const earlierStepId = z
  .string()
  .regex(/^(?:[a-z0-9]+\/)?[a-z0-9][a-z0-9-]*(?:\.[a-z0-9][a-z0-9-]*)?$/u, 'use STAGE, PART.STAGE or ID/STAGE')
  .brand<'Step'>();
/** The workflow progress of a step. Never the status of a record. */
export const workflowId = closed<'Workflow progress'>();
export const validationId = z.string().brand<'Validation'>();
export const toolId = z.string().brand<'Tool'>();
export const fileTypeId = z.string().brand<'File type'>();
export const commentId = made.brand<'Comment'>();
/** Of something that is written and not sent. The comment it becomes has another one. */
export const draftId = made.brand<'Draft'>();
/** Of a status that somebody set, a result or attached files. */
export const eventId = made.brand<'Event'>();

const INSIDE = /^(?!\/)(?![\s\S]*(?:^|\/)\.\.(?:\/|$))[^\\:\p{Cc}]+$/u;
/** In a folder outside of the project, with what that calls it in front, such as `Art:oak/color.png`. One letter would be a drive. */
const OUTSIDE = /^[^/\\:\p{Cc}]{2,}:(?!\/)(?![\s\S]*(?:^|[/:])\.\.(?:\/|$))[^\\:\p{Cc}]+$/u;
const isPlace = (one: string) => one.includes('://') || INSIDE.test(one) || OUTSIDE.test(one);
const FULL = /^(?:[a-z]:)?\/[^\\:\p{Cc}]+$/iu;
/** From the project's folder, with `/`, or from one outside that it has files in. Of something on another website it is the address. */
export const path = orPath(z.string().refine(isPlace, 'use a project-relative path with /, or a web URL'))
  .brand<'Path'>()
  .meta({ isPath: true }); // so a terminal can take it from the folder somebody is in
/** The same, or the full path of a file that lies anywhere else on this computer. */
export const anyPath = orPath(
  z.string().refine((one) => isPlace(one) || FULL.test(one), 'use a relative or absolute path with /'),
)
  .brand<'Path'>()
  .meta({ isPath: true, isFull: true });
/** All there are from now on, in the place of any before, so with none of them whatever there was is taken away. */
export const allOf = <Of extends z.ZodType>(one: Of) => z.array(one).meta({ isAll: true }); // so the help can say so
/** Where the page gets something, mostly from the same server. */
export const url = z.string().brand<'Address'>();
/** What a small picture is called: the fingerprint of its file, and after it one of how it is drawn and what else that needs. */
export const drawn = z.string().regex(/^[0-9a-f]{64}-[0-9a-f]{64}$/u);
/** The fingerprint of what is in a file. */
export const mark = z
  .string()
  .regex(/^[0-9a-f]{64}$/u, 'not a valid SHA-256 fingerprint')
  .brand<'Fingerprint'>();
/** What somebody writes. Nothing but spaces is a mistake, never a way to leave it out. */
export const words = z.string().regex(/\S/u, 'cannot be empty or only spaces');
/** One option of a question, short enough for a button. Every question has Other besides. */
export const option = words
  .trim()
  .regex(/^\P{Cc}*$/u, 'an option must be a single line')
  .max(40, 'use at most 40 characters per option')
  .regex(/^(?!\P{L}*other\P{L}*$)/iu, 'Other is always available, so leave it out');
/** A moment, in the form of ISO 8601 and in UTC. */
export const moment = z.string();
/** From 0 to 1. */
export const share = z.number().min(0).max(1);

export type ProjectId = z.infer<typeof projectId>;
export type RecordId = z.infer<typeof recordId>;
export type TypeId = z.infer<typeof typeId>;
export type PropertyId = z.infer<typeof propertyId>;
export type ChoiceId = z.infer<typeof choiceId>;
export type StepId = z.infer<typeof stepId>;
export type WorkflowId = z.infer<typeof workflowId>;
export type FileTypeId = z.infer<typeof fileTypeId>;
export type CommentId = z.infer<typeof commentId>;
export type DraftId = z.infer<typeof draftId>;
export type Path = z.infer<typeof path>;
