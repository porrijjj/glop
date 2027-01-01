import type { SavedStagedEvent, SavedByHandEvent } from '#backend/files/events.ts';
import { commentsOf } from '#backend/files/now.ts';
import { ANN, fill, lookAt, savedAt } from '#backend/files/sample.ts';
import type { Random } from './random.ts';

const WHO = { user: ANN };
/** What can happen to a task and to a record with stages. */
type AnyEvent = SavedByHandEvent & SavedStagedEvent;

interface Of {
  readonly id: string;
  readonly place: string;
}

/** Asks something, or does with something said before whatever anybody can do with it, also what makes no sense any more. */
export function discuss(root: string, of: Of, random: Random): void {
  const { files, found } = lookAt(root);
  const saved = savedAt(files, found, of.id);
  if (!saved) return; // nobody can read it just now
  const comments = commentsOf(saved);
  const question = { options: ['Six', 'Ten'], for: [ANN] };
  const ask: AnyEvent = { what: 'commented', who: WHO, text: 'How many?', question };
  if (comments.length === 0) {
    fill(root, (all) => all.happened(of.place, ask));
    return;
  }
  const { id: comment, answers = comment } = random.one(comments);
  const own = { who: WHO, comment };
  const event = random.one<AnyEvent>([
    ask,
    { ...ask, answers },
    { what: 'commented', who: WHO, text: 'So be it.', answers },
    { what: 'commented', who: WHO, answers, resolved: random.below(2) === 0 },
    { what: 'answered', ...own, option: random.one(['Six', 'Ten', null]) },
    { what: 'answered', ...own, option: 'Six' },
    { what: 'answer deleted', ...own },
    { what: 'question closed', ...own },
    { what: 'reacted', ...own, emoji: '👀' },
    { what: 'reacted', ...own, emoji: random.one(['👀', '✅']) },
    { what: 'reaction deleted', ...own, emoji: '👀' },
    { what: 'comment edited', ...own, text: 'How many eggs?' },
    { what: 'comment deleted', ...own },
  ]);
  fill(root, (all) => all.happened(of.place, event));
}
