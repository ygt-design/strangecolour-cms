import {
  deleteArena,
  fetchArena,
  getGroupSlug,
  postArena,
  putArena,
  putExternal,
  invalidateCache,
} from "./client.js";

// ─── Eager group channels cache ─────────────────────────
// Start fetching the group channel list at module load time
// (during JS parse) so it's ready before any component mounts.
let _groupChannelsPromise = null;

function warmGroupChannels(slug = getGroupSlug()) {
  if (!_groupChannelsPromise) {
    const request = fetchAllGroupContents(slug, { type: "Channel" }).then((channels) => {
      if (slug === getGroupSlug()) rememberPageChannels(channels);
      return channels;
    });
    _groupChannelsPromise = request;
    // Don't keep a failure (e.g. loaded before signing in): let the next call retry.
    request.catch(() => {
      if (_groupChannelsPromise === request) _groupChannelsPromise = null;
    });
  }
  return _groupChannelsPromise;
}

function bumpReadCache() {
  invalidateCache();
  _groupChannelsPromise = null;
}

// ─── Remembered page channels ───────────────────────────
// Screens start from a "Page / …" channel. Remembering which channel that is
// saves loading the whole group list first. Refreshed whenever that list loads.

const pageChannelsKey = () => `cms-page-channels:${getGroupSlug()}`;

function rememberedPageChannel(title) {
  try {
    const known = JSON.parse(localStorage.getItem(pageChannelsKey())) ?? {};
    return known[title.toLowerCase()];
  } catch {
    return undefined;
  }
}

