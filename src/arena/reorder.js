import { invalidateCache, postArena } from "./client.js";
import { fetchAllChannelContents } from "./api.js";

/**
 * Longest run of ids already in the right relative order. Everything else moves,
 * so dragging one entry costs one request.
 */
export function idsToKeep(current, desired) {
  const rank = new Map(desired.map((id, i) => [id, i]));
  const ranks = current.map((id) => rank.get(id));
  const best = ranks.map(() => 1);
  const previous = ranks.map(() => -1);
  let end = -1;
  ranks.forEach((r, i) => {
    for (let j = 0; j < i; j++) {
      if (ranks[j] < r && best[j] + 1 > best[i]) {
        best[i] = best[j] + 1;
        previous[i] = j;
      }
    }
    if (end === -1 || best[i] > best[end]) end = i;
  });
  const keep = new Set();
  for (let i = end; i !== -1; i = previous[i]) keep.add(current[i]);
  return keep;
}

/**
 * The moves that turn `all` (every item in the channel, first shown first) into
 * the desired order. Are.na counts positions from the last item shown, so the
 * first one has the highest number.
 */
export function planMoves(all, desired) {
  const wanted = new Set(desired);
  const keep = idsToKeep(all.filter((id) => wanted.has(id)), desired);
  const list = [...all];
  const top = list.findIndex((id) => wanted.has(id));
  const moves = [];
  desired.forEach((id, i) => {
    if (keep.has(id)) return;
    list.splice(list.indexOf(id), 1);
    const index = i === 0 ? top : list.indexOf(desired[i - 1]) + 1;
    list.splice(index, 0, id);
    moves.push({ id, position: list.length - index });
  });
  return moves;
}

const move = (connectionId, body) =>
  postArena(`/connections/${encodeURIComponent(connectionId)}/move`, { body });

async function readChannel(channel) {
  invalidateCache();
  return fetchAllChannelContents(channel.slug ?? channel.id);
}

/**
 * Put a channel's entries in the given order. Entries are only ever moved, never
 * disconnected, so a failure partway leaves the page complete.
 *
 * Works from a fresh read, so entries added or removed elsewhere since the page
 * loaded are respected, and checks the result before reporting success.
 */
export async function reorderEntries(channel, entryIds) {
  let items = await readChannel(channel);
  const present = new Set(items.map(({ id }) => id));
  const desired = entryIds.filter((id) => present.has(id));

  const connectionOf = new Map(items.map(({ id, connection }) => [id, connection.id]));
  const isDone = () => {
    const wanted = new Set(desired);
    return items.filter(({ id }) => wanted.has(id)).every(({ id }, i) => id === desired[i]);
  };

  for (const { id, position } of planMoves(items.map(({ id }) => id), desired)) {
    await move(connectionOf.get(id), { movement: "insert_at", position });
  }
  items = await readChannel(channel);
  if (isDone()) return;

  // Positions didn't land as planned (e.g. someone edited the channel at the same
  // time). Sending entries to the top, last one first, needs no positions.
  for (const id of [...desired].reverse()) {
    await move(connectionOf.get(id), { movement: "move_to_top" });
  }
  items = await readChannel(channel);
  if (!isDone()) {
    throw new Error("Are.na didn’t keep the new order. Nothing was removed; reload and try again.");
  }
}
