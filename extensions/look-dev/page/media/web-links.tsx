import { fileOf } from '#extensions/look-dev/page/sample/file-of.ts';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';
import { Open, Small } from '#extensions/look-dev/page/sample/viewing.tsx';
import { Example, Topic } from '#extensions/look-dev/page/topic.tsx';

const LAMP = {
  path: 'https://lamps.example/harbor',
  type: null,
  name: 'Lamps of the old harbor',
  link: 'https://lamps.example/harbor',
  site: 'lamps.example',
};
const pictured = fileOf({ ...LAMP, preview: FILES.lantern.preview });
const signed = fileOf({ ...LAMP, icon: FILES.lanternColors.preview });
const bare = fileOf(LAMP);

export default function WebLinks() {
  return (
    <Topic
      name="Web links"
      about="A page on another website stands beside files, but opens there. Nobody can comment on it."
    >
      <Example name="With a picture" about="The one the website has for it.">
        <Small file={pictured} />
      </Example>
      <Example name="With an icon" about="That of the website, and its name.">
        <Small file={signed} />
      </Example>
      <Example name="With neither">
        <Small file={bare} />
      </Example>
      <Example name="Full" wide>
        <Open file={pictured} />
      </Example>
    </Topic>
  );
}
