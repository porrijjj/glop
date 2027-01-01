/** What the `page` of a file type gives, so one viewer, one card and one text can show every file. */
import type { ComponentType, ReactNode } from 'react';
import type { Spot } from '#calls/shapes/activity.ts';
import type { Cover, File } from '#calls/shapes/files.ts';
import type { IconName } from './icons.ts';
import type { Linked } from './linked-record.tsx';

/** A comment that points at something in the file, with its number. */
export interface Pin {
  readonly id: string;
  readonly number: string;
  /** What it says. */
  readonly text: string;
  readonly spot: Spot;
  readonly resolved: boolean;
  /** Somebody is still writing it. */
  readonly isNew?: boolean;
}

/** One file in the viewer. */
export interface Pane {
  readonly shows: ReactNode;
  /** The viewer says that it is loading, with the part that is there from 0 to 1 when that is known, or that it is damaged. */
  readonly state: 'there' | 'damaged' | { readonly loaded?: number };
  /** What only the page found out, since nobody measures a file on another website. File info shows it. */
  readonly measured?: Pick<File, 'width' | 'height' | 'seconds'>;
}

interface Loading {
  /** Cancels it. */
  signal: AbortSignal;
  /** Only this piece of the file, in bytes. */
  piece?: { from: number; length: number };
  /** Hears how much of it is there, from 0 to 1. */
  told?: (loaded: number) => void;
}

/** Brings the bytes of a file, for a type that reads them itself. No type loads anything another way. */
export type Load = (url: string, how: Loading) => Promise<Blob>;

/** What draws the files that one names. */
export interface Names {
  /** Draws another file at its place in one, such as a picture in a text, from the path written there and the words beside it. */
  readonly show: (within: File, path: string, words: string) => ReactNode;
  /** Draws several of them together. */
  readonly shelf: (within: File, files: readonly { path: string; words: string }[]) => ReactNode;
  /** Where a link to another file leads, or nothing when nobody lists that one. */
  readonly linkTo: (within: File, path: string) => string | undefined;
  /** The record that a link leads to, where somebody can open one. */
  readonly record?: (within: File, to: string) => Linked | undefined;
}

/** Everything the viewer tells an open file. */
export interface Given extends Names {
  /** One, or two of the same type that are compared. The first is the one the comments are about. */
  readonly files: readonly [File] | readonly [File, File];
  /** Puts each file into its place: alone, or two side by side, split or laid over each other. */
  readonly frame: (panes: readonly Pane[]) => ReactNode;
  /**
   * How the files stand. With another one they have other room, so what shows all of a file fits it again. A side bar that
   * only takes some of the room changes nothing here.
   */
  readonly stands: 'alone' | 'beside' | 'over';
  readonly pins: readonly Pin[];
  /** The chosen comment. The file goes to its spot. */
  readonly chosen: string | undefined;
  readonly choose: (pin: string) => void;
  /** What to do with a spot somebody points at, or with a click beside everything. Nobody is pointing without it. */
  readonly point: ((spot: Spot | undefined) => void) | undefined;
  /** What `seen` gave when somebody left it. Only the type knows its form. */
  readonly before: unknown;
  /** What somebody chose for all files of this type, such as how models are drawn. */
  readonly choices: unknown;
  readonly keepChoices: (choices: unknown) => void;
  readonly repeats: boolean;
  /** Whether the wheel zooms here, or scrolls the page as it does over a comparison in a review. */
  readonly wheel: boolean;
  readonly load: Load;
  /** Whether it is on or near the screen. Far from it, it gives back what takes much memory. */
  readonly near: boolean;
}

/** What plays. The viewer draws the time bar and its buttons for all of them. */
export interface Player {
  readonly seconds: number;
  readonly playing: boolean;
  readonly play: (from?: number, until?: number) => void;
  readonly pause: () => void;
  readonly seek: (seconds: number) => void;
  /**
   * The moment now, at once and then many times a second, without drawing anything else again. Gives back how to stop. It
   * has to stay the same function, or the time bar begins to follow anew.
   */
  readonly follow: (told: (seconds: number) => void) => () => void;
  /** The pins that are about a moment or a stretch, which only the type can read from their spots. */
  readonly marks: readonly { readonly pin: string; readonly from: number; readonly until?: number }[];
  /** The spot for a moment or a stretch that somebody chose on the time bar. */
  readonly spotAt: (from: number, until?: number) => Spot;
  /** The movements of a model. The viewer offers them when there are several. */
  readonly clips?: {
    readonly names: readonly string[];
    readonly now: string;
    readonly choose: (name: string) => void;
  };
  /** Why it doesn't repeat well: with a short gap, or never because it is too large. */
  readonly repeat?: 'gap' | 'never';
}

