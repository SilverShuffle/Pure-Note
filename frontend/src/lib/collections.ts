export interface Collection {
  _id: string;
  name: string;
}

/**
 * Sidebar/board filters are plain strings (see contentTypes.tsx). Collection filters are
 * prefixed so they can never clash with a content type.
 * General = items that belong to no collection. It is virtual: it has no id and can't be renamed or deleted.
 */
const PREFIX = "collection:";
export const GENERAL_FILTER = `${PREFIX}general`;

export const collectionFilter = (id: string) => `${PREFIX}${id}`;
export const isCollectionFilter = (filter: string) => filter.startsWith(PREFIX);

export const matchesCollection = (item: { collections?: string[] }, filter: string) => {
  const ids = item.collections ?? [];
  return filter === GENERAL_FILTER ? ids.length === 0 : ids.includes(filter.slice(PREFIX.length));
};
