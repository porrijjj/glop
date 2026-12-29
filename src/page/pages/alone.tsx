/** One sentence in place of the whole page, while there is nothing else to show. */
import { SaysInMiddle } from '#page/pieces/middle.tsx';
import { LOST } from './no-answer.tsx';

export const Alone = ({ says }: { says: string }) => (
  <main className="flex min-h-0 flex-1 flex-col">
    <SaysInMiddle says={says} whole />
  </main>
);

export const LostAlone = () => <Alone says={LOST} />;
