/** A folder with projects and other folders beside them, and people who each have a folder of their own, for tests. */
import { join } from 'node:path';
import { ListAtHome } from './list-at-home.ts';
import { outsideOn, rememberOutside } from './outside-folders.ts';
import { known, type KnownOutside } from './outside-known.ts';
import { realPath } from './real-path.ts';
import { allIn, contentOf, newProject, remove, write } from './sample-on-disk.ts';

export class Studio {
  readonly root = realPath(newProject());

  /** The full path of something in it. */
  at = (...names: readonly string[]): string => join(this.root, ...names).replaceAll('\\', '/');

  put = (place: string, text: string): void => write(this.at(place), text);

  /** Everything that Glopper saved in a project, as one text. */
  saved = (project: string): string =>
    [...allIn(this.at(project)).keys()]
      .filter((place) => place.endsWith('.json'))
      .map((place) => contentOf(this.at(project, place)).toString())
      .join('\n');

  /** The folders that somebody has, for every project. */
  outsideOf = (home: string): readonly KnownOutside[] => outsideOn(this.at(home));

  /** Somebody says where a folder of a project is on their computer. */
  choose = (home: string, project: string, name: string, folder: string): Promise<void> =>
    rememberOutside(this.at(home), this.at(project), [{ name, folder: this.at(folder) }]);

  /** Somebody takes back all that this project can read. */
  takeBack = (home: string, project: string): Promise<unknown> =>
    new ListAtHome('folders', 'folders', 1, known).change(this.at(home), (all) =>
      all.filter((one) => one.project !== realPath(this.at(project))),
    );

  end = (): void => remove(this.root);
}
