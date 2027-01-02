/** A page, such as a finished web game. Its own code runs only after somebody has pressed its button. */
import type { ComponentProps } from 'react';
import { PagePicture, PlayButton, useStart, type FileType } from '#page/for-extensions.ts';
import code from './code.tsx';

type Props = ComponentProps<NonNullable<FileType['Small']>>;

const InPlace = ({ file, place }: Pick<Props, 'file'> & { place: 'card' | 'row' }) => {
  const start = useStart();
  return (
    <>
      <PagePicture file={file} otherwise="code" place={place} />
      <PlayButton
        does="start"
        name={file.name}
        place={place === 'row' ? 'row' : 'corner'}
        press={() => start(file.path)}
      />
    </>
  );
};

export default {
  ...code,
  Small: ({ file }) => <InPlace file={file} place="card" />,
  Row: ({ file }) => <InPlace file={file} place="row" />,
  useFull: (given) => {
    const start = useStart();
    const [{ path }] = given.files;
    return {
      ...code.useFull(given),
      buttons: [{ icon: 'rocket', label: 'Start', press: () => start(path) }],
    };
  },
} satisfies FileType;
