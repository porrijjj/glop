/** What a way in needs to know of this computer before it opens a project. */
import { type Theme, themeIn } from '#backend/files/settings.ts';
import { keepsFor } from '#backend/storage/keeps-for.ts';

export { takeSkills } from '#backend/extensions/skills.ts';
export { START } from '#backend/files/begin.ts';
export { know, knownOn } from '#backend/files/known.ts';
export { askNoMore, type Chosen, chooseProgram, programOn } from '#backend/files/chosen-programs.ts';
export { outsideAside } from '#backend/files/outside-folders.ts';
export { isScript } from '#backend/files/scripts.ts';
export { foundIn, isProject } from '#backend/files/around.ts';
export { type Serving, servedOn, servingElsewhere, servingOn } from '#backend/files/serving.ts';
export { keepsFor } from '#backend/storage/keeps-for.ts';
export { spawn } from '#backend/files/starting.ts';
export { keepLog } from '#backend/files/stumbled.ts';
export { isNewerThan, VERSION } from '#backend/files/version.ts';
export { wordedAt } from '#backend/files/write.ts';

/** `home` is the folder of whoever uses this computer. */
export const themeOn = (home: string): Promise<Theme> => themeIn(keepsFor(home));
