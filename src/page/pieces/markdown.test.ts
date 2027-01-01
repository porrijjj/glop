// @vitest-environment happy-dom
import { createElement, type ComponentProps } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { expect, onTestFinished, test, vi } from 'vitest';
import { Markdown } from './markdown.tsx';

function shown(props: ComponentProps<typeof Markdown>) {
  const place = document.createElement('div');
  const own = createRoot(place);
  flushSync(() => own.render(createElement(Markdown, props)));
  onTestFinished(() => own.unmount());
  return place;
}

test('a text shows whatever is in it, however deep', () => {
  const deep = shown({ text: `${'>'.repeat(200)}x` });
  expect(deep.textContent).toContain('x');
  expect(deep.querySelectorAll('blockquote').length).toBeLessThan(30);
  const tooDeep = '>'.repeat(20_000);
  expect(shown({ text: tooDeep }).textContent).toBe(tooDeep);
  const failing = shown({
    text: '![The front](front.png)',
    file: () => {
      throw new Error('damaged');
    },
  });
  expect(failing.textContent).toBe('![The front](front.png)');
});

test('only paths in the project are asked for', () => {
  const file = vi.fn<(path: string, words: string) => string>(() => 'drawn');
  const linkTo = vi.fn<(path: string) => string>(() => '#there');
  const outside = [
    'https://a.example/x.png',
    'mailto:someone@example.com',
    '//a.example/x.png',
    '/etc/x',
    String.raw`\\there\x`,
    'C:/x',
    'data:,x',
    'javascript:alert(1)',
    'JavaScript&colon;alert(1)',
    'java&#10;script:alert(1)',
  ];
  const place = shown({ text: outside.map((to) => `![p](${to}) [w](${to})`).join('\n\n'), file, linkTo });
  expect([...file.mock.calls, ...linkTo.mock.calls]).toEqual([]);
  expect([...place.querySelectorAll('a')].map((one) => one.protocol)).toEqual([
    'https:',
    'https:',
    'mailto:',
    'mailto:',
  ]);
  shown({ text: '![p](../art/x.png) [w](notes.md)', file, linkTo });
  expect(file).toHaveBeenCalledWith('../art/x.png', 'p');
  expect(linkTo).toHaveBeenCalledWith('notes.md');
});

test('a link to a record is a card alone on its line, and a link among words or in a list', () => {
  const to = 'glopper://saltport/iron-hook-b2ftttcx97';
  const sign = { type: { name: 'Task', icon: 'check' } } as const;
  const known = new Map([[to, { id: 'hook', name: 'Iron hook', href: '#hook', sign }]]);
  const record = (one: string) => known.get(one);
  const place = shown({ text: `See ${to}, or [it](${to}).\n\n- ${to}\n\n\`${to}\`\n\n[The hook](${to})`, record });
  const links = [...place.querySelectorAll('a')];
  expect(links.map((one) => [one.closest('p, li, div')?.tagName, one.textContent])).toEqual([
    ['P', 'Iron hook'],
    ['P', 'it'],
    ['LI', 'Iron hook'],
    ['DIV', 'Iron hook'],
  ]);
});

test('a link inside a text goes to its heading, and none changes what is open', () => {
  const text = '[a](#open-questions-1) [b](#gone) [c](#/x/y)\n\n# Open questions?\n\n> ## Open *questions*';
  const place = shown({ text });
  const goes = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {});
  onTestFinished(() => goes.mockRestore());
  location.hash = '#/tasks/all';
  const links = [...place.querySelectorAll('a')];
  expect(links.map((one) => one.textContent)).toEqual(['a']);
  document.body.replaceChildren(place);
  links[0]?.click();
  expect(goes.mock.contexts).toEqual([place.querySelector('blockquote h4')]);
  expect(location.hash).toBe('#/tasks/all');
});
