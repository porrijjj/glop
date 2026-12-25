/** The small picture of one on another website. It holds still, also when the file moves. */
import { useEffect, useEffectEvent, useRef, type ComponentProps } from 'react';
import type { FileType } from '#page/pieces/file-type.ts';

/** On its longer side. */
const MOST = 512;

function copy(image: HTMLImageElement, paper: HTMLCanvasElement) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const by = Math.min(1, MOST / Math.max(width, height));
  paper.width = Math.max(1, width * by);
  paper.height = Math.max(1, height * by);
  paper.getContext('2d')?.drawImage(image, 0, 0, paper.width, paper.height);
}

export function Linked({ file: { url }, there, broken }: ComponentProps<NonNullable<FileType['Linked']>>) {
  const paper = useRef<HTMLCanvasElement>(null);
  const show = useEffectEvent((image: HTMLImageElement) => {
    if (paper.current) copy(image, paper.current);
    there();
  });
  const fail = useEffectEvent(broken);
  useEffect(() => {
    if (url === undefined) return () => {};
    const image = new Image();
    let left = false;
    image.src = url;
    image.decode().then(
      () => left || show(image),
      () => left || fail(),
    );
    return () => {
      left = true;
      image.src = '';
    };
  }, [url]);
  return <canvas ref={paper} />;
}
