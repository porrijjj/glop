/** Stands in the place of a file until that is there: its small picture, or the icon of what is coming. */
import type { ComponentProps } from 'react';
import { Loading } from './loading.tsx';

interface Props extends Pick<ComponentProps<typeof Loading>, 'icon'> {
  file: { preview: string | null; width?: number | undefined; height?: number | undefined };
  loading: boolean;
  share?: number | undefined;
  /** The class of what lies behind the picture, when that is see-through. */
  behind?: string | undefined;
}

/** The picture is no larger than the file will be. One without a size fills its place, and so does its picture. */
export function Coming({ file: { preview, width, height }, loading, share, icon, behind = '' }: Props) {
  const size = width === undefined ? 'size-full' : 'max-h-full max-w-full';
  return (
    <Loading loading={loading} icon={icon} {...(share !== undefined && { share })}>
      {preview === null ? undefined : (
        <img src={preview} alt="" width={width} height={height} className={`object-contain ${size} ${behind}`} />
      )}
    </Loading>
  );
}
