import type { SavedAssetEvent, SavedTaskEvent } from '#backend/files/events.ts';
import { onDisk, outline } from '#backend/files/look.ts';
import { commentsOf } from '#backend/files/now.ts';
import { readAsset, readTask } from '#backend/files/read.ts';
import { ANN, fill } from '#backend/files/sample.ts';
import type { Random } from './random.ts';

const WHO = { user: ANN };
/** What can happen to a task and to an asset. */
type AnyEvent = SavedTaskEvent & SavedAssetEvent;

interface Of {
  readonly kind: 'tasks' | 'assets';
  readonly id: string;
  readonly place: string;
}

function savedIn(root: string, { kind, id }: Of) {
  const files = onDisk(root);
  const found = outline(files);
  if (kind === 'assets') {
    const asset = found.assets.get(id);
    return asset && readAsset(files, asset).value;
  }
  const task = found.tasks.get(id);
  return task && readTask(files, task).value;
}

/** Asks something, or does with something said before whatever anybody can do with it, also what makes no sense any more. */
export function discuss(root: string, of: Of, random: Random): void {
  const saved = savedIn(root, of);
  if (!saved) return; // nobody can read it just now
  const comments = commentsOf(saved);
  const question = { options: ['Six', 'Ten'], for: [ANN] };
  const ask: AnyEvent = { what: 'commented', who: WHO, text: 'How many?', question };
  if (comments.length === 0) {
    fill(root, (all) => all.happened(of.kind, of.place, ask));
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
  fill(root, (all) => all.happened(of.kind, of.place, event));
}
