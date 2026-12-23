import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  listEntries,
  getEntryDetails,
  reorderEntries,
  deleteConnection,
  buildAreNaChannelWebUrl,
} from "../../arena";
import { GRID } from "../../grid";
import {
  ActionBar,
  Button,
  Checkbox,
  Hint,
  Page,
  PageHeader,
  TextButton,
  TextLink,
  Thumb,
  Tile,
} from "../../ui";

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 1rem;

  > span { color: var(--muted); font-size: 0.9rem; }
`;

const Wall = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
  gap: 1.5rem 1rem;

  @media ${GRID.MEDIA_MOBILE} { grid-template-columns: repeat(2, 1fr); }
`;

const Subtitle = styled(Hint)`
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Move = styled.button.attrs({ type: "button" })`
  border: none;
  border-radius: 4px;
  background: none;
  color: var(--muted);
  padding: 0 0.3rem;
  cursor: pointer;
  &:hover { background: var(--fill-active); color: var(--ink); }
  &:disabled { opacity: 0.3; cursor: default; background: none; }
`;

function parseDisplayName(title) {
  const name = String(title ?? "").trim().replace(/^\/\/\s*/, "");
  // Entries submitted without a title are named with the time they were added.
  return /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(name) ? "Untitled" : name;
}

const plural = (n) => `${n} ${n === 1 ? "entry" : "entries"}`;
const orderOf = (items) => items.map(({ id }) => id).join();
const byDate = (item) => new Date(item.updatedAt ?? 0);

async function loadItems() {
  const { channel, entries } = await listEntries("Page / Current", "//");
  return {
    channel,
    entries,
    items: entries.map((entry) => ({
      id: entry.id,
      slug: entry.slug,
      title: entry.title,
      connectionId: entry.connection?.id ?? null,
      updatedAt: entry.updated_at ?? entry.created_at,
    })),
  };
}

export default function ReorderCurrent() {
  const [items, setItems] = useState([]);
  const [savedOrder, setSavedOrder] = useState("");
  const [channel, setChannel] = useState(null);
  /** Pictures and subtitles by entry id, filled in as they load. */
  const [details, setDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState("");
  const [selected, setSelected] = useState(new Set());
  const dragIdx = useRef(null);
  const [draggingId, setDraggingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    loadItems()
      .then((result) => {
        if (cancelled) return;
        setChannel(result.channel);
        setItems(result.items);
        setSavedOrder(orderOf(result.items));
        result.entries.forEach((entry) => {
          getEntryDetails(entry)
            .catch(() => ({ thumbnail: null, subtitle: "" }))
            .then((found) => {
              if (!cancelled) setDetails((prev) => ({ ...prev, [entry.id]: found }));
            });
        });
      })
      .catch((err) => {
        if (!cancelled) setStatus({ kind: "error", text: err?.message ?? "Couldn’t load the entries." });
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const hasChanges = orderOf(items) !== savedOrder;

  function rearrange(next) {
    setItems(next);
    setStatus({ kind: "", text: "" });
  }

  function move(from, to) {
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    rearrange(next);
  }

  function handleDragOver(e, idx) {
    if (dragIdx.current === null) return;
    e.preventDefault();
    if (dragIdx.current === idx) return;
    move(dragIdx.current, idx);
    dragIdx.current = idx;
  }

  function discard() {
    const position = new Map(savedOrder.split(",").map((id, i) => [Number(id), i]));
    rearrange([...items].sort((a, b) => position.get(a.id) - position.get(b.id)));
  }

  function toggleSelect(id) {
    setStatus({ kind: "", text: "" });
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function remove(targets) {
    const label = targets.length === 1 ? `“${parseDisplayName(targets[0].title)}”` : plural(targets.length);
    if (!window.confirm(`Take ${label} off the Current page? It stays on Are.na.`)) return;

    setBusy("Removing…");
    setStatus({ kind: "", text: "" });
    const removed = new Set();
    try {
      for (const item of targets) {
        if (item.connectionId) await deleteConnection(item.connectionId);
        removed.add(item.id);
      }
      setStatus({ kind: "success", text: `${label} removed from Current.` });
    } catch (err) {
      setStatus({ kind: "error", text: err?.message ?? "Couldn’t remove everything." });
    }
    setItems((prev) => prev.filter(({ id }) => !removed.has(id)));
    setSavedOrder((prev) => prev.split(",").filter((id) => !removed.has(Number(id))).join());
    setSelected((prev) => new Set([...prev].filter((id) => !removed.has(id))));
    setBusy("");
  }

  async function handleSave() {
    setBusy("Saving…");
    setStatus({ kind: "", text: "" });
    try {
      await reorderEntries(channel, items.map(({ id }) => id));
      const fresh = await loadItems();
      setItems(fresh.items);
      setSavedOrder(orderOf(fresh.items));
      setStatus({ kind: "success", text: "New order saved." });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err?.message ?? "Couldn’t save the order. Nothing was removed; try again.",
      });
    } finally {
      setBusy("");
    }
  }

  const disabled = Boolean(busy);
  const chosen = items.filter(({ id }) => selected.has(id));

  return (
    <Page>
      <PageHeader title="Reorder entries" count={!loading && items.length}>
        Drag to change the order on the Current page.
      </PageHeader>

      {loading ? (
        <Hint>Loading entries…</Hint>
      ) : (
        <>
          <Toolbar>
            <span>Arrange by</span>
            <TextButton disabled={disabled} onClick={() => rearrange([...items].sort((a, b) => byDate(b) - byDate(a)))}>
              Last updated
            </TextButton>
            <TextButton disabled={disabled} onClick={() => rearrange([...items].sort((a, b) => parseDisplayName(a.title).localeCompare(parseDisplayName(b.title))))}>
              Title
            </TextButton>
            <TextButton disabled={disabled} onClick={() => rearrange([...items].reverse())}>
              Reverse
            </TextButton>
          </Toolbar>

          <Wall>
            {items.map((item, idx) => {
              const name = parseDisplayName(item.title);
              return (
                <Tile
                  key={item.id}
                  draggable={!disabled}
                  dragging={draggingId === item.id}
                  selected={selected.has(item.id)}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", String(item.id));
                    dragIdx.current = idx;
                    setDraggingId(item.id);
                  }}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={(e) => e.preventDefault()}
                  onDragEnd={() => { dragIdx.current = null; setDraggingId(null); }}
                  media={<Thumb src={details[item.id]?.thumbnail} alt="" empty={details[item.id] ? "No image" : ""} />}
                  select={
                    <Checkbox aria-label={`Select ${name}`} disabled={disabled} checked={selected.has(item.id)} onChange={() => toggleSelect(item.id)} />
                  }
                  controls={
                    <>
                      <TextLink href={buildAreNaChannelWebUrl(item)} target="_blank" rel="noopener noreferrer">Edit ↗</TextLink>
                      <TextButton disabled={disabled} onClick={() => remove([item])}>Remove</TextButton>
                    </>
                  }
                  caption={name}
                  captionControls={
                    <>
                      <Move disabled={disabled || idx === 0} aria-label={`Move ${name} earlier`} onClick={() => move(idx, idx - 1)}>←</Move>
                      <Move disabled={disabled || idx === items.length - 1} aria-label={`Move ${name} later`} onClick={() => move(idx, idx + 1)}>→</Move>
                    </>
                  }
                >
                  {details[item.id]?.subtitle && (
                    <Subtitle title={details[item.id].subtitle}>{details[item.id].subtitle}</Subtitle>
                  )}
                </Tile>
              );
            })}
          </Wall>
          {items.length === 0 && !status.text && <Hint>No entries on Current yet.</Hint>}
        </>
      )}

      <ActionBar
        status={status}
        message={busy || (chosen.length ? `${chosen.length} selected` : hasChanges && "Unsaved order")}
      >
        {!busy && chosen.length > 0 && (
          <>
            <Button $secondary onClick={() => setSelected(new Set())}>Clear</Button>
            <Button onClick={() => remove(chosen)}>Remove</Button>
          </>
        )}
        {!busy && !chosen.length && hasChanges && (
          <>
            <Button $secondary onClick={discard}>Discard</Button>
            <Button onClick={handleSave}>Save order</Button>
          </>
        )}
      </ActionBar>
    </Page>
  );
}
