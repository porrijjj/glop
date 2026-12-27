/**
 * Reads what the old version answered. It kept in one file what has a file or a folder of its own now, and called what an
 * extension brings an area.
 */
import { readFileSync } from 'node:fs';

const NOW: readonly (readonly [string, string])[] = [
  ['tasks.json has no status', 'statuses.json has no status'],
  ['tasks.json has no property', 'properties.json has no property'],
  ['from tags.json', 'from glopper/tags'],
  ['name in team.json', 'name in glopper/team'],
  ['; this area has no tag groups, so remove it', ', because this extension has no tag groups. Remove it'],
  [': cakes has no tags, so remove it', ', because cakes has no tags. Remove it'],
  [': this project has no tags, so remove it', ', because this project has no tags. Remove it'],
  ['a file of this area', 'a file of this extension'],
  [': area does not allow', ': extension does not allow'],
];

/** Sentences with a name in them. */
const SAID: readonly (readonly [RegExp, string])[] = [
  // It asked people to change an asset whose stage is gone
  [
    /is not in type ([^\s,]+), so remove it or use [^"\\]*/gu,
    'is not in asset type $1. Install a version of its extension that includes it',
  ],
  [
    / names (\w+) ([^\s,]+), which does not exist, so fix the name or/gu,
    ' references missing $1 $2. Fix the reference or',
  ],
  [/: comment (\S+), which it answers, is not there/gu, ': parent comment $1 was not found'],
  [
    / needs another name, because the glopper command already uses (\w+) to say who did something/gu,
    ' conflicts with the reserved glopper option --$1. Choose another ID',
  ],
  [
    /links need a stage with several files, so set holds to several or remove links/gu,
    'links require holds to be set to several (or remove links)',
  ],
  [/ could be ([^,"]+), so use one of these IDs/gu, ' is ambiguous ($1). Specify one by ID'],
  [/(inherited from [^,"]+), so put this step back/gu, '$1 and cannot be removed; restore this step'],
];

/** An asset between two steps was to do again, also when some of its stages had files. */
const BETWEEN =
  /("out": \{"status": )"to do"(?=, "stage": "[^"]*", "stages": \[(?:(?!\], "steps").)*"started": true)/gu;

/** With the names of today. */
export const readAnswers = (file: string): string =>
  [...NOW, ...SAID]
    .reduce((text, [before, after]) => text.replaceAll(before, after), readFileSync(file, 'utf8'))
    .replaceAll(BETWEEN, '$1"in progress"');
