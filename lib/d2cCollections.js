import D2CCollection from "@/models/D2CCollection";

// Virtual defaults keep existing products working without a migration.
// A default gets its first database record only when an admin edits it.
export const originalGroups = [
  ["anime", "The Anime Edit"], ["classic", "The Classic Edit"], ["other", "Other"]
].map(([id, label], i) => ({ id, label, description: "", image: "", visible: true, rank: i * 10, revision: 0 }));

export async function readGroups() {
  const groups = new Map(originalGroups.map(g => [g.id, g]));
  for (const row of await D2CCollection.find({}).lean()) {
    const { _id: id, label, description, image, visible, rank, revision } = row;
    groups.set(id, { id, label, description, image, visible, rank, revision });
  }
  return Array.from(groups.values()).sort((a,b) => a.rank-b.rank || a.label.localeCompare(b.label, "en"));
}

export async function resolveGroup(id) {
  if (typeof id !== "string") return null;
  return (await readGroups()).find(g => g.id === id) || null;
}

export async function publishedProducts(rows) {
  const byId = new Map((await readGroups()).filter(g=>g.visible).map(g=>[g.id,g]));
  return rows.flatMap(p => {
    const g = byId.get(p.collection ?? "anime");
    if (!g) return [];
    return [{
      ...p,
      collection: g.id,
      collectionLabel: g.label,
      collectionRank: g.rank,
      collectionDescription: g.description,
      collectionImage: g.image,
    }];
  });
}

export function validGroup(data) {
  const clean = value => typeof value === "string" ? value.trim() : null;
  const id = clean(data?.id);
  const label = clean(data?.label);
  const description = clean(data?.description ?? "");
  const image = clean(data?.image ?? "");
  if (!id || id.length>60 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) ||
      ["all","constructor","prototype","__proto__"].includes(id)) return null;
  if (!label || label.length>80 || description===null || description.length>500) return null;
  if (image===null || image.length>300 || (image && !/^\/(?:[\w-]+\/)*[\w.-]+\.(?:png|webp|jpe?g|avif)$/i.test(image))) return null;
  if (typeof data.visible!=="boolean" || !Number.isInteger(data.rank) || data.rank<0 || data.rank>9999) return null;
  return { label, description, image, visible:data.visible, rank:data.rank };
}
