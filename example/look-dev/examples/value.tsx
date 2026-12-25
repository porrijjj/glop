import { Value } from '#page/pieces/value.tsx';
import { Named, type Topic } from '#example/look-dev/topic.tsx';
import { GROUPS } from './pill.tsx';
import { signOf, signOfUser } from './record-name.tsx';

export default [
  {
    name: 'Values of a property',
    about: 'The same wherever they stand: on a card, in a table and in Properties.',
    shown: (
      <Named
        rows={[
          ['Text', <Value key="text" value={{ kind: 'text', text: 'Drawn by hand' }} />],
          ['Number', <Value key="number" value={{ kind: 'number', number: 12_400 }} />],
          ['Day', <Value key="day" value={{ kind: 'time', at: '2026-03-16' }} />],
          ['Moment', <Value key="moment" value={{ kind: 'time', at: '2026-03-16T17:20:00Z' }} />],
          ['Share', <Value key="share" value={{ kind: 'share', share: 0.4, name: 'Progress' }} />],
          ['Status', <Value key="status" value={{ kind: 'status', status: { name: 'Done', tone: 'green' } }} />],
          ['Link', <Value key="link" value={{ kind: 'link', name: 'Pull request 12', href: 'https://example.com' }} />],
          [
            'Choices',
            <Value
              key="choices"
              value={{
                kind: 'pills',
                pills: ['Metal', 'Handheld'].map((name) => ({ id: name, name, group: GROUPS.tags })),
              }}
            />,
          ],
          [
            'Records',
            <Value
              key="records"
              value={{
                kind: 'records',
                records: [
                  { id: 'theo', name: 'Theo', record: { id: 'Theo', href: '#records', sign: signOfUser('Theo') } },
                  {
                    id: 'lantern',
                    name: 'Harbor lantern',
                    record: { id: 'Harbor lantern', href: '#records', sign: signOf('asset') },
                  },
                ],
              }}
            />,
          ],
        ]}
      />
    ),
  },
] satisfies Topic[];
