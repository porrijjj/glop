import { useState, type ReactNode } from 'react';
import { Finding, Findings, Result, Status, Thumb, Tile, Tiles } from '#page/for-pieces.ts';
import { HERE, type Topic } from '#extensions/look-dev/page/topic.tsx';
import { PICTURE } from './thumb.tsx';

function useFold(start: boolean) {
  const [open, onFold] = useState(start);
  return { open, onFold };
}

const files = (
  <Tiles>
    <Tile name="lantern-outline.png" href={HERE}>
      <Thumb place="tile" preview={PICTURE} icon="image" />
    </Tile>
  </Tiles>
);

const Row = ({ open = false, ...finding }: { open?: boolean; name: string; says: string; children: ReactNode }) => (
  <Finding {...finding} fold={useFold(open)} />
);

function Try() {
  const failed = useFold(true);
  const passed = useFold(true);
  return (
    <div>
      <Findings name="Fail" look={<Status name="Fail" tone="red" size="around" />} count={2} first {...failed}>
        <Row name="Outline" says="Still a quarter wider than the drawing at the top." open>
          <Result>{files}</Result>
        </Row>
        <Row
          name="All sides"
          says="The glass sits too far back, and the hook leans to the left when you look at it from the side of the boat, where most of the players will see it first."
        >
          <Result outcome={{ name: 'Fail', tone: 'red' }} about="From the left" says="The hook leans." />
          <Result outcome={{ name: 'Pass', tone: 'green' }} about="From the front" says="Everything lines up.">
            {files}
          </Result>
          <Result outcome={{ name: 'Open', tone: 'amber' }} about="From below" says="Nobody can see it yet." />
        </Row>
      </Findings>
      <Findings
        name="Pass"
        look={<Status name="Pass" tone="green" size="around" />}
        count={1}
        first={false}
        {...passed}
      >
        <Finding name="Grip" of={{ says: 'Handle, Whole asset' }} says="A gloved hand fits around it." />
      </Findings>
    </div>
  );
}

export default [
  {
    name: 'Validation results',
    about:
      'One row per validation and review, grouped by outcome. Click a row to expand its details; rows without details are read-only.',
    shown: <Try />,
  },
] satisfies Topic[];
