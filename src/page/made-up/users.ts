/** Who the people of the made-up project are, and how anyone else becomes one of them. */
import { userColor, type User } from '#calls/shapes/records.ts';
import type { Answers, Question } from './server.ts';
import type { Setup } from './world.ts';

const faceOf = (name: string, color: string): User['face'] => {
  return { letters: name.slice(0, 2).toUpperCase(), color, shape: 'circle', userType: 'Person' };
};

const peopleOf = ({ name, users }: Setup) =>
  users.filter(({ userType }) => userType === 'person').map((user) => Object.assign({}, user, { projects: [name] }));

/** The project once somebody has said who they are. Here they are on its team at once. */
function withYou(setup: Setup, { as, name = '', color = 'violet' }: Question<'you'>) {
  const known = setup.users.find(({ id }) => id === as);
  if (known) return { ...setup, you: known };
  const before = setup.you;
  if (before) {
    const now = { ...before, name, face: faceOf(name, color) };
    return { ...setup, you: now, users: setup.users.map((one) => (one.id === now.id ? now : one)) };
  }
  const you = { id: 'you', name, userType: 'person' as const, face: faceOf(name, color) };
  return { ...setup, you, users: [...setup.users, you] };
}

/** What is asked before any project, of the project as it is `now`. */
export const setUpBy = (now: () => Setup, put: (setup: Setup) => void) =>
  ({
    people: () => ({ people: peopleOf(now()) }),
    faces: ({ name }) => ({ faces: userColor.options.map((color) => faceOf(name, color)) }),
    you: (question) => {
      const setup = withYou(now(), question);
      put(setup);
      return { you: setup.you, skills: [] };
    },
  }) satisfies Partial<Answers>;
