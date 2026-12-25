/** What does each call, under the same name. */
import type { Kind } from '#calls/call.ts';
import { asks } from './asks.ts';
import { changes } from './changes/list.ts';
import type { Does } from './does.ts';
import { watch } from './watch.ts';

export const does: Does<Kind> = { ...asks, ...changes, watch };
