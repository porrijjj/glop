/**
 * The frame that something with a size is seen through, such as a picture. It is as high as all of that needs, or fills a
 * place with a height. What is in it lies over it, and finds that size in `--wide` and `--high`.
 */
import type { ComponentProps } from 'react';

interface Props extends Omit<ComponentProps<'div'>, 'style'> {
  /** In pixels. Nothing while nobody knows it. */
  width: number | undefined;
  height: number | undefined;
}

export const Fitted = ({ width, height, className = '', ...more }: Props) => (
  <div
    {...more}
    className={`fitted ${className}`}
    style={{ ['--wide' as string]: width, ['--high' as string]: height }}
  />
);
