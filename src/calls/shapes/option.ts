const last = (id: string) => id.slice(id.lastIndexOf('/') + 1);

/**
 * What people type for a property after the two dashes, such as `wood` for `cakes/wood`. They only have to say which
 * extension brings it while another property is called the same.
 */
export const optionFor = (id: string, all: readonly { readonly id: string }[]): string =>
  all.filter((one) => last(one.id) === last(id)).length > 1 ? id : last(id);
