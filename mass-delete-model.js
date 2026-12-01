export const DELETE_LISTS = [["backlog", "Backlog"], ["shelf", "Shelf"], ["upcoming", "Radar"], ["wanted", "Wishlist"], ["finished", "Finished"]];

export function deletionTargets(items, selected, alsoLinked) {
  const byKey = new Map(items.map(item => [item.key, item]));
  const keys = new Set(selected);
  const included = Array.isArray(alsoLinked) ? new Set(alsoLinked) : null;
  if (alsoLinked) for (const key of selected) for (const linked of byKey.get(key)?.links || []) {
    if (!included || included.has(linked)) keys.add(linked);
  }
  return [...keys].map(key => byKey.get(key)).filter(Boolean);
}
