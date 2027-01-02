/** Pages, such as a finished web game. What one has for whoever shows it in small is in its head. */
import { loadsOf, smallOf, type TypeCode } from '#backend/files/type-code.ts';

/** A page with a whole game in it can be large. */
const START = 1 << 18;

export default {
  measure: ({ read }) => {
    const page = read(0, START).toString();
    return { ...smallOf(page), loads: loadsOf(page) };
  },
} satisfies TypeCode;
