/** What somebody asked for can't be done. It says why, in words for them. */
export class Refused extends Error {
  override name = 'Refused';
  /** What they have to say, or said wrong, as the call has it. Each way in then says how to say it there. */
  readonly field: string | undefined;

  /** `cause` is a mistake of Glopper itself, which whoever looks after it wants to see. */
  constructor(message: string, field?: string, options?: { readonly cause: unknown }) {
    super(message, options);
    this.field = field;
  }
}
