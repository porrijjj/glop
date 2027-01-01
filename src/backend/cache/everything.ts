/** Every page, tab and section of a project with the records in it, as long as nothing changes. */
import type { Collection } from './collection.ts';
import { Columns } from './columns.ts';
import { Gathered } from './gathered.ts';
import { Lately } from './lately.ts';
import { type Opens, type Page, pagesOf, unknownPlace } from './pages.ts';
import { Refused } from './refused.ts';
import { belongingTo, besideEvents, cutPlace, listsOf, repliesIn, type Section } from './sections.ts';
import type { WholeSetup } from './setup.ts';
import { withNames } from './said-names.ts';
import { type Tab, tabFrom } from './tabs.ts';

/** As many as a page has on screen at once, and some more to go back to. */
export const MOST = 20;

/** Up to this many, what belongs to a record is read by itself, instead of everything there is of its kind. */
const FEW = 5000;

/** What somebody looks through when they name no tab. */
const EVERYTHING = { id: 'all', name: 'All', data: 'work' };
const ALL_WORK = { ...EVERYTHING, nest: ['records'], sort: '-at' };

/** A tab, or a section of a record, before anybody filters it. */
export interface Asked {
  /** As PAGE/TAB, or as ID/SECTION. */
  readonly tab?: string | undefined;
  /** Without a tab, the types that somebody looks for, when they say so. Else it is all work. */
  readonly types?: readonly string[] | undefined;
  /** Only these records. */
  readonly records?: readonly string[] | undefined;
  /** The ID of whoever asks, when anybody knows. The same tab can have other records for each. */
  readonly me?: string | undefined;
}

export class Everything {
  readonly columns: Columns;
  readonly setup: WholeSetup;
  readonly pages: readonly Page[];
  readonly opens: Opens;
  /** The sections and the tabs of a record that list something. */
  readonly sections: readonly Section[];
  /** What somebody has to correct in the pages and the sections. */
  readonly notices: readonly string[];
  readonly #gathered = new Lately<Gathered>(MOST);
  /** What an event says to somebody. */
  readonly withNames = (says: string) => withNames(says, this.setup);

  constructor(columns: Columns, setup: WholeSetup) {
    this.columns = columns;
    this.setup = setup;
    this.sections = listsOf([...setup.sections, ...setup.recordTabs], setup.collections);
    const { pages, opens, notices } = pagesOf(setup);
    this.pages = pages;
    this.opens = opens;
    this.notices = notices;
  }

  #collection({ name, data }: Tab): Collection {
    const found = this.setup.collections.all.get(data);
    if (!found) throw new Refused(`${name} does not contain records`);
    return found;
  }

  #gather(tab: Tab, me: string | undefined): Gathered {
    return new Gathered(this.columns, this.#collection(tab), tab, { me, withNames: this.withNames });
  }

  /** What belongs to a record in a section of Details, or in a tab beside it. */
  section(record: string, section: Section, me: string | undefined): Gathered {
    return this.#gathered.get(JSON.stringify([`${record}/${section.tab.id}`, me]), () => {
      const collection = this.#collection(section.tab);
      const replies = collection.happened ? repliesIn(this.columns, record) : undefined;
      const belonging = belongingTo(record, section, collection, this.columns, replies);
      const { db } = this.columns;
      const few = () => new Columns(db, replies ? besideEvents(db, belonging, replies) : belonging);
      return new Gathered(belonging.size > FEW ? this.columns : few(), collection, section.tab, {
        belongs: (item) => belonging.has(item),
        within: replies,
        me,
        withNames: this.withNames,
        whole: this.columns,
      });
    });
  }

  #inPlace(place: string, me: string | undefined): Gathered {
    const [owner, id] = cutPlace(place, this.sections);
    const page = this.pages.find((one) => one.id === owner);
    if (page) {
      const tab = page.tabs.find((one) => one.id === id);
      if (tab) return this.#gathered.get(JSON.stringify([place, me]), () => this.#gather(tab, me));
      throw new Refused(`Unknown tab ${id} in ${page.name}. Use ${page.tabs.map((one) => one.id).join(' or ')}`);
    }
    const section = owner === '' ? undefined : this.sections.find(({ tab }) => tab.id === id);
    if (section && this.columns.item(owner) === undefined) throw new Refused(`Record not found: ${owner}`);
    if (section) return this.section(owner, section, me);
    throw new Refused(unknownPlace([owner, id], this.pages, this.sections));
  }

  /** The smallest list with all of these types, since that has just what they can say. */
  #withTypes(types: readonly string[] = []): Tab {
    const { all, ids } = this.setup.collections;
    const has = (data: string) => types.every((type) => all.get(data)?.types.includes(type) === true);
    const data = has(ALL_WORK.data) ? undefined : [...all.keys()].find(has);
    return tabFrom(data === undefined ? ALL_WORK : { ...EVERYTHING, data }, ids);
  }

  gathered({ tab, types, records, me }: Asked): Gathered {
    if (tab !== undefined && !records) return this.#inPlace(tab, me);
    const all = tab === undefined ? undefined : this.#inPlace(tab, me);
    return this.#gathered.get(JSON.stringify([tab, types, me, records ?? null]), () => {
      if (!records) return this.#gather(this.#withTypes(types), me);
      const own = all ?? this.gathered({ types, me });
      const wanted = new Set(records);
      const here = new Set(own.items.filter((item) => wanted.has(this.columns.id(item))));
      return own.only((item) => here.has(item));
    });
  }
}
