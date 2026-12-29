/** A row for each validation and for the review of a step, with what is behind it. */
import type { ReactNode } from 'react';
import type { Result as Seen } from '#calls/shapes/activity.ts';
import { Finding, Result } from '#page/pieces/finding.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import type { Shown } from './facts.tsx';
import { Files } from './files.tsx';
import type { Opened } from './folds.ts';
import { Behind, outcomes, OVERRIDDEN, Overrides } from './results.tsx';
import { decidedBy, waitedFor, type Stage, type Step } from './steps.ts';
import { ByReviewer } from './who.tsx';

/** A step, and what it is called where there are several. */
interface Named {
  step: Step;
  of?: string;
}

interface Row {
  /** The group it is in. */
  group: string;
  row: ReactNode;
}

/** In their order. Each says whether it starts open, and whether what is behind its rows does. */
export const groups = [
  { id: 'fail', isOpen: true, isOpenBehind: true, look: outcomes.fail },
  { id: 'open', isOpen: true, isOpenBehind: false, look: outcomes.open },
  { id: 'not-yet', isOpen: true, isOpenBehind: false, look: { name: 'Not run', tone: 'plain' } },
  { id: 'overridden', isOpen: true, isOpenBehind: false, look: OVERRIDDEN },
  { id: 'pass', isOpen: false, isOpenBehind: false, look: outcomes.pass },
] as const;
const openBehind = new Set<string>(groups.flatMap(({ id, isOpenBehind }) => (isOpenBehind ? [id] : [])));

/** The words of a row are as wide as their column, and those behind it as wide as a text. */
const says = (text: string) => <Markdown text={text} wide />;
const saysBehind = (text: string) => <Markdown text={text} />;
const joined = (all: readonly (string | undefined)[]) => all.filter(Boolean).join(', ');

/** What a result is about. A file that was replaced since says so. */
function aboutOf({ where, file }: Seen, { step, of }: Named) {
  const name =
    file === undefined ? undefined : [...step.files, ...step.supporting].find(({ path }) => path === file.path)?.name;
  return joined([of, where, name ?? (file === undefined ? undefined : `Replaced file: ${file.name}`)]);
}

/** One of several says its own outcome and words. */
function resultOf(shown: Shown, result: Seen, named: Named, isOneOfSeveral: boolean, place: string) {
  const about = aboutOf(result, named);
  return (
    <Result
      key={place}
      {...(isOneOfSeveral && { outcome: outcomes[result.outcome], says: saysBehind(result.finding) })}
      {...(about !== '' && { about })}
    >
      <Behind shown={shown} result={result} place={place} />
    </Result>
  );
}

type Validation = Step['validations'][number];

/** One that has a result, or that a reviewer overrode. What a tool said stays there under the reason why it doesn't matter. */
function foundRow(shown: Shown, { step, of }: Named, one: Validation, opened: Opened, place: string): Row[] {
  const { id, name, outcome, overridden, results } = one;
  const isOverridden = overridden !== undefined;
  const group = isOverridden ? 'overridden' : outcome;
  if (group === undefined) return [];
  const isSeveral = results.length > 1;
  const said = overridden ?? results.find((result) => result.outcome === outcome)?.finding;
  const behind = results.map((result, i) =>
    resultOf(shown, result, { step }, isSeveral || isOverridden, `${place}/${step.id}/${id}/${i}`),
  );
  const row = (
    <Finding
      key={`${step.id} ${id}`}
      name={name}
      {...(of !== undefined && { of: { says: of } })}
      how={decidedBy(one)}
      says={said !== undefined && says(said)}
      instead={isSeveral && !isOverridden}
      fold={opened(`${group}/${step.id}/${id}`, openBehind.has(group))}
    >
      {isOverridden && step.review && <ByReviewer shown={shown} {...step.review} />}
      {behind}
    </Finding>
  );
  return [{ group, row }];
}