/** What an open file gives the viewer. */
export interface Full {
  readonly view: ReactNode;
  /** Those only this type has, before the ones every file has. */
  readonly buttons?: readonly {
    readonly icon: IconName;
    readonly label: string;
    readonly press: () => void;
    readonly off?: boolean;
  }[];
  /** Its Display options. */
  readonly options?: ReactNode;
  readonly player?: Player;
  /** From where somebody sees it now, to come back to. The viewer asks when they leave. */
  readonly seen?: () => unknown;
  /**
   * Shows it from where it was seen before full screen, which is what `seen` gave then. Only for a type that people can zoom
   * or turn. Nothing else goes back, such as the moment it is at.
   */
  readonly goBack?: (seen: unknown) => void;
}

export interface FileType {
  /**
   * On a card or a tile, in place of its small picture, such as the wave of a sound. It calls `broken` when it doesn't load,
   * as all of them do, and is then made anew to try again, or replaced by the words that it can't be read.
   */
  readonly Small?: ComponentType<{ file: Cover; load: Load; broken: () => void }>;
  /** The same at the start of a row, where it has no words. Without it, its small picture stands there. */
  readonly Row?: FileType['Small'];
  /**
   * In place of the small picture of one on another website, which nobody can draw and keep. It fills its place, and says
   * once it can be seen or that it doesn't load.
   */
  readonly Linked?: ComponentType<{ file: Cover; there: () => void; broken: () => void }>;
  /**
   * What takes the place of its small picture while somebody points at the card, or nothing when this file is too large for
   * that. It calls `there` once it can be seen. It stands in the link of its card, so a click opens that.
   */
  readonly Alive?: ComponentType<{ file: Cover; load: Load; there: () => void }>;
  /** A class of its own for what lies behind its small picture, when that is see-through. */
  readonly behind?: string;
  /** What stands in the corner of its small picture, such as "GIF". */
  readonly badge?: (file: Cover) => ReactNode;
  /** As a part of a text. `href` opens it in the viewer. */
  readonly Inline: ComponentType<{ file: File; load: Load; href: string; broken: () => void }>;
  /** Written out in full with the files it names, where it is what explains a record. Only for a type that people write in. */
  readonly Document?: ComponentType<Pick<Given, 'load' | keyof Names> & { file: File; broken: () => void }>;
  /** A hook, so everything about an open file is in one place while the viewer decides where it stands. */
  readonly useFull: (given: Given) => Full;
  /** What it says in the place of one that it doesn't show, such as one that is too large. */
  readonly refuses?: (file: Cover) => string | undefined;
  /** Two of them can be seen as one, split or laid over each other, and not only side by side. */
  readonly compares?: boolean;
  /** What it needs of a popup, when that isn't all the room there is: the width of a text, or not much height. */
  readonly popup?: 'text' | 'low';
  /** It can have the whole screen. */
  readonly fullScreen?: boolean;
  /** How to point at a spot, and what to say after a click beside everything. */
  readonly hint?: string;
  readonly missed?: string;
  /** What plays starts over at its end, until somebody chooses otherwise. */
  readonly repeats?: boolean;
  /**
   * Gets one ready before it is drawn, such as the one next to the open one, so that it is there as soon as somebody goes
   * to it. It lets go of all it holds once `signal` says so.
   */
  readonly ahead?: (file: File, how: { load: Load; signal: AbortSignal }) => Promise<void>;
  /** Draws its small picture, or nothing when the file is small enough to be its own. */
  readonly draw?: (file: Cover, how: { load: Load; signal: AbortSignal }) => Promise<Blob | undefined>;
}
