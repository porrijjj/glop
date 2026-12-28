import { expect, onTestFinished, test } from 'vitest';
import { Line } from './line.ts';
import { newProject, remove } from './sample.ts';

test('whoever waits for a project has it before a program that saves again at once', () => {
  const root = newProject();
  onTestFinished(() => {
    remove(root);
  });
  const [mine, others] = [new Line(root), new Line(root)];
  const saving = others.take(0);
  expect(() => mine.take(0)).toThrow('locked');
  saving.letGo();
  expect(() => others.take(0)).toThrow('locked');
  mine.take(0).letGo();
  others.take(0).letGo();
});
