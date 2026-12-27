/** Has glopper look what a website says about a page that somebody sees a link to. */
import { createContext, use, useEffect } from 'react';
import type { Cover } from '#calls/shapes/files.ts';

/** Asks glopper to look, which it does once for each link. What it finds comes with the next answers. */
type Look = (link: string) => void;
export const LookContext = createContext<Look>(() => {});

/** Nobody has looked at this page yet, so nobody knows whether there is a picture of it. */
const isUnseen = ({ url, unseen = false }: Pick<Cover, 'url' | 'unseen'>): boolean => unseen && url === undefined;

export function useLook(link: string | undefined): void {
  const look = use(LookContext);
  useEffect(() => {
    if (link !== undefined) look(link);
  }, [look, link]);
}

/** The cover of a record, once there is one to see. */
export function useSeen<File extends Cover>(cover: File | undefined): File | undefined {
  const isComing = cover !== undefined && isUnseen(cover);
  useLook(isComing ? cover.path : undefined);
  return isComing ? undefined : cover;
}
