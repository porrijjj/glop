/** A model on a card and in a text. */
import { useEffect, useEffectEvent, useRef, useState, type ComponentProps } from 'react';
import { Loading, useFailed, useNear, type FileType } from '#page/for-extensions.ts';
import { Sheet } from './sheet.tsx';
import { Stage } from './stage.ts';
import { useModel } from './use-model.ts';

type AliveProps = ComponentProps<NonNullable<FileType['Alive']>>;

/** It lies in a link over its card. A click opens that, and dragging turns the model. */
export function Moving({ file, load, there }: AliveProps) {
  const [stage] = useState(() => new Stage(1));
  const isThere = useModel({ stage, n: 0, file, load, near: true }) === 'there';
  const tell = useEffectEvent(there);
  useEffect(() => stage.set({ stands: 'alone', wheel: false, repeats: true }), [stage]);
  useEffect(() => {
    if (!isThere) return;
    tell();
    stage.movement.play();
  }, [stage, isThere]);
  return <Sheet stage={stage} n={0} says={`${file.name}, 3D model`} does="opens" className="model-small" />;
}

const shareOf = ({ loaded }: { loaded?: number }) => (loaded === undefined ? {} : { share: loaded });

/** It moves while somebody points at it, and leaves the wheel to the text. */
export function Inline({ file, load, broken }: ComponentProps<FileType['Inline']>) {
  const { preview, width, height } = file;
  const box = useRef<HTMLDivElement>(null);
  const near = useNear(box);
  const [stage] = useState(() => new Stage(1));
  const state = useModel({ stage, n: 0, file, load, near });
  useFailed(state === 'damaged', broken);
  useEffect(() => stage.set({ stands: 'alone', wheel: false, repeats: true }), [stage]);
  return (
    <div
      ref={box}
      onPointerEnter={() => stage.movement.play()}
      onPointerLeave={stage.movement.pause}
      className="model-part"
    >
      <div className="model-behind model-sheet">
        <Sheet stage={stage} n={0} says={`${file.name}, 3D model. Drag to rotate`} className="model-small" />
      </div>
      <Loading loading={state !== 'there'} icon="shapes" {...(typeof state === 'object' && shareOf(state))}>
        {preview === null ? undefined : (
          <img src={preview} alt="" width={width} height={height} className="model-behind model-before" />
        )}
      </Loading>
    </div>
  );
}
