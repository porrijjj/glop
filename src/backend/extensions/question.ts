/** What a tool is asked that has to decide a validation, and what it can answer. Both are files. */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { isInside } from '#backend/files/inside.ts';
import { path, text } from '#backend/files/pieces.ts';
import { isGone } from '#backend/files/shut.ts';
import { whyCode } from '#backend/files/why-not.ts';
import { NotSaved } from '#backend/files/write.ts';
import { filesAt } from '#backend/storage/brought.ts';
import type { Toolbox } from './toolbox.ts';

/** A file by its place in the project, or a link by its address. */
type Asked = { readonly name: string } | { readonly link: string };
interface Files {
  readonly files: readonly Asked[];
  readonly supporting: readonly Asked[];
}
interface AtStep {
  readonly stage: string;
  readonly part?: string;
}
export interface Question extends Files, AtStep {
  readonly validation: string;
  /** Those of earlier steps, only when the validation looks at them. */
  readonly below?: readonly (Files & AtStep)[];
}

const answer = z.strictObject({
  results: z
    .array(
      z.strictObject({
        file: z.string().exactOptional(),
        outcome: z.enum(['pass', 'fail']),
        finding: text,
        evidence: z.array(path).exactOptional(),
      }),
    )
    .min(1),
});
export type Result = z.infer<typeof answer>['results'][number];

export interface Asking {
  readonly from: Toolbox;
  readonly tool: Toolbox['tools'][number];
  /** What the validation is called, and whether each of its results needs a file that shows it. */
  readonly validation: { readonly name: string; readonly evidence: boolean };
  readonly question: Question;
  /** The folder of the project. */
  readonly root: string;
  /** What this computer has, which says where files outside of that folder are. */
  readonly installed: Parameters<typeof filesAt>[1];
}

const nameOf = (one: Asked) => ('link' in one ? one.link : one.name);

/** The files that it said nothing about. One result without a file is about all of them. */
export function leftOut({ files }: Question, results: readonly Result[]): string[] {
  const about = new Set(results.map(({ file }) => file));
  return about.has(undefined) ? [] : files.map(nameOf).filter((one) => !about.has(one));
}

/** The full path of each file that it is about. Refuses one that isn't there any more, or that nobody can open now. */
export async function filesOf({ question, root, installed }: Asking): Promise<ReadonlyMap<string, string>> {
  const all = [question, ...(question.below ?? [])].flatMap(({ files, supporting }) => files.concat(supporting));
  const names = [...new Set(all.flatMap((one) => ('name' in one ? one.name : [])))];
  const found = await filesAt(root, installed).real(names);
  return new Map(
    names.map((name) => {
      const file = found.get(name) ?? { code: 'ENOENT' };
      if (typeof file === 'string') return [name, file];
      throw new NotSaved(isGone(file) ? `File not found: ${name}` : whyCode(name, file.code));
    }),
  );
}

/** The question as the tool reads it, with the full path of each file. */
export function written({ question }: Asking, files: ReadonlyMap<string, string>): string {
  const placed = (_: string, one: unknown) =>
    typeof one === 'object' && one !== null && 'name' in one && typeof one.name === 'string'
      ? Object.assign({ path: files.get(one.name) }, one)
      : one;
  return JSON.stringify(question, placed, 2);
}

/** Each mistake with where it is, such as `results.0.finding`. */
const inWords = ({ issues }: z.ZodError) =>
  issues.map(({ path: at, message }) => `${at.length > 0 ? `${at.join('.')}: ` : ''}${message}`).join('\n');

/** What is wrong with one result besides its form. */
function wrongIn({ file, evidence = [] }: Result, { question, validation }: Asking, folder: string): string[] {
  const isFile = (one: string) => statSync(join(folder, one), { throwIfNoEntry: false })?.isFile() === true;
  return [
    ...(file === undefined || question.files.some((one) => nameOf(one) === file)
      ? []
      : [`${file} is not one of the files it was asked about`]),
    ...evidence.flatMap((one) => {
      if (!isFile(one)) return [`Evidence file ${one} is missing`];
      return isInside(folder, one) ? [] : [`Evidence file ${one} is outside the tool's folder`]; // through a link
    }),
    ...(validation.evidence && evidence.length === 0 ? [`${validation.name} requires an evidence file`] : []),
  ];
}

const ANSWER = 'answer.json';

export function readAnswer(asking: Asking, folder: string, printed: string): Result[] {
  const { name } = asking.tool;
  const refuse = (why: string) => new NotSaved(`${name} gave an answer that cannot be used\n${why}`);
  const file = join(folder, ANSWER);
  if (!existsSync(file)) throw new NotSaved(`${name} did not write ${ANSWER}\n${printed}`.trim());
  let said: unknown;
  try {
    said = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new NotSaved(refuse(`${ANSWER} is not valid JSON`).message, { cause: error });
  }
  const { data, error } = answer.safeParse(said);
  if (!data) throw refuse(inWords(error));
  const { results } = data;
  const wrong = results.flatMap((one) => wrongIn(one, asking, folder));
  if (new Set(results.map(({ file: about }) => about)).size < results.length)
    wrong.push('Multiple results for the same file');
  if (wrong.length > 0) throw refuse(wrong.join('\n'));
  return results;
}
