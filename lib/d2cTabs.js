// A collection becomes a storefront tab when its first published card is ready.
export function storefrontTabs(products, allLabel) {
  const byId = new Map();
  for (const product of products || []) {
    const id = product.collection;
    if (!id || id === "all" || product.hideFromStorefront || byId.has(id)) continue;
    byId.set(id, {
      id,
      label: product.collectionLabel || id,
      rank: product.collectionRank ?? 9999,
      image: product.collectionImage,
      description: product.collectionDescription,
    });
  }
  const tabs = Array.from(byId.values()).sort(
    (a, b) => a.rank - b.rank || a.label.localeCompare(b.label, "en")
  );
  return [{ id: "all", label: allLabel }, ...tabs];
}