/** What was found about the files as they are. */
export const ran = (shown: Shown, steps: readonly Named[], opened: Opened, place: string): Row[] =>
  steps.flatMap(({ step, of }) => {
    const found = step.validations.flatMap((one) =>
      foundRow(shown, { step, ...(of !== undefined && { of }) }, one, opened, place),
    );
    const { outcome: group } = step;
    if (!group || !step.review) return found;
    const { note, evidence, ...by } = step.review;
    const row = (
      <Finding
        key={`${step.id} review`}
        name="Review"
        {...(of !== undefined && { of: { says: of } })}
        says={note !== undefined && says(note)}
        fold={opened(`${group}/${step.id}/review`, openBehind.has(group))}
      >
        <div className="grid gap-3">
          {evidence.length > 0 && (
            <div className="mt-2">
              <Files files={evidence} />
            </div>
          )}
          <ByReviewer shown={shown} {...by} />
        </div>
      </Finding>
    );
    return [...found, { group, row }];
  });

const looks = {
  done: { name: 'Done', tone: 'green' },
  'needs changes': { name: 'Needs changes', tone: 'red' },
} as const;

/** What nobody has looked at yet. */
interface Waiting {
  id: string;
  name: string;
  proves?: string;
  how?: string;
}

/** One row for everything that a validation, or the review when the stage needs one, still has to look at. */
export function notYet(shown: Shown, stage: Stage, steps: readonly Named[], opened: Opened, place: string): Row[] {
  const rowOf = ({ id, name, proves, how }: Waiting, own: readonly Named[], behind: readonly ReactNode[]) => {
    if (own.length === 0) return [];
    const parts = own.flatMap(({ step, of }) => (step.part === undefined || of === undefined ? [] : [of]));
    const isSeveral = steps.length > 1;
    const row = (
      <Finding
        key={id}
        name={name}
        {...(isSeveral && { of: waitedFor(parts, parts.length < own.length) })}
        {...(how !== undefined && { how })}
        says={proves !== undefined && says(proves)}
        instead
        {...(behind.length > 0 && { fold: opened(`not-yet/${id}`) })}
      >
        {behind}
      </Finding>
    );
    return [{ group: 'not-yet', row }];
  };
  const each = new Map(steps.flatMap(({ step }) => step.validations.map((one) => [one.id, one] as const)));
  const validations = [...each.values()].flatMap((validation) => {
    const { id, name, proves } = validation;
    const own = steps.filter(({ step }) =>
      step.validations.some((one) => one.id === id && one.outcome === undefined && one.overridden === undefined),
    );
    const behind = own.flatMap((one) =>
      ((one.step.since ?? one.step.edited)?.results ?? [])
        .filter((result) => result.validation === id)
        .map((result, i) => resultOf(shown, result, one, true, `${place}/${one.step.id}/${id}/${i}`)),
    );
    return rowOf({ id, name, proves, how: decidedBy(validation) }, own, behind);
  });
  const unseen = steps.filter(
    ({ step }) =>
      stage.unreviewed !== true &&
      step.outcome === undefined &&
      (step.validations.length > 0 || step.review !== undefined),
  );
  return [
    ...validations,
    ...rowOf(
      { id: 'review', name: 'Review' },
      unseen,
      unseen.flatMap((one) => outdated(shown, one)),
    ),
  ];
}

/** A review that no longer counts says what it set. */
const outdated = (shown: Shown, { step: { id, review }, of }: Named) =>
  review
    ? [
        <Result
          key={id}
          outcome={looks[review.status]}
          {...(of !== undefined && { about: of })}
          says={review.note !== undefined && saysBehind(review.note)}
        >
          {review.overridden && <Overrides all={review.overridden} />}
          {review.evidence.length > 0 && <Files files={review.evidence} />}
          <ByReviewer shown={shown} {...review} />
        </Result>,
      ]
    : [];
