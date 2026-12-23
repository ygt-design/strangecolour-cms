import { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  findChannelByTitle,
  fetchAllChannelContents,
  listEntries,
  getEntryDetails,
  deleteConnection,
  deleteChannel,
  connectChannelToChannels,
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
} from "../../ui";

const Table = styled.div`
  --columns: 1.25rem 3.75rem minmax(0, 1fr) 4rem 6rem 8.5rem;
  /* The select checkbox hangs in the margin, so pictures align with the title. */
  margin: 0 -0.75rem 0 -3.25rem;
  @media ${GRID.MEDIA_TABLET} { margin-left: -0.75rem; }

  @media ${GRID.MEDIA_MOBILE} { --columns: 1.25rem 4rem minmax(0, 1fr) minmax(0, 1fr); }
`;

const Row = styled.div`
  display: grid;
  grid-template-columns: var(--columns);
  align-items: center;
  gap: 0.35rem 1.25rem;
  padding: 0.45rem 0.75rem;
  border-radius: var(--radius);

  &:hover, &:focus-within { background: var(--fill); }

  /* Selecting, editing and deleting stay hidden until you point at a row. */
  @media (hover: hover) {
    &:not(:hover):not(:focus-within) .reveal { opacity: ${(p) => (p.$selected ? 1 : 0)}; }
  }
`;

const HeadRow = styled(Row)`
  font-size: 0.9rem;
  color: var(--muted);
  &:hover { background: none; }

  @media ${GRID.MEDIA_MOBILE} { display: none; }
`;

const Name = styled.div`
  font-weight: 500;
  line-height: 1.3;

  @media ${GRID.MEDIA_MOBILE} { grid-column: 3 / -1; }
`;

const Shown = styled.label`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  cursor: pointer;

  span { display: none; }

  @media ${GRID.MEDIA_MOBILE} {
    span { display: inline; font-size: 0.9rem; }
    &:nth-child(4) { grid-column: 3; }
  }
`;

const RowActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;

  @media ${GRID.MEDIA_MOBILE} { grid-column: 3 / -1; justify-content: flex-start; }
