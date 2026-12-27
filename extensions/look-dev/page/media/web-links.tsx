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
const signed = fileOf({ ...LAMP, icon: FILES.colors.preview });
const bare = fileOf(LAMP);

export default function WebLinks() {
  return (
    <Topic
      name="Web links"
      about="External web pages appear alongside files and open outside Glopper. Comments are not supported on web links."
    >
      <Example name="With preview image" about="Displays the preview image provided by the linked page.">
        <Small file={pictured} />
      </Example>
      <Example name="With site icon" about="Shows the site’s favicon and site name when no preview image is available.">
        <Small file={signed} />
      </Example>
      <Example
        name="No preview or icon"
        about="Shows a globe icon and the site name when neither a preview image nor a site icon is available."
      >
        <Small file={bare} />
      </Example>
      <Example name="Full" about="Shows the page title and preview image. The button opens the page externally." wide>
        <Open file={pictured} />
      </Example>
    </Topic>
  );
}
