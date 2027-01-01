/** Asks everything there is to ask about a project, for tests. */
import type { AnyGives, AnyTakes, Call, Read, Taken } from '#calls/call.ts';
import { calls } from '#calls/list.ts';
import type { Here } from './here.ts';
import { does } from './list.ts';

/** Asks about one project, and keeps each answer beside what somebody reads who gets it as JSON and follows its definition. */
export class Asking {
  readonly #here: Here;
  readonly #project: string;
  readonly #by: string;
  readonly answers: unknown[] = [];
  readonly read: unknown[] = [];

  /** `by` is who makes each change that says nobody else. */
  constructor(here: Here, project: string, by = 'ann') {
    this.#here = here;
    this.#project = project;
    this.#by = by;
  }

  #asks<Takes extends AnyTakes, Gives extends AnyGives>(
    call: Call<'ask' | 'change', Takes, Gives>,
    answers: (here: Here, asked: Taken<Call<'ask' | 'change', Takes, Gives>>) => Promise<unknown>,
  ): (asked?: object) => Promise<Read<Call<'ask' | 'change', Takes, Gives>>> {
    return async (asked = {}) => {
      const answer = await answers(
        this.#here,
        call.takes.parse({
          ...('project' in call.takes.shape && { project: this.#project }),
          ...('info' in call.takes.shape && { by: this.#by }),
          ...asked,
        }),
      );
      const read = call.gives.parse(JSON.parse(JSON.stringify(answer)));
      this.answers.push(answer);
      this.read.push(read);
      return read;
    };
  }

  projects = this.#asks(calls.projects, does.projects);
  people = this.#asks(calls.people, does.people);
  faces = this.#asks(calls.faces, does.faces);
  you = this.#asks(calls.you, does.you);
  forget = this.#asks(calls.forget, does.forget);
  project = this.#asks(calls.project, does.project);
  find = this.#asks(calls.find, does.find);
  choices = this.#asks(calls.choices, does.choices);
  tools = this.#asks(calls.tools, does.tools);
  validation = this.#asks(calls.validation, does.validation);
  show = this.#asks(calls.show, does.show);
  file = this.#asks(calls.file, does.file);
  add = this.#asks(calls.add, does.add);
  set = this.#asks(calls.set, does.set);
  move = this.#asks(calls.move, does.move);
  resume = this.#asks(calls.resume, does.resume);
  assign = this.#asks(calls.assign, does.assign);
  archiveUser = this.#asks(calls.archiveUser, does.archiveUser);
  restoreUser = this.#asks(calls.restoreUser, does.restoreUser);
  fork = this.#asks(calls.fork, does.fork);
  newId = this.#asks(calls.newId, does.newId);
  addPart = this.#asks(calls.addPart, does.addPart);
  setPart = this.#asks(calls.setPart, does.setPart);
  removePart = this.#asks(calls.removePart, does.removePart);
  plan = this.#asks(calls.plan, does.plan);
  unplan = this.#asks(calls.unplan, does.unplan);
  attach = this.#asks(calls.attach, does.attach);
  detach = this.#asks(calls.detach, does.detach);
  result = this.#asks(calls.result, does.result);
  comment = this.#asks(calls.comment, does.comment);
  reply = this.#asks(calls.reply, does.reply);
  resolve = this.#asks(calls.resolve, does.resolve);
  reopen = this.#asks(calls.reopen, does.reopen);
  editComment = this.#asks(calls.editComment, does.editComment);
  deleteComment = this.#asks(calls.deleteComment, does.deleteComment);
  answer = this.#asks(calls.answer, does.answer);
  deleteAnswer = this.#asks(calls.deleteAnswer, does.deleteAnswer);
  closeQuestion = this.#asks(calls.closeQuestion, does.closeQuestion);
  react = this.#asks(calls.react, does.react);
  deleteReaction = this.#asks(calls.deleteReaction, does.deleteReaction);

  /** What there is to filter and to see in a tab. Gives the records in it. */
  async tab(tab: string, views: readonly string[]): Promise<string[]> {
    const { filters } = await this.choices({ tab });
    await this.choices({ tab, properties: filters });
    const lists = await Promise.all(views.map((view) => this.find({ tab, view, take: 200 })));
    return lists.flatMap(({ lines }) => lines.flatMap((line) => ('row' in line ? line.row.id : line.event.record)));
  }

  /** A record with its lists and its files. Gives the files that aren't those of the step they came from. */
  async record(name: string): Promise<string[]> {
    const { sections, workflow, files = [] } = await this.show({ name });
    await Promise.all(sections.map(({ id }) => this.find({ tab: `${name}/${id}` })));
    for (const { path } of files) await this.file({ path, name });
    const wrong: string[] = [];
    for (const { id: step, ...own } of workflow?.steps ?? [])
      for (const { path } of [...own.files, ...own.supporting]) {
        const { of } = await this.file({ path, name, step });
        if (of?.step !== step || of.record !== name) wrong.push(path);
      }
    return wrong;
  }

  /** Gives how many records there were, and the files that are wrong. */
  async everything(): Promise<{ records: number; wrong: string[] }> {
    const { pages, users, views } = await this.project();
    const alone = new Set(views.filter(({ lines }) => lines === 'none').map(({ id }) => id));
    await Promise.all([this.projects(), this.people(), this.faces({ name: '' }), this.tools(), this.validation()]);
    const found = new Set<string>(users.map(({ id }) => id));
    for (const page of pages)
      for (const { id, first, views: offered } of page.tabs)
        if (!alone.has(first)) for (const record of await this.tab(`${page.id}/${id}`, offered)) found.add(record);
    const wrong: string[] = [];
    for (const record of found) wrong.push(...(await this.record(record)));
    return { records: found.size, wrong };
  }
}
