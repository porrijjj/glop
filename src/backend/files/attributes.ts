/**
 * Keeps Git from changing the line endings of files when somebody checks them out on another system. They would have another
 * fingerprint, and what was approved would be open again. It is a file in the folder itself, so it moves along with it and
 * the rules of the project stay as they are.
 */
export const ATTRIBUTES = '.gitattributes';

/**
 * What the file has to say, beginning with what is there. Only lines at the end are ever added, since the last one counts.
 * They name whose files these are: with the same file in every folder, Git would mix up two that move at the same time.
 */
export function keepingLineEndings(whose: string, now = ''): string {
  const lines = now.split(/\r?\n/u);
  const keeps = lines.findLastIndex((line) => /^\*\s(?:.*\s)?(?:-text|binary)(?:\s|$)/u.test(line));
  const changes = lines.findLastIndex((line) => /^[^#].*\s(?:text|eol|crlf)(?:[\s=]|$)/u.test(line));
  if (keeps > changes) return now;
  const start = now === '' || now.endsWith('\n') ? now : `${now}\n`;
  return `${start}# glopper: the files of ${whose} keep their line endings, and with them their fingerprints\n* -text\n`;
}
