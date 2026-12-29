// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { soon } from '#page/testing/soon.ts';
import { Button } from './pieces/button.tsx';

test('a button that waits says so and keeps its name, does nothing twice, and can be pressed again after that', async () => {
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  const root = createRoot(page);
  onTestFinished(() => root.unmount());
  const saved = Promise.withResolvers<void>();
  const save = vi.fn<() => Promise<void>>(() => saved.promise);
  root.render(<Button onClick={save}>Save</Button>);
  await soon(() => expect(page.querySelector('button')).not.toBeNull());
  const button = page.querySelector('button');
  button?.click();
  await soon(() => expect(button?.getAttribute('aria-busy')).toBe('true'));
  button?.click();
  expect(save).toHaveBeenCalledOnce();
  await soon(() => expect(button?.dataset['slow']).toBe('true'));
  expect(button?.textContent).toBe('Save');
  saved.resolve();
  await soon(() => expect(button?.hasAttribute('aria-busy')).toBe(false));
  expect(button?.dataset['slow']).toBeUndefined();
  button?.click();
  expect(save).toHaveBeenCalledTimes(2);
});
