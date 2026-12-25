/** The tags somebody has to choose from before a stage can be approved, a row for each. */
import { Finding } from '#page/pieces/finding.tsx';
import { Markdown } from '#page/pieces/markdown.tsx';
import { Notice } from '#page/pieces/notice.tsx';
import { iconOf } from '#page/pieces/icons.ts';
import { Pill } from '#page/pieces/pill.tsx';
import { Told } from './ahead.tsx';
import type { Shown } from './facts.tsx';
import type { Stage } from './steps.ts';

export const Unchosen = ({ shown: { byId }, stage }: { shown: Shown; stage: Stage }) =>
  stage.unchosen?.map(({ group, tags }) => {
    const {
      name = String(group),
      about: why,
      icon,
      color = '',
      choices = [],
    } = byId.properties.get(String(group)) ?? {};
    return (
      <div key={group}>
        <div className="grid justify-items-start gap-2 pb-3 text-2">
          <Notice tone="amber">
            <strong className="mr-2">Choose a tag for {name}</strong>
            This stage cannot be approved without it.
          </Notice>
          {why !== undefined && <Told text={why} />}
        </div>
        <div className="findings findings-alone">
          {choices
            .filter(({ id }) => tags.includes(id))
            .map(({ id, name: tag, about }) => (
              <Finding
                key={String(id)}
                name={tag}
                look={<Pill name={tag} group={{ name, icon: iconOf(icon), color }} />}
                says={about !== undefined && <Markdown text={about} wide />}
              />
            ))}
        </div>
      </div>
    );
  });
