import {
  createTextBlock,
  fetchAllChannelContents,
  findChannelByTitle,
  removeBlockFromChannel,
  updateBlock,
} from "./api.js";

/**
 * The // and → channels shown on a page, listed separately from their pictures:
 * the list is one request, the pictures are one each, so screens can show the
 * list straight away and fill pictures in as they arrive.
 */

const DETAILS_TTL_MS = 5 * 60 * 1000;

/** Kept across saves, which clear the general cache but don't change entries. */
const details = new Map();

function imageUrl(block) {
  const img = block?.image;
  return img?.small?.src ?? img?.src ?? null;
}

/** { channel, entries } in the order the site shows them. */
export async function listEntries(pageTitle, prefix) {
  const channel = await findChannelByTitle(pageTitle);
  if (!channel) throw new Error(`Couldn’t find the “${pageTitle}” channel on Are.na.`);
  const contents = await fetchAllChannelContents(channel.slug);
  return {
    channel,
    entries: contents.filter((item) => item.type === "Channel" && item.title?.startsWith(prefix)),
  };
}

/** The entry's thumbnail (or first picture), subtitle, and sector with its block. */
export function getEntryDetails(entry) {
  const known = details.get(entry.id);
  if (known && known.version === entry.updated_at && Date.now() - known.at < DETAILS_TTL_MS) {
    return known.promise;
  }
  const promise = fetchAllChannelContents(entry.slug ?? String(entry.id)).then((blocks) => {
    const named = (title) => blocks.find((b) => b.title?.toLowerCase() === title);
    return {
      thumbnail: imageUrl(named("thumbnail")) ?? imageUrl(blocks.find((b) => b.image)),
      subtitle: named("subtitle")?.content?.plain?.trim() ?? "",
      sector: named("sector")?.content?.plain?.trim() ?? "",
      sectorBlock: named("sector") ?? null,
    };
  });
  details.set(entry.id, { version: entry.updated_at, at: Date.now(), promise });
  promise.catch(() => details.delete(entry.id));
  return promise;
}

/** Create, change or clear a project's "Sector" text block. */
export async function saveSector(entry, sector) {
  const { sectorBlock } = await getEntryDetails(entry);
  if (sector && sectorBlock) await updateBlock(sectorBlock.id, { content: sector });
  else if (sector) await createTextBlock(entry.id, { title: "Sector", content: sector });
  else if (sectorBlock) {
    await removeBlockFromChannel(entry.id, sectorBlock.id, sectorBlock.connection?.id);
  }
  details.delete(entry.id);
}
