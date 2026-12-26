import type { Property } from '#backend/cache/properties.ts';
import { lower } from '#calls/shapes/lower.ts';

/** What having none of a property is called, wherever it is said or asked for. */
export const noneOf = ({ name, none }: Property): string => none ?? `No ${lower(name)}`;
