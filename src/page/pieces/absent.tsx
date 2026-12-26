import { Icon } from './icon.tsx';

interface Props {
  /** What is wrong, such as "Missing file". */
  says: string;
  /** What it is about. */
  name?: string;
  /** Something is broken, not only gone. */
  bad?: boolean;
}

/** In the place of a file or a picture that can't be shown. It fills that place. */
export const Absent = ({ says, name, bad = false }: Props) => (
  <div className="flex size-full flex-col items-center justify-center gap-1 bg-deep p-3 text-center text-1 wrap-anywhere text-firm">
    <span className={`mb-1 flex icon-3 ${bad ? 'text-red' : ''}`}>
      <Icon name={bad ? 'failed' : 'file'} size={3} />
    </span>
    <strong className={`text-2 font-2 ${bad ? 'text-red' : 'text-ink'}`}>{says}</strong>
    {name !== undefined && <span>{name}</span>}
  </div>
);
