import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  findChannelByTitle,
  fetchAllChannelContents,
  createChannel,
  uploadImageBlock,
  uploadImageBlocks,
  removeBlockFromChannel,
  buildAreNaChannelWebUrl,
} from "../../arena";
import { GRID } from "../../grid";
import { ActionBar, Hint, Page, PageHeader, TextButton, TextLink, Thumb, Tile, useImageDrop } from "../../ui";
import { PlusIcon } from "../../ui/icons.jsx";

/** Keep in sync with strangecolor-web/src/components/loadingImages.js */
const CHANNEL_TITLE = "Page / Loading";
const IMAGE_COUNT = 8;

const Wall = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 1.5rem 1rem;
  @media ${GRID.MEDIA_MOBILE} { grid-template-columns: repeat(2, minmax(0, 1fr)); }
`;

const AddSlot = styled.button`
  align-self: start;
  aspect-ratio: 4 / 3;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 0.4rem;
  border: 1px dashed ${(p) => (p.$isDragging ? "var(--ink)" : "var(--line-strong)")};
  border-radius: var(--radius);
  background: ${(p) => (p.$isDragging ? "var(--green)" : "transparent")};
  color: ${(p) => (p.$isDragging ? "#000" : "var(--muted)")};
  cursor: pointer;
  &:hover { background: var(--fill); color: var(--ink); }
  &:disabled { opacity: 0.5; cursor: default; }
`;

// ─── Helpers ────────────────────────────────────────────

function imageFilesFrom(list) {
  return Array.from(list ?? []).filter((file) => file.type.startsWith("image/"));
}

function titleFor(file) {
  return file.name.replace(/\.[^.]+$/, "").trim() || "Loading image";
}

function plural(n) {
  return `${n} image${n === 1 ? "" : "s"}`;
}

// ─── Component ──────────────────────────────────────────

export default function EditLoading() {
  const [channel, setChannel] = useState(null);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState({ kind: "", text: "" });
  const fileInputRef = useRef(null);
  /** Block being replaced while the file picker is open; null when adding. */
  const replacingRef = useRef(null);

  const fetchImages = useCallback(async () => {
    const found = await findChannelByTitle(CHANNEL_TITLE);
    const contents = found ? await fetchAllChannelContents(found.slug) : [];
    return {
      channel: found ?? null,
      images: contents
        .filter((block) => block.type === "Image" || block.image)
        .map((block) => ({
          id: block.id,
          title: block.title,
          connectionId: block.connection?.id,
          url: block.image?.small?.src_2x ?? block.image?.small?.src ?? block.image?.src ?? null,
        })),
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchImages()
      .then((result) => {
        if (cancelled) return;
        setChannel(result.channel);
        setImages(result.images);
      })
      .catch((err) => {
        if (cancelled) return;
        // Without the current list we can't tell whether the channel exists,
        // so adding is blocked rather than risking a duplicate channel.
        setLoadFailed(true);
        setStatus({ kind: "error", text: err?.message ?? "Failed to load." });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetchImages]);

  /** Run a change, then show what is really on Are.na, even if it failed partway. */
  async function run(action) {
    setStatus({ kind: "", text: "" });
    let result;
    try {
      result = { kind: "success", text: await action() };
    } catch (err) {
      result = { kind: "error", text: err?.message ?? "Something went wrong." };
    }
    try {
      const fresh = await fetchImages();
      setChannel((prev) => fresh.channel ?? prev);
      setImages(fresh.images);
    } catch {
      result = { kind: "error", text: `${result.text} Reload the page to see the current images.` };
    }
    setBusy("");
    setStatus(result);
  }

  function addFiles(files) {
    if (!files.length) {
      setStatus({ kind: "error", text: "Only image files can be added." });
      return;
    }
    run(async () => {
      setBusy(`Uploading ${plural(files.length)}…`);
      let target = channel;
      if (!target) {
        target = await createChannel(CHANNEL_TITLE, { visibility: "private" });
        setChannel(target);
      }
      await uploadImageBlocks(target.id, files.map((file) => ({ file, title: titleFor(file) })));
      return `${plural(files.length)} added.`;
    });
  }

  function replaceImage(image, file) {
    run(async () => {
      setBusy("Replacing image…");
      // Upload first, so a failed upload never leaves a gap.
      await uploadImageBlock(channel.id, file, titleFor(file));
      await removeBlockFromChannel(channel.id, image.id, image.connectionId);
      return "Image replaced.";
    });
  }

  function removeImage(image) {
    if (!window.confirm("Remove this image from the loading screen?")) return;
    run(async () => {
      setBusy("Removing image…");
      await removeBlockFromChannel(channel.id, image.id, image.connectionId);
      return "Image removed.";
    });
  }

  function openPicker(image = null) {
    replacingRef.current = image;
    fileInputRef.current.multiple = !image;
    fileInputRef.current.click();
  }

  function handlePicked(e) {
    const files = imageFilesFrom(e.target.files);
    e.target.value = "";
    if (replacingRef.current && files.length) replaceImage(replacingRef.current, files[0]);
    else addFiles(files);
  }

  const disabled = loading || Boolean(busy) || loadFailed;
  const { isDragging, dropProps } = useImageDrop(addFiles, { disabled });
  const arenaUrl = channel ? buildAreNaChannelWebUrl(channel) : null;

  return (
    <Page>
      <PageHeader
        title="Loading screen"
        count={!loading && !loadFailed && `${images.length} of ${IMAGE_COUNT}`}
        actions={
          arenaUrl && (
            <TextLink href={arenaUrl} target="_blank" rel="noopener noreferrer">View on Are.na ↗</TextLink>
          )
        }
      >
        {images.length > IMAGE_COUNT
          ? `The site shows ${IMAGE_COUNT} of these at random while it loads. Changes save right away.`
          : "Shown in a random order while the site loads. Changes save right away."}
      </PageHeader>

      {loading ? (
        <Hint>Loading images…</Hint>
      ) : (
        <Wall>
          {images.map((image) => (
            <Tile
              key={image.id}
              media={<Thumb src={image.url} alt="" empty="Processing…" />}
              controls={
                <>
                  <TextButton disabled={disabled} onClick={() => openPicker(image)}>Replace</TextButton>
                  <TextButton disabled={disabled} onClick={() => removeImage(image)}>Remove</TextButton>
                </>
              }
              caption={image.title}
            />
          ))}
          <AddSlot type="button" disabled={disabled} $isDragging={isDragging} onClick={() => openPicker()} {...dropProps}>
            <PlusIcon />
            Add images
          </AddSlot>
        </Wall>
      )}
      <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handlePicked} />

      <ActionBar status={status} message={busy} />
    </Page>
  );
}
