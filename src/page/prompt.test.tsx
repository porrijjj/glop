// @vitest-environment happy-dom
import { expect, onTestFinished, test, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { soon } from '#page/testing/soon.ts';
import { OverPage } from './pieces/over-page.tsx';
import { Prompt } from './pieces/prompt.tsx';

test('only its button accepts a prompt, and Escape closes nothing that is under it', async () => {
  const page = document.createElement('div');
  document.body.replaceChildren(page);
  const root = createRoot(page);
  onTestFinished(() => root.unmount());
  const told: string[] = [];
  const tell = (what: string) => vi.fn<() => void>(() => told.push(what));
  root.render(
    <OverPage title="settings" size="" onClose={tell('popup closed')}>
      <Prompt
        title="Remove Pies?"
        isDangerous
        accept="Remove"
        onAccept={tell('accepted')}
        onClose={tell('prompt closed')}
      />
    </OverPage>,
  );
  const prompt = () => page.querySelector('[role=alertdialog]');
  await soon(() => expect(prompt()?.contains(document.activeElement)).toBe(true));
  expect(document.activeElement?.tagName).not.toBe('BUTTON'); // or holding Enter in a menu would accept it
  const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
  document.activeElement?.dispatchEvent(escape);
  expect(told).toEqual(['prompt closed']);
  prompt()?.querySelector<HTMLElement>('button:last-of-type')?.click();
  expect(told).toEqual(['prompt closed', 'accepted']);
});
