/** What the page knows of the sections and the tabs that a record can have. */
import type { Everything } from '#backend/cache/everything.ts';
import type { WholeSetup } from '#backend/cache/setup.ts';
import type { Given } from '#calls/call.ts';
import type { project } from '#calls/project.ts';
import { propertyId, typeId } from '#calls/shapes/ids.ts';
import { drawnBy } from './drawn.ts';
import { tabOf } from './tab.ts';

type Shown = Given<(typeof project)['gives']>['sections'][number];

/** One that lists what this project doesn't have is left out. */
export const sectionsIn = (all: Everything, sections: WholeSetup['sections']): Shown[] => {
  return sections.flatMap((section) => {
    const { id, name, data, log, from, types, properties } = section;
    if (data !== undefined) {
      const list = all.sections.find(({ tab }) => tab.id === id);
      return list
        ? {
            id,
            name,
            tab: tabOf(list.tab, all),
            ...(log === true && { log }),
            ...(from !== undefined && { from: propertyId.parse(from) }),
          }
        : [];
    }
    return {
      id,
      name,
      ...(types && { types: types.map((one) => typeId.parse(one)) }),
      ...(properties && { properties: properties.map((one) => propertyId.parse(one)) }),
      ...drawnBy(section),
    };
  });
};
