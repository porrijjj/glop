/** Users by their ID, wherever something names one. */
import type { ComponentProps } from 'react';
import { recordId } from '#calls/shapes/ids.ts';
import type { RecordName } from '#page/pieces/record-name.tsx';
import { signOf, useLinks, useSetupById } from '#page/views/named.ts';

/** Their name and where it leads. Nothing for an ID that is on no team. */
export function useUsers() {
  const byId = useSetupById();
  const linkTo = useLinks();
  const { users, types } = byId.setup;
  return (id: string): Required<ComponentProps<typeof RecordName>> | undefined => {
    const user = users.find((one) => String(one.id) === id);
    const type = types.find(({ picture }) => picture === 'face')?.id;
    if (!user) return undefined;
    const sign = signOf(byId, { face: user.face, ...(type && { type }) });
    return { name: user.name, record: { id, href: linkTo(recordId.parse(id)), sign } };
  };
}