`;

// ─── Helpers ────────────────────────────────────────────

function parseDisplayName(title) {
  const t = String(title ?? "").trim();
  if (t.startsWith("\u2192")) return t.slice(1).trim();
  return t;
}

// ─── Component ──────────────────────────────────────────

export default function ManageProjects() {
  const [items, setItems] = useState([]);
  /** Picture URLs by project id, filled in as they load; null when there is none. */
  const [thumbnails, setThumbnails] = useState({});
  const [pastChannelId, setPastChannelId] = useState(null);
  const [projectListChannelId, setProjectListChannelId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ kind: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const originalRef = useRef({});

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const [past, projectList] = await Promise.all([
        listEntries("Page / Past", "→"),
        listEntries("Page / Project List", "→"),
      ]);
      if (cancelled) return;

      const connections = (entries) => new Map(entries.map((e) => [e.id, e.connection?.id]));
      const inPast = connections(past.entries);
      const inList = connections(projectList.entries);
      const projects = [...new Map([...past.entries, ...projectList.entries].map((e) => [e.id, e])).values()];

      const loaded = projects
        .map(({ id, slug, title }) => ({
          id,
          slug,
          title,
          inPast: inPast.has(id),
          inProjectList: inList.has(id),
          pastConnectionId: inPast.get(id) ?? null,
          plConnectionId: inList.get(id) ?? null,
        }))
        .sort((a, b) => parseDisplayName(a.title).localeCompare(parseDisplayName(b.title)));

      setPastChannelId(past.channel.id);
      setProjectListChannelId(projectList.channel.id);
      setItems(loaded);
      originalRef.current = Object.fromEntries(
        loaded.map((item) => [item.id, { inPast: item.inPast, inProjectList: item.inProjectList }]),
      );
      setLoading(false);

      projects.forEach((project) => {
        getEntryDetails(project)
          .catch(() => ({ thumbnail: null }))
          .then(({ thumbnail }) => {
            if (!cancelled) setThumbnails((prev) => ({ ...prev, [project.id]: thumbnail }));
          });
      });
    }

    load().catch((err) => {
      if (!cancelled) {
        setStatus({ kind: "error", text: err?.message ?? "Failed to load." });
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, []);

  // ── Visibility toggles ──

  function togglePast(id) {
    setStatus({ kind: "", text: "" });
    setItems((prev) => prev.map((item) =>
      item.id === id ? { ...item, inPast: !item.inPast } : item,
    ));
  }

  function toggleProjectList(id) {
    setStatus({ kind: "", text: "" });
    setItems((prev) => prev.map((item) =>
      item.id === id ? { ...item, inProjectList: !item.inProjectList } : item,
    ));
  }

  const hasChanges = items.some((item) => {
    const orig = originalRef.current[item.id];
    return orig && (orig.inPast !== item.inPast || orig.inProjectList !== item.inProjectList);
  });

  // ── Selection ──

  function toggleSelect(id) {
    setStatus({ kind: "", text: "" });
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // ── Save visibility ──

  async function handleSave() {
    setStatus({ kind: "", text: "" });
    setIsSubmitting(true);

    let changeCount = 0;

    try {
      for (const item of items) {
        const orig = originalRef.current[item.id];
        if (!orig) continue;

        if (orig.inPast && !item.inPast && item.pastConnectionId) {
          await deleteConnection(item.pastConnectionId);
          changeCount++;
        } else if (!orig.inPast && item.inPast) {
          await connectChannelToChannels(item.id, [pastChannelId]);
          changeCount++;
        }

        if (orig.inProjectList && !item.inProjectList && item.plConnectionId) {
          await deleteConnection(item.plConnectionId);
          changeCount++;
        } else if (!orig.inProjectList && item.inProjectList) {
          await connectChannelToChannels(item.id, [projectListChannelId]);
          changeCount++;
        }
      }

      // Refetch fresh connection IDs
      const [pastContents, plContents] = await Promise.all([
        fetchAllChannelContents((await findChannelByTitle("Page / Past")).slug),
        fetchAllChannelContents((await findChannelByTitle("Page / Project List")).slug),
      ]);

      const pastMap = {};
      for (const item of pastContents) {
        if (item.type === "Channel") pastMap[item.id] = item.connection?.id;
      }
      const plMap = {};
      for (const item of plContents) {
        if (item.type === "Channel") plMap[item.id] = item.connection?.id;
      }

      setItems((prev) => prev.map((item) => ({
        ...item,
        pastConnectionId: pastMap[item.id] ?? null,
        plConnectionId: plMap[item.id] ?? null,
      })));

      const newOrig = {};
      for (const item of items) {
        newOrig[item.id] = { inPast: item.inPast, inProjectList: item.inProjectList };
      }
      originalRef.current = newOrig;

      setStatus({
        kind: "success",
        text: `${changeCount} change${changeCount === 1 ? "" : "s"} saved.`,
      });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err?.message ?? "Failed to save. Some changes may have applied — reload and check.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Delete single ──

  async function deleteSingle(item) {
    const name = parseDisplayName(item.title);
    const confirmed = window.confirm(
      `Permanently delete "${name}"? This deletes the project and its images from Are.na and can’t be undone. To only hide it, untick Past and Project List instead.`,
    );
    if (!confirmed) return;

    setIsSubmitting(true);
    setStatus({ kind: "", text: "" });

    try {
      await deleteChannel(item.slug ?? item.id);
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      setSelected((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
      delete originalRef.current[item.id];
      setStatus({ kind: "success", text: `"${name}" deleted.` });
    } catch (err) {
      setStatus({ kind: "error", text: err?.message ?? "Failed to delete." });
    } finally {
      setIsSubmitting(false);
    }
  }

  // ── Bulk delete ──

  async function deleteSelected() {
    if (selected.size === 0) return;
    const confirmed = window.confirm(
      `Permanently delete ${selected.size} project${selected.size === 1 ? "" : "s"}? This deletes the projects and their images from Are.na and can’t be undone.`,
    );
    if (!confirmed) return;

    setIsSubmitting(true);
    setStatus({ kind: "", text: "" });

    let deleted = 0;
    try {
      for (const id of selected) {
        const item = items.find((i) => i.id === id);
        if (item) {
          await deleteChannel(item.slug ?? item.id);
          deleted++;
        }
      }
      setItems((prev) => prev.filter((i) => !selected.has(i.id)));
      for (const id of selected) {
        delete originalRef.current[id];
      }
      setSelected(new Set());
      setStatus({ kind: "success", text: `${deleted} project${deleted === 1 ? "" : "s"} deleted.` });
    } catch (err) {
      setStatus({ kind: "error", text: err?.message ?? "Some deletions failed. Reload to check." });
    } finally {
      setIsSubmitting(false);
    }
  }

  const disabled = isSubmitting;

  function discard() {
    setItems((prev) => prev.map((item) => ({ ...item, ...originalRef.current[item.id] })));
  }

  return (
    <Page>
      <PageHeader title="Manage projects" count={!loading && items.length}>
        Tick where each project appears. Untick both to hide it from the site.
      </PageHeader>

      {loading ? (
        <Hint>Loading projects…</Hint>
      ) : (
        <Table>
          <HeadRow>
            <span />
            <span />
            <span>Project</span>
            <span>Past</span>
            <span>Project List</span>
            <span />
          </HeadRow>
          {items.map((item) => {
            const name = parseDisplayName(item.title);
            return (
              <Row key={item.id} $selected={selected.has(item.id)}>
                <Checkbox
                  className="reveal"
                  aria-label={`Select ${name}`}
                  disabled={disabled}
                  checked={selected.has(item.id)}
                  onChange={() => toggleSelect(item.id)}
                />
                <Thumb src={thumbnails[item.id]} alt="" empty={thumbnails[item.id] === null ? "No image" : ""} />
                <Name>
                  {name}
                  {!item.inPast && !item.inProjectList && <Hint>Hidden from the site</Hint>}
                </Name>
                <Shown>
                  <Checkbox
                    aria-label={`Show ${name} on Past`}
                    disabled={disabled}
                    checked={item.inPast}
                    onChange={() => togglePast(item.id)}
                  />
                  <span>Past</span>
                </Shown>
                <Shown>
                  <Checkbox
                    aria-label={`Show ${name} on Project List`}
                    disabled={disabled}
                    checked={item.inProjectList}
                    onChange={() => toggleProjectList(item.id)}
                  />
                  <span>Project List</span>
                </Shown>
                <RowActions className="reveal">
                  <TextLink href={buildAreNaChannelWebUrl(item)} target="_blank" rel="noopener noreferrer">Edit ↗</TextLink>
                  <TextButton $danger disabled={disabled} onClick={() => deleteSingle(item)}>Delete</TextButton>
                </RowActions>
              </Row>
            );
          })}
        </Table>
      )}

      <ActionBar
        status={status}
        message={isSubmitting ? "Saving… keep this page open." : selected.size ? `${selected.size} selected` : hasChanges && "Unsaved changes"}
      >
        {!isSubmitting && selected.size > 0 && (
          <>
            <Button $secondary onClick={() => setSelected(new Set())}>Clear</Button>
            <Button onClick={deleteSelected}>Delete</Button>
          </>
        )}
        {!isSubmitting && !selected.size && hasChanges && (
          <>
            <Button $secondary onClick={discard}>Discard</Button>
            <Button onClick={handleSave}>Save</Button>
          </>
        )}
      </ActionBar>
    </Page>
  );
}
