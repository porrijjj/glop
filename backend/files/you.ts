/** The one user of this computer. They are the same in every project on it, and never have an account or a password. */
import { z } from 'zod';
import { AtHome } from './at-home.ts';
import { user } from './formats.ts';
import { id } from './pieces.ts';

const format = z.strictObject({ id, name: user.shape.name, color: user.shape.color.unwrap() });
export type You = Readonly<z.infer<typeof format>>;
const you = new AtHome('you.json', format);

/** `home` is the folder of somebody on this computer. None until they have said it. */
export const youOn = (home: string): You | undefined => you.read(home);

/** Remembers what `work` makes of whoever it was before. */
export const beOn = (home: string, work: (before: You | undefined) => You): You => you.change(home, work);
