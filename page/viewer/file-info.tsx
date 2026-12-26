/** What is known about a file: why it is there, what it is, what is in it from elsewhere and what made it. */
import type { ReactNode } from 'react';
import type { File } from '#calls/shapes/files.ts';
import type { Path } from '#calls/shapes/ids.ts';
import { sayClock } from '#page/pieces/clock.ts';
import type { Pane } from '#page/pieces/file-type.ts';
import { Pairs } from '#page/pieces/named-facts.tsx';
import { gone } from '#page/pieces/words.ts';
import { WebLink } from '#page/pieces/web-link.tsx';

type Info = File['info'];
export type Fact = Info['facts'][number];
type Origin = Info['sources'][number];

export interface FileInfoProps {
  file: File;
  /** Its name stands first, where it is one of two. */
  named?: boolean;
  /** What only the page found out, for a file nobody else measured. */
  measured: Pane['measured'];
  draw: (fact: Fact) => ReactNode;
  /** Where another file of the project opens. */
  linkTo: (path: Path) => string;
}

const NOT = 'Not recorded';
const LACKING: Readonly<Record<string, string>> = {
  author: 'Author',
  license: 'License',
  sources: 'Sources',
  tools: 'Made with',
};

const Quiet = ({ children }: { children: ReactNode }) => <p className="text-soft">{children}</p>;

/** Only those there is something to say about. */
const said = (facts: readonly (readonly [id: string, name: string, value: ReactNode])[]) =>
  facts.flatMap(([id, name, value]) => (value === undefined ? [] : [{ id, name, value }]));

export function FileInfo({ file, named = false, measured, draw, linkTo }: FileInfoProps) {
  const { note, facts, sources, tools, unrecorded = [] } = file.info;
  const { width, height, seconds } = { ...measured, ...file };
  const own = facts.map((fact) => ({ id: fact.id, name: fact.name, value: draw(fact) }));
  const at = facts.findIndex(({ kind }) => kind === 'bytes'); // all that says how large it is stands together
  const size = said([
    ['dimensions', 'Dimensions', width === undefined ? undefined : `${width} × ${height}`],
    ['length', 'Length', seconds === undefined ? undefined : sayClock(seconds)],
  ]);
  const origins = [
    { id: 'sources', name: 'Sources', all: sources, unrecorded: unrecorded.includes('sources') },
    { id: 'tools', name: 'Made with', all: tools, unrecorded: unrecorded.includes('tools') },
  ];
  return (
    <div className="grid gap-3 px-4 pt-3 pb-4 wrap-anywhere">
      {named && <h4 className="font-3">{file.name}</h4>}
      {note !== undefined && <p>{note}</p>}
      <Pairs facts={own.toSpliced(at < 0 ? own.length : at + 1, 0, ...size)} />
      {origins.every((one) => one.unrecorded && one.all.length === 0) ? (
        <Quiet>No sources or tools recorded.</Quiet>
      ) : (
        origins.map(({ id, ...one }) => <Origins key={id} {...one} linkTo={linkTo} />)
      )}
    </div>
  );
}

interface OriginsProps extends Pick<FileInfoProps, 'linkTo'> {
  name: string;
  all: readonly Origin[];
  /** Nobody wrote them down for this file. Some can be there all the same, which came along with another one. */
  unrecorded: boolean;
}

const Origins = ({ name, all, unrecorded, linkTo }: OriginsProps) => (
  <section className="-mx-4 grid gap-3 border-t border-line px-4 pt-3">
    <div>
      <h4 className="mb-1 font-3">{name}</h4>
      {all.length === 0 && <Quiet>{unrecorded ? NOT : 'Nothing from outside included'}</Quiet>}
      <div className="grid gap-3">
        {all.map((origin) => (
          <OneOrigin key={JSON.stringify(origin)} origin={origin} linkTo={linkTo} />
        ))}
      </div>
    </div>
    {all.length > 0 && unrecorded && <Quiet>{NOT} for this file itself</Quiet>}
  </section>
);

interface OneProps extends Pick<FileInfoProps, 'linkTo'> {
  origin: Origin;
}

function OneOrigin({ origin, linkTo }: OneProps) {
  const { from, author, version, changed, via, license, note, unrecorded = [] } = origin;
  const facts = [
    ...said([
      ['author', 'Author', author],
      ['version', 'Version', version],
      ['changed', 'Edited', changed === undefined ? undefined : changed ? 'Yes' : 'No'],
      ['via', 'Downloaded from', via === undefined ? undefined : <WebLink href={via}>{siteOf(via)}</WebLink>],
      ['license', 'License', license && <License license={license} linkTo={linkTo} />],
      ['credit', 'Credit', license?.credit],
      ['note', 'Note', note],
    ]),
    ...unrecorded.map((id) => ({ id: `no ${id}`, name: LACKING[id] ?? id, value: <Not /> })),
  ];
  return (
    <section>
      <h5 className="font-2">
        <Named origin={origin} linkTo={linkTo} />
        {origin.state && <span className="text-soft"> {gone[origin.state]}</span>}
      </h5>
      {from && <Quiet>From {from.join(', ')}</Quiet>}
      {facts.length > 0 && <Pairs facts={facts} />}
    </section>
  );
}

const Not = () => <span className="text-soft">{NOT}</span>;

/** Another file of the project opens here, and anything else beside glop. */
function Named({ origin: { name, link, file }, linkTo }: OneProps) {
  if (file !== undefined)
    return (
      <a href={linkTo(file)} className="text-blue underline">
        {name}
      </a>
    );
  return link === undefined ? name : <WebLink href={link}>{name}</WebLink>;
}

const License = ({ license, linkTo }: Pick<FileInfoProps, 'linkTo'> & { license: NonNullable<Origin['license']> }) => (
  <>
    {license.link === undefined ? license.name : <WebLink href={license.link}>{license.name}</WebLink>}{' '}
    {license.copy !== undefined && (
      <a href={linkTo(license.copy)} className="text-blue hover:underline">
        Saved copy
      </a>
    )}
  </>
);

const siteOf = (link: string) => (URL.canParse(link) ? new URL(link).hostname.replace(/^www\./u, '') : link);
