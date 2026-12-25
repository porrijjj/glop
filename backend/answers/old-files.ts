/**
 * Reads what the old version answered. It kept in one file what has a file or a folder of its own now, and called what an
 * extension brings an area.
 */
import { readFileSync } from 'node:fs';

const NOW: readonly (readonly [string, string])[] = [
  ['tasks.json has no status', 'statuses.json has no status'],
  ['tasks.json has no property', 'properties.json has no property'],
  ['from tags.json', 'from glop/tags'],
  ['name in team.json', 'name in glop/team'],
  ['; this area has no tag groups, so remove it', ', because this extension has no tag groups. Remove it'],
  [': cakes has no tags, so remove it', ', because cakes has no tags. Remove it'],
  [': this project has no tags, so remove it', ', because this project has no tags. Remove it'],
  ['a file of this area', 'a file of this extension'],
  [': area does not allow', ': extension does not allow'],
];

/** It asked people to change an asset whose stage is gone. */
const STAGE_GONE = /is not in type ([^\s,]+), so remove it or use [^"\\]*/gu;

/** An asset between two steps was to do again, also when some of its stages had files. */
const BETWEEN =
  /("out": \{"status": )"to do"(?=, "stage": "[^"]*", "stages": \[(?:(?!\], "steps").)*"started": true)/gu;

/** With the names of today. */
export const readAnswers = (file: string): string =>
  NOW.reduce((text, [before, after]) => text.replaceAll(before, after), readFileSync(file, 'utf8'))
    .replaceAll(STAGE_GONE, 'is not in asset type $1. Install a version of its extension that includes it')
    .replaceAll(BETWEEN, '$1"in progress"');
