/** Starts an HTML file, such as a game. It gets all of the window then, and is kept apart from everything else. */
import { createContext, use } from 'react';
import type { Path } from '#calls/shapes/ids.ts';

type Start = (path: Path) => void;
export const StartContext = createContext<Start>(() => {});

/** Gives what starts one. Only call it when somebody asks for that, since its code can be from anybody. */
export const useStart = (): Start => use(StartContext);
