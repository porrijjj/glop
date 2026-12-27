/** Why something on a website could not be read, with a button beside it while asking again can change that. */
import { useRetryLibraries } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { handsFocusTo } from '#page/pieces/refocus.ts';
import { Failed } from './updates.tsx';

interface Props {
  why: string;
  canRetry: boolean;
  isRetrying: boolean;
  onRetry: () => void;
}

/** The button goes once it has worked. */
const toField = handsFocusTo((around) => around.closest('[popover], dialog')?.querySelector('input'));

export const WithRetry = ({ why, canRetry, isRetrying, onRetry }: Props) => (
  <div className="flex items-center gap-2">
    <div className="min-w-0 flex-1">
      <Failed why={why} />
    </div>
    {canRetry && (
      <span ref={toField}>
        {/* It stays on meanwhile, so it keeps the focus when it fails again */}
        <Button onClick={onRetry}>{isRetrying ? 'Retrying…' : 'Retry'}</Button>
      </span>
    )}
  </div>
);

interface LibraryProps {
  /** What went wrong besides, which stands in its place. */
  failed: string | undefined;
  why: string | undefined;
  canRetry: boolean;
}

/** The same for libraries. */
export function LibraryFailed({ failed, why, canRetry }: LibraryProps) {
  const { isRetrying, retry } = useRetryLibraries();
  if (failed !== undefined || why === undefined) return <Failed why={failed} />;
  return <WithRetry why={why} canRetry={canRetry} isRetrying={isRetrying} onRetry={retry} />;
}
