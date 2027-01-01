/** The place of one file, and what stands in it for that. */
import type { ComponentProps, ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import { Coming } from '#page/pieces/loading.tsx';
import { Fitted } from '#page/pieces/fitted.tsx';

export const Place = ({ children }: { children: ReactNode }) => (
  <div className="relative size-full overflow-hidden bg-sunk">{children}</div>
);

/** What stands in for a file whose size is known takes the same room. Any other has some room of its own. */
export const InsteadOf = ({ file: { width, height }, children }: { file: Partial<File>; children: ReactNode }) => (
  <Place>
    {width === undefined || height === undefined ? (
      <div className="file-instead">{children}</div>
    ) : (
      <Fitted width={width} height={height}>
        <div className="absolute inset-0">{children}</div>
      </Fitted>
    )}
  </Place>
);

const UNKNOWN = { preview: null };

/** Only what stands for the file until its type is there, or all that is known of it. */
export const Waiting = ({ file, icon }: { file?: File | undefined } & Pick<ComponentProps<typeof Coming>, 'icon'>) => (
  <InsteadOf file={file ?? {}}>
    <Coming file={file ?? UNKNOWN} icon={icon} loading />
  </InsteadOf>
);
