/** A record as a card, by how much it matters: its name, words, its middle, then the small facts. */
import type { ComponentProps, ReactNode } from 'react';
import { Absent } from './absent.tsx';
import { Foot, type FootProps } from './facts.tsx';
import { Marks, RecordName, TypeIcon, type Sign } from './record-name.tsx';
import { Status } from './status.tsx';

interface Props {
  name: string;
  href: string;
  sign: Sign;
  /** What it was forked from, in words. */
  fork?: string;
  about?: string;
  /** The first thing that is wrong with its data, and what its mark says about all of them. */
  problem?: { first: string; says: string };
  /** What stands in its middle: its picture, or the open work of a user. */
  middle?: ReactNode;
  /** How far it is, along the end of the middle. */
  progress?: ReactNode;
  /** What an extension adds. */
  more?: ReactNode;
  foot?: FootProps;
}

export function Card({ name, href, sign, fork, about, problem, middle, progress, more, foot }: Props) {
  const hasMiddle = Boolean(middle ?? progress);
  return (
    <article
      className={`relative isolate overflow-hidden rounded-3 border bg-raised p-3 text-2 wrap-anywhere shadow-1 ${problem ? 'border-red-fill' : 'border-line hover:border-line-strong'}`}
    >
      <h3 className="text-4 leading-1 font-2 tracking-snug">
        <a href={href} className="covers flex items-baseline gap-2">
          <span className="above flex-none">
            <TypeIcon {...sign} />
          </span>
          <span>
            {name}
            <Marks {...(fork !== undefined && { fork })} {...(problem && { problem: problem.says })} />
          </span>
        </a>
      </h3>
      {about !== undefined && <p className="mt-1 line-clamp-about text-soft">{about}</p>}
      {problem && <p className="mt-1 line-clamp-about text-red">{problem.first}</p>}
      {hasMiddle && (
        <div className="-mx-3 mt-3">
          {middle}
          {progress !== undefined && (
            // What you point at is higher than what you see
            <a href={href} tabIndex={-1} className="above -my-1 block py-1">
              {progress}
            </a>
          )}
        </div>
      )}
      {more !== undefined && <div className="lets-through mt-3">{more}</div>}
      {foot && (
        <div className={`lets-through mt-3 ${hasMiddle ? '' : '-mx-3 border-t border-line px-3 pt-3'}`}>
          <Foot {...foot} />
        </div>
      )}
    </article>
  );
}

/** In the place of a card, for a record that isn't here. It is as tall as the cards beside it. */
export const LostCard = ({ name, says }: { name: string; says: string }) => (
  <article className="flex flex-col self-stretch overflow-hidden rounded-3 border border-line bg-raised text-2 wrap-anywhere shadow-1">
    <h3 className="p-3 text-4 leading-1 font-2 tracking-snug">{name}</h3>
    <div className="flex-1">
      <Absent says={says} />
    </div>
  </article>
);

interface WorksProps {
  records: readonly (ComponentProps<typeof RecordName> & { id: string; status: ComponentProps<typeof Status> })[];
  /** How many there are besides these. */
  more: number;
}

/** What a user has on their hands, in the middle of their card. */
export const Works = ({ records, more }: WorksProps) => (
  <div className="lets-through grid gap-1 bg-deep p-3 text-1 text-firm">
    <ul className="grid gap-1">
      {records.map(({ id, status, ...record }) => (
        <li key={id} className="flex items-baseline gap-2">
          {/* The name gives way, and its status is always there in full */}
          <span className="cut-short font-2">
            <RecordName {...record} />
          </span>
          <span className="flex-none">
            <Status {...status} size="small" />
          </span>
        </li>
      ))}
    </ul>
    {more > 0 && <p>{more} more</p>}
  </div>
);
