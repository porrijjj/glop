/** What stands for a user wherever one is named. */
import { definitions } from '#backend/rules/definitions.ts';
import { faceOf, type User } from '#backend/rules/team.ts';

const userTypes = definitions.types.flatMap(({ types = [] }) => types);

/** The picture of a user, also of one who is on no team yet. */
export function pictureOf(user: Pick<User, 'id' | 'name' | 'type' | 'color'>) {
  const { shape, name: userType } = userTypes.find(({ id }) => id === user.type) ?? {};
  return { ...faceOf(user), shape, userType };
}
