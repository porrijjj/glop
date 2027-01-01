import { RecordCard, useShown } from '#page/for-pieces.ts';
import type { Part } from '#extensions/look-dev/page/part.tsx';
import { names, recordOf } from '#extensions/look-dev/page/sample/records.ts';

function Card({ of }: { of: string }) {
  const shown = useShown()(names);
  return <RecordCard shown={shown} row={recordOf(of)} />;
}

export default {
  name: 'Card',
  about: 'Shows a record with its picture.',
  examples: [
    { name: 'Task', size: 'card', shows: <Card of="hook" /> },
    { name: 'Epic', size: 'card', shows: <Card of="pier" /> },
    { name: 'User', size: 'card', shows: <Card of="theo" /> },
    { name: 'Asset', size: 'card', shows: <Card of="lantern" /> },
    { name: 'Without a picture', size: 'card', shows: <Card of="rope" /> },
    { name: 'With a problem', size: 'card', shows: <Card of="gull" /> },
    { name: 'Long title', size: 'card', shows: <Card of="bracket" /> },
  ],
  rules: [
    'Always uses the same order: title, text, picture, status, pills, small facts.',
    'Uses the same card in a grid, on a board, and beside a name.',
    'Omit fields with no value.',
    'Never show numbers on a card; use a table to compare them.',
  ],
} satisfies Part;