function rememberPageChannels(channels) {
  const pages = channels
    .filter(({ title }) => /^page \//i.test(title ?? ""))
    .map(({ id, slug, title }) => [title.toLowerCase(), { id, slug, title }]);
  try {
    localStorage.setItem(pageChannelsKey(), JSON.stringify(Object.fromEntries(pages)));
  } catch {
    /* storage unavailable: screens look the channel up each time */
  }
}

// ─── Group ───────────────────────────────────────────────

export async function getGroup(slug = getGroupSlug()) {
  return fetchArena(`/groups/${encodeURIComponent(slug)}`);
}

export async function getGroupContents(
  slug = getGroupSlug(),
  { page = 1, per = 24, type, sort } = {},
) {
  return fetchArena(`/groups/${encodeURIComponent(slug)}/contents`, {
    params: { page, per, type, sort },
  });
}

/** First page, then any others together. */
async function fetchAllPages(getPage) {
  const first = await getPage(1);
  const rest = await Promise.all(
    Array.from({ length: (first.meta.total_pages ?? 1) - 1 }, (_, i) => getPage(i + 2)),
  );
  return [first, ...rest].flatMap(({ data }) => data);
}

export async function fetchAllGroupContents(
  slug = getGroupSlug(),
  { type, sort } = {},
) {
  return fetchAllPages((page) => getGroupContents(slug, { page, per: 100, type, sort }));
}

export async function getGroupChannels(slug = getGroupSlug()) {
  return warmGroupChannels(slug);
}

// ─── Channel (scoped to group) ───────────────────────────

export async function getChannel(idOrSlug) {
  return fetchArena(`/channels/${encodeURIComponent(idOrSlug)}`);
}

export async function getChannelContents(
  idOrSlug,
  { page = 1, per = 24, sort } = {},
) {
  return fetchArena(`/channels/${encodeURIComponent(idOrSlug)}/contents`, {
    params: { page, per, sort },
  });
}

export async function fetchAllChannelContents(idOrSlug, { sort } = {}) {
  return fetchAllPages((page) => getChannelContents(idOrSlug, { page, per: 100, sort }));
}

// ─── Block ───────────────────────────────────────────────

export async function getBlock(id) {
  return fetchArena(`/blocks/${encodeURIComponent(id)}`);
}

// ─── Finders (group-scoped) ──────────────────────────────
// All finders start from the group so we never accidentally
// reach outside the project's Are.na group.

export async function findChannelByTitle(title, groupSlug = getGroupSlug()) {
  const known = groupSlug === getGroupSlug() ? rememberedPageChannel(title) : undefined;
  if (known) return known;
  const channels = await getGroupChannels(groupSlug);
  return channels.find((ch) => ch.title?.toLowerCase() === title.toLowerCase());
}

export async function findChannelsByTitle(title, groupSlug = getGroupSlug()) {
  const channels = await getGroupChannels(groupSlug);
  return channels.filter(
    (ch) => ch.title?.toLowerCase() === title.toLowerCase(),
  );
}

export async function findBlockByTitle(
  title,
  channelTitle,
  groupSlug = getGroupSlug(),
) {
  const channel = await findChannelByTitle(channelTitle, groupSlug);
  if (!channel) return null;
  const items = await fetchAllChannelContents(channel.slug);
  return items.find(
    (item) =>
      item.base_type === "Block" &&
      item.title?.toLowerCase() === title.toLowerCase(),
  );
}

/** Find a block by title within a channel (by slug or id). Use when you already have the channel. */
export async function findBlockByTitleInChannel(channelSlugOrId, blockTitle) {
  const items = await fetchAllChannelContents(channelSlugOrId);
  return items.find(
    (item) =>
      item.type !== "Channel" &&
      item.title?.toLowerCase() === blockTitle.toLowerCase(),
  );
}

export async function findBlocksByType(
  type,
  channelTitle,
  groupSlug = getGroupSlug(),
) {
  const channel = await findChannelByTitle(channelTitle, groupSlug);
  if (!channel) return [];
  const items = await fetchAllChannelContents(channel.slug);
  return items.filter((item) => item.type === type);
}

export async function getChannelContentsByTitle(
  channelTitle,
  groupSlug = getGroupSlug(),
) {
  const channel = await findChannelByTitle(channelTitle, groupSlug);
  if (!channel) return [];
  return fetchAllChannelContents(channel.slug);
}

// ─── Mutations (CMS write flow — Are.na v3 endpoints) ────

function normalizeSlashTitle(title) {
  const trimmed = String(title ?? "")
    .trim()
    .replace(/^\/+\s*/, "");
  if (!trimmed) {
    // Are.na needs a non-empty, unique channel title; CMS allows omitting a display title.
    return `// ${new Date().toISOString()}`;
  }
  return `// ${trimmed}`;
}

/**
 * POST /v3/channels
 * Creates a channel under the group (by numeric group_id).
 */
export async function createChannel(
  title,
  { groupSlug = getGroupSlug(), visibility = "closed" } = {},
) {
  const group = await getGroup(groupSlug);
  if (!group?.id)
    throw new Error(`Group "${groupSlug}" not found or has no id`);

  return postArena("/channels", {
    body: { title, visibility, group_id: group.id },
  });
}

/**
 * DELETE /v3/channels/{id}
 * Permanently deletes a channel and all its contents.
 */
export async function deleteChannel(idOrSlug) {
  const result = await deleteArena(`/channels/${encodeURIComponent(idOrSlug)}`);
  bumpReadCache();
  return result;
}

/**
 * POST /v3/blocks
 * Creates a Text block with value + title and connects it to the given channel.
 */
export async function createTextBlock(channelId, { title, content }) {
  if (!channelId) throw new Error("Channel id is required");
  if (!title?.trim()) throw new Error("Block title is required");
  if (!content?.trim()) throw new Error("Block content is required");

  const block = await postArena("/blocks", {
    body: {
      value: content.trim(),
      title: title.trim(),
      channel_ids: [channelId],
    },
  });

  bumpReadCache();
  return block;
}

/**
 * PUT /v3/blocks/{id}
 * Updates block metadata (e.g. title) after creation.
 */
export async function updateBlock(blockId, fields) {
  if (!blockId) throw new Error("Block id is required");
  if (!fields || typeof fields !== "object") {
    throw new Error("Update fields are required");
  }
  const result = await putArena(`/blocks/${encodeURIComponent(blockId)}`, {
    body: fields,
  });
  bumpReadCache();
  return result;
}

/**
 * DELETE /v3/connections/{connectionId}
 * Removes a connection between a connectable and a channel.
 */
export async function deleteConnection(connectionId) {
  if (!connectionId) throw new Error("Connection id is required");
  const result = await deleteArena(
    `/connections/${encodeURIComponent(connectionId)}`,
  );
  bumpReadCache();
  return result;
}

/**
 * Removes a block from a channel.
 * Accepts an optional connectionId (preferred for v3) or falls back to the
 * v2-style DELETE /channels/{channelId}/blocks/{blockId} endpoint.
 */
export async function removeBlockFromChannel(channelId, blockId, connectionId) {
  if (connectionId) {
    return deleteConnection(connectionId);
  }
  if (!channelId) throw new Error("Channel id is required");
  if (!blockId) throw new Error("Block id is required");
  const result = await deleteArena(
    `/channels/${encodeURIComponent(channelId)}/blocks/${encodeURIComponent(blockId)}`,
  );
  bumpReadCache();
  return result;
}

/**
 * Replaces an image block: removes the old one and uploads a new file
 * with the same title into the same channel.
 * Pass connectionId (from block.connection.id) for reliable v3 deletion.
 */
export async function replaceImageBlock(channelId, oldBlockId, file, title, connectionId) {
  if (!channelId) throw new Error("Channel id is required");
  if (!oldBlockId) throw new Error("Original block id is required");
  await removeBlockFromChannel(channelId, oldBlockId, connectionId);
  return uploadImageBlock(channelId, file, title);
}

// Are.na / S3 stores files by filename, so names containing spaces or other
// non-URL-safe characters produce invalid URIs when we later hand the S3 URL
// back to Are.na to create the block (resulting in `bad URI(is not URI?)`).
// Normalise to a conservative, web-safe filename before presigning.
function sanitizeUploadFilename(name) {
  const fallback = "upload";
  if (typeof name !== "string" || !name.trim()) return fallback;

  const lastDot = name.lastIndexOf(".");
  const base = lastDot > 0 ? name.slice(0, lastDot) : name;
  const ext = lastDot > 0 ? name.slice(lastDot + 1) : "";

  const cleanBase =
    base
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || fallback;

  const cleanExt = ext.replace(/[^a-zA-Z0-9]+/g, "").toLowerCase();
  return cleanExt ? `${cleanBase}.${cleanExt}` : cleanBase;
}

// Encode each path segment of an S3 key so the assembled URL is a valid URI
// even if a legacy/unexpected key still contains spaces or other reserved chars.
function encodeS3Key(key) {
  return String(key)
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

const UPLOADS_AT_ONCE = 4;
/** Files per presign request. */
const PRESIGN_BATCH = 20;

/**
 * POST /v3/uploads/presign  →  S3 PUT
 * Uploads files a few at a time and returns their URLs in the same order.
 * Nothing appears on Are.na until a block is created from the URL.
 */
async function uploadFiles(files) {
  const entries = [];
  for (let i = 0; i < files.length; i += PRESIGN_BATCH) {
    const batch = files.slice(i, i + PRESIGN_BATCH);
    const presign = await postArena("/uploads/presign", {
      body: {
        files: batch.map((file) => ({
          filename: sanitizeUploadFilename(file.name),
          content_type: file.type,
        })),
      },
    });
    const signed = presign?.files ?? [];
    if (signed.length !== batch.length || signed.some((e) => !e?.upload_url || !e?.key)) {
      throw new Error("Presign response missing upload_url or key");
    }
    entries.push(...signed);
  }

  let next = 0;
  async function worker() {
    while (next < files.length) {
      const i = next++;
      await putExternal(entries[i].upload_url, files[i], entries[i].content_type);
    }
  }
  await Promise.all(Array.from({ length: Math.min(UPLOADS_AT_ONCE, files.length) }, worker));

  return entries.map(({ key }) => `https://s3.amazonaws.com/arena_images-temp/${encodeS3Key(key)}`);
}

/**
 * Add images to a channel. `images` is [{ file, title }]; blocks are created in
 * that order.
 */
export async function uploadImageBlocks(channelId, images) {
  if (!channelId) throw new Error("Channel id is required");
  const urls = await uploadFiles(images.map(({ file }) => file));
  return createImageBlocks(channelId, images, urls);
}

async function createImageBlocks(channelId, images, urls) {
  const blocks = [];
  try {
    for (const [i, { title }] of images.entries()) {
      blocks.push(await createImageBlockFromUrl(channelId, urls[i], title));
    }
  } finally {
    bumpReadCache();
  }
  return blocks;
}

export async function uploadImageBlock(channelId, file, title) {
  if (!file) throw new Error("Image file is required");
  const [block] = await uploadImageBlocks(channelId, [{ file, title }]);
  return block;
}

/**
 * POST /v3/blocks
 * Creates an image block from a remote URL (skips the presign/S3 flow).
 */
export async function createImageBlockFromUrl(channelId, url, title) {
  if (!channelId) throw new Error("Channel id is required");
  if (!url?.trim()) throw new Error("Image URL is required");
  if (!title?.trim()) throw new Error("Image block title is required");

  const block = await postArena("/blocks", {
    body: {
      value: url.trim(),
      title: title.trim(),
      channel_ids: [channelId],
    },
  });
  bumpReadCache();
  return block;
}

/**
 * POST /v3/connections
 * Connects a channel (connectable) into one or more parent channels.
 */
export async function connectChannelToChannels(
  childChannelId,
  parentChannelIds,
) {
  if (!childChannelId) throw new Error("Child channel id is required");
  if (!parentChannelIds?.length)
    throw new Error("At least one parent channel id is required");

  const result = await postArena("/connections", {
    body: {
      connectable_id: childChannelId,
      connectable_type: "Channel",
      channel_ids: parentChannelIds,
    },
  });
  bumpReadCache();
  return result;
}

/** The site finds pictures by these titles: Thumbnail, Image 1, Image 2… */
function numberedImages(thumbnail, extras) {
  return [
    ...(thumbnail ? [{ file: thumbnail, title: "Thumbnail" }] : []),
    ...extras.filter(Boolean).map((file, i) => ({ file, title: `Image ${i + 1}` })),
  ];
}

/**
 * Uploads come before anything is created, so a failed one leaves nothing
 * half-made. The error says so through `nothingSaved`.
 */
async function uploadBeforeCreating(images) {
  try {
    return await uploadFiles(images.map(({ file }) => file));
  } catch (err) {
    err.nothingSaved = true;
    throw err;
  }
}

/**
 * Full orchestration: create a // channel, add Subtitle + Thumbnail +
 * optional images, and connect the channel into Page / Current.
 */
export async function createSlashChannelForCurrent({
  title,
  subtitle,
  thumbnailFile,
  imageFiles = [],
  groupSlug = getGroupSlug(),
  pageCurrentTitle = "Page / Current",
} = {}) {
  const normalizedTitle = normalizeSlashTitle(title);
  const images = numberedImages(thumbnailFile, imageFiles);
  const urls = await uploadBeforeCreating(images);

  const channel = await createChannel(normalizedTitle, { groupSlug });
  const channelId = channel?.id;
  if (!channelId) throw new Error("Created channel is missing an id");

  const sub = String(subtitle ?? "").trim();
  if (sub) {
    await createTextBlock(channelId, {
      title: "Subtitle",
      content: sub,
    });
  }

  await createImageBlocks(channelId, images, urls);

  const pageCurrentChannel = await findChannelByTitle(
    pageCurrentTitle,
    groupSlug,
  );
  if (!pageCurrentChannel) {
    throw new Error(
      `Could not find channel "${pageCurrentTitle}" in group "${groupSlug}"`,
    );
  }

  await connectChannelToChannels(channelId, [pageCurrentChannel.id]);

  bumpReadCache();

  return { channel, pageCurrentChannel, normalizedTitle };
}

function normalizeProjectTitle(name) {
  let trimmed = String(name ?? "").trim();
  if (!trimmed) return `→ ${new Date().toISOString()}`;
  trimmed = trimmed.replace(/^→\s*/, "").trim();
  if (!trimmed) return `→ ${new Date().toISOString()}`;
  return `→ ${trimmed}`;
}

/**
 * Full orchestration for a unified project entry:
 * create a → channel, add Image + Client / Size / Scope / Architect / Year
 * blocks, then connect into both Page / Past and Page / Project List.
 */
export async function createProjectChannel({
  name,
  thumbnailFile,
  imageFiles = [],
  imageFile,
  client,
  size,
  scope,
  architect,
  year,
  sector,
  groupSlug = getGroupSlug(),
  pagePastTitle = "Page / Past",
  pageProjectListTitle = "Page / Project List",
} = {}) {
  const primaryThumbnail = thumbnailFile ?? imageFile;

  const extraImages = Array.isArray(imageFiles)
    ? imageFiles.filter(Boolean)
    : [];

  const clientT = String(client ?? "").trim();
  const sizeT = String(size ?? "").trim();
  const scopeT = String(scope ?? "").trim();
  const archT = String(architect ?? "").trim();
  const yearT = String(year ?? "").trim();

  const normalizedTitle = normalizeProjectTitle(name);
  const images = numberedImages(primaryThumbnail, extraImages);
  const urls = await uploadBeforeCreating(images);

  const channel = await createChannel(normalizedTitle, { groupSlug });
  const channelId = channel?.id;
  if (!channelId) throw new Error("Created channel is missing an id");

  await createImageBlocks(channelId, images, urls);

  if (clientT) {
    await createTextBlock(channelId, { title: "Client", content: clientT });
  }
  if (sizeT) {
    await createTextBlock(channelId, { title: "Size", content: sizeT });
  }
  if (scopeT) {
    await createTextBlock(channelId, { title: "Scope", content: scopeT });
  }
  if (archT) {
    await createTextBlock(channelId, { title: "Architect", content: archT });
  }
  if (yearT) {
    await createTextBlock(channelId, { title: "Year", content: yearT });
  }

  if (sector) {
    await createTextBlock(channelId, { title: "Sector", content: sector });
  }

  const pagePastChannel = await findChannelByTitle(pagePastTitle, groupSlug);
  if (!pagePastChannel) {
    throw new Error(
      `Could not find channel "${pagePastTitle}" in group "${groupSlug}"`,
    );
  }

  const pageProjectListChannel = await findChannelByTitle(
    pageProjectListTitle,
    groupSlug,
  );
  if (!pageProjectListChannel) {
    throw new Error(
      `Could not find channel "${pageProjectListTitle}" in group "${groupSlug}"`,
    );
  }

  await connectChannelToChannels(channelId, [
    pagePastChannel.id,
    pageProjectListChannel.id,
  ]);

  bumpReadCache();

  return { channel, pagePastChannel, pageProjectListChannel, normalizedTitle };
}

/**
 * Public Are.na URL for a channel under a group profile
 * (e.g. https://www.are.na/strange-colour-web/my-channel-slug).
 */
export function buildAreNaChannelWebUrl(channel, groupSlug = getGroupSlug()) {
  const chSlug = channel?.slug;
  if (!chSlug || !groupSlug) return null;
  return `https://www.are.na/${encodeURIComponent(groupSlug)}/${encodeURIComponent(chSlug)}`;
}

// ─── Prefetch ────────────────────────────────────────────
// Kick off the group channels fetch at module load so the
// sidebar and dashboard data is ready before any component mounts.

export function prefetchAll() {
  warmGroupChannels().catch(() => {
    /* components retry and report on mount */
  });
}

// Start immediately at module load time
prefetchAll();
