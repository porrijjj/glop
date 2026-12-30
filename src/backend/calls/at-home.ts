/** What a way in needs to know of this computer before it opens a project. */
export { know, knownOn } from '#backend/files/known.ts';
export { foundIn, isProject } from '#backend/files/around.ts';
export { type Serving, servedOn, servingElsewhere, servingOn } from '#backend/files/serving.ts';
export { themeOn } from '#backend/files/settings.ts';
export { spawn } from '#backend/files/starting.ts';
export { keepLog } from '#backend/files/stumbled.ts';
export { isNewerThan, VERSION } from '#backend/files/version.ts';
export { wordedAt } from '#backend/files/write.ts';
