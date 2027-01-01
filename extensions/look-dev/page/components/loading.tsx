import { Button, Coming, Entries, EntryComing, Skeleton, SkeletonBox, SkeletonLine } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { FILES } from '#extensions/look-dev/page/sample/files.ts';

const File = ({ preview, share }: { preview: string | null; share?: number }) => (
  <div className="small-file coming">
    <Coming file={{ preview }} loading icon="image" share={share} />
  </div>
);

export default {
  name: 'Loading',
  about: 'Holds the space of content that is still loading.',
  examples: [
    { name: 'File', shows: <File preview={FILES.boat.preview} /> },
    { name: 'File with percentage', shows: <File preview={null} share={0.42} /> },
    {
      name: 'Text',
      shows: (
        <div className="as-menu">
          <Skeleton>
            <SkeletonLine length="whole" />
            <SkeletonLine length="long" />
          </Skeleton>
        </div>
      ),
    },
    {
      name: 'Box',
      shows: (
        <Skeleton>
          <SkeletonBox size="h-control-2 w-share" />
        </Skeleton>
      ),
    },
    {
      name: 'In a button',
      shows: (
        <Button look="main" going>
          Save
        </Button>
      ),
    },
    {
      name: 'Row',
      size: 'half',
      shows: (
        <Skeleton>
          <Entries>
            <EntryComing />
          </Entries>
        </Skeleton>
      ),
    },
  ],
  rules: [
    'A file or picture shows a ring; everything else uses gray shapes matching the incoming size.',
    'Appears only after a short delay so fast loads never flash.',
    'Existing content stays visible until the new content arrives.',
    'Show a percentage only when it is known.',
  ],
} satisfies Part;
