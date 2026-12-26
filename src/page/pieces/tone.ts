/** Where something stands, as the calls say it for a status and for how far a step is. */
export interface Tone {
  /** Amber is never a status, only something still open, such as what a reviewer could not tell. */
  tone?: 'plain' | 'blue' | 'green' | 'red' | 'amber';
  /** Only for the status of a record. */
  hollow?: boolean;
  /** Only for how far a step is. */
  weak?: boolean;
}

const fills = {
  plain: 'text-plain-fill',
  blue: 'text-blue-fill',
  green: 'text-green-fill',
  red: 'text-red-fill',
  amber: 'text-amber-fill',
};
const weaker = { ...fills, plain: 'text-plain-weak', blue: 'text-blue-weak' };

/** Its color as that of words, for whatever is then filled with it. */
export const fillOf = ({ tone = 'plain', weak = false }: Tone) => (weak ? weaker : fills)[tone];
