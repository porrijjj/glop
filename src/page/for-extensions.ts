/**
 * What Glopper promises to extensions that draw a type of file, a view, a section, a tab of a record or a value. Their code gets it as
 * `glopper/page`, and React as `react` and `react/jsx-runtime`, which are the very ones of the page. An extension on
 * somebody's computer breaks when any of this changes, so change nothing here by accident.
 *
 * The promise is this, and what it means there:
 *
 * - what the `page` of a file type gives as its default, which is `FileType` with everything in it
 * - what the `page` of a view gives as its default, which is a component, and what that gets, which is `GivenView`, or
 *   only `GivenAlone` when it shows no records. What is in its `list`, `group` and `shown` is only for the pieces below. Of a
 *   record, its `id`, its `name` and its `about` count
 * - what the `page` of a section or of a tab of a record gives as its default, which is a component, and what that gets, which
 *   is `GivenSection` without `known` and `toOrigin`. Of its `record`, the `id`, the `name` and the `properties` count
 * - what the `page` of a kind of property gives as its default, which is a component, and what that gets, which is `GivenValue`
 * - the pieces below, with what they take
 * - the version of React in `package.json`
 * - of the names in `style.css` those of spacing (`--spacing-0` to `6`, `side`, `column` and `control-1` to `3`), corners, text
 *   (its size, weight, font and lines) and the colors for surfaces, words, meaning and what lies over a file, and `--color-violet`
 * - that the `style` of an extension reaches only what it draws. Where its file is open, it can ask for `--room-above`, which
 *   the name over its corner takes, and between other things for `--room-around` and `--tallest`, its margin and its height
 *
 * It holds from the first release on, for every Glopper that the `needs` of an extension allows. `for-pieces.ts` has
 * all other pieces, without a promise.
 */
export type { Cover, File } from '#calls/shapes/files.ts';
export type { Spot } from '#calls/shapes/activity.ts';
export type { FileType, Full, Given, Load, Names, Pane, Pin, Player } from './pieces/file-type.ts';

/** Says once that a file didn't load. */
export { useFailed } from './pieces/again.ts';
/** The arrow of what opens and closes. With Alt it takes everything under it along, and with Shift and Alt all there is. */
export { Fold, type Folds } from './pieces/fold.tsx';
/** Whether something is on or near the screen. */
export { useNear } from './pieces/near.ts';
export { Icon } from './pieces/icon.tsx';
/** Stands in the place of something until it is there. */
export { Loading } from './pieces/loading.tsx';
/** Text with formatting. */
export { Markdown } from './pieces/markdown.tsx';
/** The pins and frames of comments on a picture, and how to point at a spot of it. */
export { PinButton, Spots, type Box } from './pieces/spots.tsx';
/** Plays something in the viewer. */
export { Deck } from './pieces/deck.ts';
export { TimeBar, type Mark } from './pieces/time-bar.tsx';
export { PlayButton } from './pieces/play-button.tsx';
/** What a view draws its records with: the place that scrolls, all rows with their headings, and a record as its card or its name. */
export type { AloneCode, GivenAlone, GivenView, ViewCode } from './views/view-code.ts';
export type { GivenSection, SectionCode } from './views/section-code.ts';
export type { GivenValue, ValueCode } from './views/drawn-value.tsx';
export { Room } from './pieces/room.tsx';
export { Lines, type Side } from './views/lines.tsx';
export { CardsHeading } from './views/group.tsx';
export { RecordCard, RecordLink } from './views/record.tsx';
export { recordOf } from './data/lines.ts';
/** For a player of the browser with its own buttons. */
export { playsAlone } from './pieces/one-plays.ts';
