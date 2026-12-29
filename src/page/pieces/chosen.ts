/** How a line looks that somebody came for, and how a screen reader hears of it. */
export const chosenIf = (chosen: boolean | undefined, className: string) =>
  chosen === true ? ({ 'aria-current': true, className: `${className} chosen-line` } as const) : { className };
