/** For tests: gives everything a size, since happy-dom lays nothing out, and says what is on the screen. */

/** How high a row of the list is. */
export const TALL = 51;

export const main = () => document.querySelector('main .keeps-place');
const scrolls = (one: Element) => one.closest('.keeps-place');

/** There is room for a record beside a list. What scrolls is 500 px high here, what is around the rows as high as 1000 of them, and the rest as one. Gives how to end that. */
export function layOut(): () => void {
  const { prototype } = HTMLElement;
  const sizes = {
    offsetHeight: {
      get(this: HTMLElement) {
        if (scrolls(this) === this) return 500;
        return this.querySelector('[data-index]') ? 1000 * TALL : TALL;
      },
    },
    offsetWidth: { get: () => 1000 },
    clientHeight: { get: () => 500 },
    clientWidth: { get: () => 800 },
    getBoundingClientRect: {
      value(this: HTMLElement) {
        return new DOMRect(0, scrolls(this) === this ? 0 : -(scrolls(this)?.scrollTop ?? 0), 800, TALL);
      },
    },
  };
  const own = Object.keys(sizes).map((name) => [name, Object.getOwnPropertyDescriptor(prototype, name)] as const);
  for (const [name, size] of Object.entries(sizes))
    Object.defineProperty(prototype, name, { ...size, configurable: true });
  return () => {
    for (const [name, before] of own) {
      Reflect.deleteProperty(prototype, name);
      if (before) Object.defineProperty(prototype, name, before);
    }
  };
}

export const scroll = (top: number): void => {
  main()?.scrollTo(0, top);
  main()?.dispatchEvent(new Event('scroll'));
};

/** The names of the records of the list on the screen, with nothing for one that isn't here yet. */
export const drawn = () =>
  [...(main()?.querySelectorAll('[data-index]') ?? [])].map((row) => row.querySelector('a')?.textContent ?? '');
