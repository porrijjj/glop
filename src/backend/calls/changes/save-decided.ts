/** Makes the change that only `glopper validate` asks for. */
import type { decide } from '#calls/steps.ts';
import { changing } from './changing.ts';
import { decided } from './decided.ts';

export const saveDecided = changing<typeof decide>(decided);
