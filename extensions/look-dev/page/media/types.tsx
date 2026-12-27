/** Every type of file that the project knows, one at a time and all with the same layout, however many there are. */
import { useState, type MouseEvent } from 'react';
import { Icon, Tabs } from '#page/for-pieces.ts';
import { SAMPLES, type Moving, type Sample } from '#extensions/look-dev/page/sample/types.ts';
import { Open, Small, useFileTypes, Within } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, HERE, Topic } from '#extensions/look-dev/page/topic.tsx';

/** One that moves is another thing in each size. */
const Moves = ({ moving: { name, about, file, says } }: { moving: Moving }) => (
  <Example name={name} about={about} wide>
    <Small file={file} says={says} />
    <Open file={file} />
  </Example>
);

const OfType = ({ sample: { file, small, says, within, full, comments, moving, more } }: { sample: Sample }) => (
  <>
    <Example name="Thumbnail" about={small}>
      <Small file={file} says={says} />
    </Example>
    {within !== undefined && (
      <Example name="Inline" about={within}>
        <Within file={file} />
      </Example>
    )}
    <Example name="Full" about={full} wide>
      <Open file={file} {...(comments && { comments, side: 'comments' })} />
    </Example>
    {moving && <Moves moving={moving} />}
    {more?.map(({ name, about, ...open }) => (
      <Example key={name} name={name} about={about} wide>
        <Open {...open} />
      </Example>
    ))}
  </>
);

/** Its tabs are links as everywhere, and none of them leads away from here. */
const hrefOf = (id: string) => `${HERE}/${id}`;

export default function Types() {
  const types = useFileTypes();
  const [picked, setPicked] = useState(types[0]?.id);
  const open = types.find(({ id }) => id === picked);
  const pick = (event: MouseEvent) => {
    const to = event.target instanceof Element && event.target.closest('a')?.getAttribute('href');
    const next = types.find(({ id }) => hrefOf(id) === to);
    if (next) setPicked(next.id);
  };
  const sample = open && SAMPLES[open.id];
  return (
    <Topic
      name="File types"
      about="A file is a thumbnail in lists and on cards, stands inline in a document, and opens in full. Extensions provide the file types. Pick one to see it in each size, followed by what only that type has."
    >
      <div className="of-types" onClickCapture={pick}>
        <Tabs
          label="File types"
          open={picked}
          tabs={types.map(({ id, name, icon }) => ({ id, name, icon, href: hrefOf(id) }))}
        />
      </div>
      {sample && <OfType key={picked} sample={sample} />}
      {open && !sample && (
        <Example name={open.name} about="Added by a project extension. No built-in preview example is available here.">
          <Icon name={open.icon} />
        </Example>
      )}
    </Topic>
  );
}
