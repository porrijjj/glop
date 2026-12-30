/** What a command adds for whoever asked something: that there is an answer, and what to do with it. */
import type { News } from '#backend/calls/news.ts';
import { count } from './words.ts';

const isAnswered = ({ from }: News) => from === undefined;

/** Only one line, however many there are, since it can stand below every command. */
function toView([first, ...others]: readonly News[]): string[] {
  if (!first) return [];
  const { record, question, from } = first;
  const what = isAnswered(first)
    ? `Your question on ${record.name} was answered`
    : `${from} replied to your question on ${record.name}`;
  const more = others.length > 0 ? ` (${count(others.length, 'more question')})` : '';
  return [`${what}${more}. View it: glopper show ${record.id} --comment ${question}`];
}

function toClose(one: News): string {
  const command = `glopper close-question ${one.record.id} ${one.question}`;
  return isAnswered(one)
    ? `The answer stays visible, so close this question once you know what to do: ${command}`
    : `Close it with ${command} if this reply settles your question, or reply with glopper reply.`;
}

/** `said` is what the command says itself, and `comment` the only one it shows. */
export function newsText(news: readonly News[], said: string, comment: string | undefined): string[] {
  const shown = news.find(({ question }) => question === comment);
  if (shown) return [toClose(shown)];
  return toView(news.filter(({ question }) => !said.includes(question)));
}
