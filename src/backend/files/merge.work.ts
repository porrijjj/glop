/** What somebody can do to a sample, for the rows of the merge test. */
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fingerprintOf } from '#backend/rules/fingerprint.ts';
import type { Change } from './change.ts';
import * as formats from './formats.ts';
import { newId } from './ids.ts';
import { partIdFor, putPart } from './parts.ts';
import * as places from './places.ts';
import { changeAlone } from './sample-change.ts';
import * as samples from './sample.ts';

type Sample = samples.Sample;
export type Work = (sample: Sample) => void | Promise<void>;

export const who = { user: samples.ANN };

export const saving =
  (work: (all: Change, sample: Sample) => void): Work =>
  (sample) =>
    changeAlone(sample.root, (all) => {
      work(all, sample);
    });
export const both =
  (...all: readonly Work[]): Work =>
  async (sample) => {
    for (const work of all) await work(sample);
  };

type Step = 'base.bake' | 'top.bake';
/** Attaches a file and sets it to In review. */
export const makeAgain = (step: Step, name: string, text: string) =>
  both(
    (sample) => {
      samples.put(sample.root, `art/${sample.name}/${name}.txt`, text);
    },
    saving((all, { lantern: { place } }) => {
      const path = `${name}.txt`;
      const files = [{ path, sha256: createHash('sha256').update(text).digest('hex') }];
      all.happened(place, { what: 'attached', who, step, files: [{ path }] });
      all.happened(place, {
        what: 'moved',
        who,
        step,
        to: 'in review',
        given: { files: fingerprintOf({ files }) },
        files,
      });
    }),
  );
export const again = makeAgain('base.bake', 'base', 'base, once more\n');
export const attach = (name: string) =>
  saving((all, { lantern }) => {
    all.happened(lantern.place, { what: 'attached', who, step: 'base.bake', files: [{ path: `${name}.txt` }] });
  });
export const detach = (name: string) =>
  saving((all, { lantern }) => {
    all.happened(lantern.place, { what: 'attached', who, step: 'base.bake', removed: [`${name}.txt`] });
  });
/** Reviews what the sample has. */
export const review = (to: 'done' | 'needs changes') =>
  saving((all, { lantern, taste }) => {
    const given = { files: fingerprintOf({ files: [{ path: 'base.txt', sha256: samples.HASH }] }) };
    const said = { user_type: 'person', results: [taste], note: 'Seen.' } as const;
    all.happened(lantern.place, { what: 'moved', who, step: 'base.bake', to, given, ...said });
  });
/** Shows a picture that has the same name as that of somebody else. */
export const showPicture = (words: string) =>
  saving((all, { root, name, eggs }) => {
    const id = newId();
    const source = `elsewhere/${name}-${id}/shot.png`;
    samples.put(root, source, words);
    const path = all.copy(join(root, source), places.filesOf(eggs.place, id)).slice(eggs.place.length + 1);
    all.happened(eggs.place, { what: 'commented', who, text: words, files: [{ path }] }, id);
  });
export const deleteEggs = saving((all, { eggs }) => {
  all.happened(eggs.place, { what: 'deleted' });
});
export const deleteTop = saving((all, { lantern }) => {
  all.edit(formats.part, places.partAt(lantern.place, 'top'), (now) => ({ ...now, deleted: true }));
});
export const callTop = (name: string) =>
  saving((all, { lantern }) => {
    all.edit(formats.part, places.partAt(lantern.place, 'top'), (now) => ({ ...now, name }));
  });
export const comment = saving((all, { lantern }) => {
  all.happened(lantern.place, { what: 'commented', who, text: 'Nice.' });
});
export const move = (task: 'eggs' | 'milk', to: string) =>
  saving((all, sample) => {
    all.happened(sample[task].place, { what: 'moved', to });
  });
export const assign = saving((all, { eggs }) => {
  all.happened(eggs.place, { what: 'assigned', to: { user: samples.ANN } });
});
export const say = (words: Partial<formats.Task>) =>
  saving((all, { eggs }) => {
    all.edit(formats.task, places.textOf(eggs.place), (now) => ({ ...now, ...words }));
  });
export const give = (values: formats.Task['properties']) =>
  saving((all, { eggs }) => {
    all.edit(formats.task, places.textOf(eggs.place), (now) => ({
      ...now,
      properties: { ...now.properties, ...values },
    }));
  });
export const tag = (id: string) =>
  saving((all, { lantern }) => {
    all.edit(formats.staged('asset'), places.textOf(lantern.place), ({ properties, ...now }) => ({
      ...now,
      properties: { ...properties, tags: ['cakes/small', id] },
    }));
  });
export const newTask = saving((all, { name }) => {
  all.record(samples.taskNamed(`Fix the door ${name}`), { what: 'created', to: 'to-do' });
});
export const newPart = (id: string) =>
  saving((all, { lantern }) => {
    samples.addPart(all, lantern.place, id);
  });
export const partCalled = (name: string) =>
  saving((all, { lantern }) => {
    const part = { name, parent: null, steps: [{ stage: 'bake' }], deleted: false };
    putPart(all, lantern.place, partIdFor(all.root, lantern.place, name), part);
  });
export const newUser = saving((all, { name }) => {
  samples.addUser(all, `Bo ${name}`);
});
export const renameTo =
  (to: string): Work =>
  ({ root, name }) => {
    samples.rename(root, `art/${name}`, `art/${name}-${to}`);
  };
export const newFile: Work = ({ root, name }) => {
  samples.put(root, `art/${name}/new.txt`, 'new\n');
};
