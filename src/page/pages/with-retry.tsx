/** The button that asks a website once more, while that can change why something could not be read. */
import { useRetryLibraries } from '#page/data/settings.ts';
import { Button } from '#page/pieces/button.tsx';
import { handsFocusTo } from '#page/pieces/refocus.ts';
import { Failed } from './updates.tsx';

interface RetryProps {
  isRetrying: boolean;
  onRetry: () => void;
}

/** The button goes once it has worked. */
const toField = handsFocusTo((around) => around.closest('[popover], dialog')?.querySelector('input'));

/** It stays on meanwhile, so it keeps the focus when it fails again. */
export const Retry = ({ isRetrying, onRetry }: RetryProps) => (
  <span ref={toField}>
    <Button going={isRetrying} onClick={onRetry}>
      {isRetrying ? 'Retrying…' : 'Retry'}
    </Button>
  </span>
);

interface LibraryProps {
  /** What went wrong besides, which stands in its place. */
  failed?: string | undefined;
  why: string | undefined;
  canRetry: boolean;
}

/** Why libraries could not be read. There is room for the button beside it. */
export function LibraryFailed({ failed, why, canRetry }: LibraryProps) {
  const { isRetrying, retry } = useRetryLibraries();
  if (failed !== undefined || why === undefined) return <Failed why={failed} />;
  return (
    <div className="flex items-center gap-2">
      <div className="min-w-0 flex-1">
        <Failed why={why} />
      </div>
      {canRetry && <Retry isRetrying={isRetrying} onRetry={retry} />}
    </div>
  );
}
