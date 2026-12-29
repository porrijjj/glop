import { inLines, inTerminal, onPage, type Sentence } from '#backend/rules/sentence.ts';

/** What somebody asked for can't be done. It says why, in words for them. */
export class Refused extends Error {
  override name = 'Refused';
  /**
   * What they have to say, or said wrong, as the call has it. Each way in then adds how to say it there, so there is none when
   * the sentence names the option itself.
   */
  readonly field: string | undefined;
  /** The same for a command. */
  readonly typed: string;
  /** Whether it stays so, however often somebody asks for the same. */
  readonly isFinal: boolean;

  /** Several sentences stand one below the other. `cause` is a mistake of Glopper itself, which whoever looks after it wants to see. */
  constructor(
    said: Sentence | readonly Sentence[],
    field?: string,
    options: { readonly cause?: unknown; readonly isFinal?: boolean } = {},
  ) {
    const why = typeof said === 'string' || 'page' in said ? said : inLines(said);
    super(onPage(why), options);
    this.typed = inTerminal(why);
    this.field = field;
    this.isFinal = options.isFinal === true;
  }
}
