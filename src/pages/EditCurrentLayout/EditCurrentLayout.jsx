import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  findChannelByTitle,
  fetchAllChannelContents,
  createTextBlock,
  updateBlock,
} from "../../arena";
import { ActionBar, Button, Hint, Page, PageHeader, TextButton } from "../../ui";
import {
  parseLayoutConfig,
  serializeLayoutConfig,
  normalizeLegacyRows,
  clampPackedRow,
  rowToStarts,
  rowToLegacyShift,
  parsePattern,
} from "./layoutConfig";

// ─── Constants ───────────────────────────────────────────

const COLS = 12;
const ALIGN_OPTIONS = ["start", "center", "end"];
const ALIGN_LABELS = { start: "Top", center: "Middle", end: "Bottom" };

const DEFAULT_ROWS = [
  { offset: 4, spans: [4], align: "end" },
  { offset: 2, spans: [4, 4], align: "end" },
  { offset: 1, spans: [4, 4], align: "end" },
  { offset: 4, spans: [4], align: "end" },
  { offset: 2, spans: [4, 4], align: "end" },
  { offset: 2, spans: [4, 4], align: "end" },
  { offset: 1, spans: [4, 4], align: "end" },
  { offset: 5, spans: [4], align: "end" },
  { offset: 2, spans: [4, 4], align: "end" },
  { offset: 1, spans: [4, 4], align: "end" },
  { offset: 2, spans: [4, 4], align: "end" },
];

// ─── Styled components ──────────────────────────────────

const RowCard = styled.section`
  margin-bottom: 0.75rem;
  padding: 0.75rem 1rem 1rem;
  border-radius: var(--radius);
  background: var(--fill);
`;

const RowHeader = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1.5rem;
  margin-bottom: 0.85rem;

  > :last-child { margin-left: auto; }
`;

const AlignGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.9rem;
  color: var(--muted);
`;

const AlignBtn = styled.button.attrs({ type: "button" })`
  border: none;
  background: ${(p) => (p.$active ? "var(--fill-active)" : "none")};
  color: ${(p) => (p.$active ? "var(--ink)" : "var(--muted)")};
  border-radius: var(--radius-small);
  padding: 0.25rem 0.6rem;
  cursor: pointer;
  &:hover { color: var(--ink); }
`;

const RowActions = styled.div`
  display: flex;
  gap: 0.4rem;
`;

const GridRow = styled.div`
  display: grid;
  grid-template-columns: repeat(${COLS}, 1fr);
  gap: 4px;
  height: 5.5rem;
  align-items: ${(p) => p.$align ?? "end"};
`;

/* Placed explicitly: auto-placement would push slots past column 12. */
const ColSlot = styled.div`
  grid-row: 1;
  grid-column: ${(p) => p.$col};
  height: 100%;
  border-radius: 4px;
  background: var(--fill-active);
`;

const Block = styled.div`
  position: relative;
  grid-row: 1;
  grid-column: ${(p) => `${p.$start + 1} / span ${p.$span}`};
  height: ${(p) => p.$height ?? "100%"};
  border-radius: var(--radius-small);
  background: var(--green);
  color: #000;
  cursor: grab;
  user-select: none;
  &:active { cursor: grabbing; }
`;

const BlockLabel = styled.span`
  position: absolute;
  bottom: 0.5rem;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 0.9rem;
  pointer-events: none;
`;

const BlockRemove = styled.button`
  position: absolute;
  top: 0.25rem;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  width: 1.5rem;
  height: 1.5rem;
  border: none;
  border-radius: 4px;
  background: none;
  color: #000;
  font-size: 1.1rem;
  line-height: 1;
  padding: 0;
  cursor: pointer;
  &:hover { background: #000; color: var(--green); }
`;

const ResizeHandle = styled.button`
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 3;
  width: 1.5rem;
  padding: 0;
  border: none;
  background: transparent;
  cursor: ew-resize;
  ${(p) => (p.$edge === "left" ? "left: 0;" : "right: 0;")}

  &::before {
    content: "";
    position: absolute;
    top: 25%;
    bottom: 25%;
    ${(p) => (p.$edge === "left" ? "left: 0.4rem;" : "right: 0.4rem;")}
    width: 2px;
    background: #000;
  }
`;

// ─── DraggableRow ────────────────────────────────────────

function DraggableRow({ index, row, onChange, onRemove, canRemove }) {
  const gridRef = useRef(null);
  const dragRef = useRef(null);

  const starts = rowToStarts(row);
  const totalSpan = row.spans.reduce((a, b) => a + b, 0);

  function handleBlockDrag(blockIdx, e) {
    e.preventDefault();
    const rect = gridRef.current.getBoundingClientRect();
    const colW = rect.width / COLS;
    const snap = row;
    const origOffset = snap.offset;
    let appliedOffset = origOffset;

    const onMove = (ev) => {
      const dx = ev.clientX - e.clientX;
      const colDelta = Math.round(dx / colW);
      const next = origOffset + colDelta;
      if (next !== appliedOffset) {
        appliedOffset = next;
        onChange(index, clampPackedRow({ ...snap, offset: next }));
      }
    };

    const onUp = () => {
      dragRef.current = null;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };

    dragRef.current = true;
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  function handleEdgeDrag(blockIdx, edge, e) {
    e.preventDefault();
    e.stopPropagation();
    const rect = gridRef.current.getBoundingClientRect();
    const colW = rect.width / COLS;
    const snap = { offset: row.offset, spans: [...row.spans] };
    let applied = 0;

    const onMove = (ev) => {
      const dx = ev.clientX - e.clientX;
      const colDelta = Math.round(dx / colW);
      if (colDelta === applied) return;
      applied = colDelta;

      const newSpans = [...snap.spans];
      let newOffset = snap.offset;

      if (edge === "left") {
        if (blockIdx === 0) {
          // First block left edge: adjust offset and span[0]
          const maxShrink = snap.spans[0] - 1;
          const maxGrow = snap.offset;
          const delta = Math.max(-maxGrow, Math.min(maxShrink, colDelta));
          newOffset = snap.offset + delta;
          newSpans[0] = snap.spans[0] - delta;
        } else {
          // Interior left edge: shared boundary between blockIdx-1 and blockIdx
          const maxShrink = snap.spans[blockIdx - 1] - 1;
          const maxGrow = snap.spans[blockIdx] - 1;
          const delta = Math.max(-maxShrink, Math.min(maxGrow, colDelta));
          newSpans[blockIdx - 1] = snap.spans[blockIdx - 1] + delta;
          newSpans[blockIdx] = snap.spans[blockIdx] - delta;
        }
      } else {
        // Right edge
        if (blockIdx < snap.spans.length - 1) {
          // Interior right edge: shared boundary between blockIdx and blockIdx+1
          const maxGrow = snap.spans[blockIdx + 1] - 1;
          const maxShrink = snap.spans[blockIdx] - 1;
          const delta = Math.max(-maxShrink, Math.min(maxGrow, colDelta));
          newSpans[blockIdx] = snap.spans[blockIdx] + delta;
          newSpans[blockIdx + 1] = snap.spans[blockIdx + 1] - delta;
        } else {
          // Last block right edge: grow/shrink into free space
          const free = COLS - snap.offset - snap.spans.reduce((a, b) => a + b, 0);
          const maxGrow = free;
          const maxShrink = snap.spans[blockIdx] - 1;
          const delta = Math.max(-maxShrink, Math.min(maxGrow, colDelta));
          newSpans[blockIdx] = snap.spans[blockIdx] + delta;
        }
      }

      onChange(index, clampPackedRow({ offset: newOffset, spans: newSpans, align: row.align }));
    };

    const onUp = () => {
      dragRef.current = null;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
    };

    dragRef.current = true;
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  function handleAddBlock() {
    const free = COLS - row.offset - totalSpan;
    if (free >= 1) {
      onChange(index, clampPackedRow({
        ...row,
        spans: [...row.spans, Math.min(free, 4)],
      }));
    } else {
      // Steal from the widest block
      const widestIdx = row.spans.indexOf(Math.max(...row.spans));
      if (row.spans[widestIdx] <= 1) return;
      const newSpans = [...row.spans];
      newSpans[widestIdx] -= 1;
      newSpans.push(1);
      onChange(index, clampPackedRow({ ...row, spans: newSpans }));
    }
  }

  function handleRemoveBlock(blockIdx) {
    if (row.spans.length <= 1) return;
    const newSpans = row.spans.filter((_, i) => i !== blockIdx);
    onChange(index, clampPackedRow({ ...row, spans: newSpans }));
  }

  function handleAlignChange(align) {
    onChange(index, { ...row, align });
  }

  const heightMap = {
    start: (_, total) => total === 1 ? "65%" : "55%",
    center: () => "100%",
    end: (i, total) => total === 1 ? "65%" : (i === 0 ? "55%" : "100%"),
  };

  return (
    <RowCard>
      <RowHeader>
        <strong>Row {index + 1}</strong>
        <AlignGroup>
          Line up
          {ALIGN_OPTIONS.map((a) => (
            <AlignBtn
              key={a}
              $active={row.align === a}
              aria-pressed={row.align === a}
              onClick={() => handleAlignChange(a)}
            >
              {ALIGN_LABELS[a]}
            </AlignBtn>
          ))}
        </AlignGroup>
        <RowActions>
          <TextButton onClick={handleAddBlock} disabled={row.spans.length >= COLS}>Add image</TextButton>
          {canRemove && <TextButton onClick={() => onRemove(index)}>Remove row</TextButton>}
        </RowActions>
      </RowHeader>

      <GridRow ref={gridRef} $align={row.align}>
        {Array.from({ length: COLS }, (_, c) => (
          <ColSlot key={c} $col={c + 1} />
        ))}
        {row.spans.map((span, bi) => {
          const start = starts[bi];
          const fn = heightMap[row.align] ?? heightMap.end;
          const height = fn(bi, row.spans.length);
          return (
            <Block
              key={bi}
              $start={start}
              $span={span}
              $height={height}
              title="Drag to slide this row left or right"
              onMouseDown={(e) => handleBlockDrag(bi, e)}
            >
              <ResizeHandle
                type="button"
                $edge="left"
                aria-label={
                  bi === 0
                    ? "Resize: move row start or shrink first block"
                    : "Resize: adjust column boundary on the left"
                }
                onMouseDown={(e) => handleEdgeDrag(bi, "left", e)}
              />
              <ResizeHandle
                type="button"
                $edge="right"
                aria-label={
                  bi === row.spans.length - 1
                    ? "Resize: adjust width of last block"
                    : "Resize: adjust column boundary on the right"
                }
                onMouseDown={(e) => handleEdgeDrag(bi, "right", e)}
              />
              <BlockLabel>{span} wide</BlockLabel>
              {row.spans.length > 1 && (
                <BlockRemove
                  type="button"
                  aria-label={`Remove image ${bi + 1} from this row`}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveBlock(bi);
                  }}
                >
                  ×
                </BlockRemove>
              )}
            </Block>
          );
        })}
      </GridRow>
    </RowCard>
  );
}

// ─── Main component ──────────────────────────────────────

export default function EditCurrentLayout() {
  const [channelId, setChannelId] = useState(null);
  const [rowBlockId, setRowBlockId] = useState(null);
  const [shiftBlockId, setShiftBlockId] = useState(null);
  const [layoutBlockId, setLayoutBlockId] = useState(null);
  const [rows, setRows] = useState(DEFAULT_ROWS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [savedRows, setSavedRows] = useState(null);

  // ── Load ──

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const channel = await findChannelByTitle("Page / Current");
      if (cancelled) return;
      if (!channel) throw new Error("Page / Current not found");
      setChannelId(channel.id);

      const contents = await fetchAllChannelContents(channel.id);

      const findBlock = (title) =>
        contents.find((b) => b.title?.toLowerCase() === title.toLowerCase()) ?? null;
      const getBlockText = (b) =>
        (b?.content?.plain ?? b?.content ?? "").toString().trim();

      const layoutBlock = findBlock("Current Grid Layout");
      const rowBlock = findBlock("Row Pattern");
      const shiftBlock = findBlock("Shift Pattern");

      if (layoutBlock) setLayoutBlockId(layoutBlock.id);
      if (rowBlock) setRowBlockId(rowBlock.id);
      if (shiftBlock) setShiftBlockId(shiftBlock.id);

      let loadedRows = null;

      if (layoutBlock) {
        const config = parseLayoutConfig(getBlockText(layoutBlock));
        if (config) loadedRows = config.rows;
      }

      if (!loadedRows) {
        let rowArr = DEFAULT_ROWS.map((r) => r.spans.length);
        let shiftArr = DEFAULT_ROWS.map((r) => rowToLegacyShift(r));

        if (rowBlock) {
          const parsed = parsePattern(getBlockText(rowBlock));
          if (parsed) rowArr = parsed;
        }
        if (shiftBlock) {
          const parsed = parsePattern(getBlockText(shiftBlock));
          if (parsed) shiftArr = parsed;
        }
        loadedRows = normalizeLegacyRows(rowArr, shiftArr);
      }

      if (!cancelled) {
        setRows(loadedRows);
        setSavedRows(serializeLayoutConfig(loadedRows));
        setLoading(false);
      }
    }

    load().catch((err) => {
      console.error("EditCurrentLayout: load failed", err);
      if (!cancelled) {
        setMessage({ kind: "error", text: "Couldn’t load the layout. Reload to try again." });
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, []);

  // ── Handlers ──

  const handleRowChange = useCallback((i, updated) => {
    setMessage(null);
    setRows((prev) => prev.map((r, j) => (j === i ? updated : r)));
  }, []);

  const handleRemove = useCallback((i) => {
    setMessage(null);
    setRows((prev) => prev.filter((_, j) => j !== i));
  }, []);

  const handleAdd = useCallback(() => {
    setMessage(null);
    setRows((prev) => [...prev, { offset: 2, spans: [4, 4], align: "end" }]);
  }, []);

  const handleSave = useCallback(async () => {
    setMessage(null);
    setSaving(true);

    try {
      const jsonStr = serializeLayoutConfig(rows);
      if (layoutBlockId) {
        await updateBlock(layoutBlockId, { content: jsonStr });
      } else if (channelId) {
        const block = await createTextBlock(channelId, {
          title: "Current Grid Layout",
          content: jsonStr,
        });
        setLayoutBlockId(block.id);
      }

      // Legacy backwards compatibility
      const rowStr = rows.map((r) => r.spans.length).join(", ");
      const shiftStr = rows.map((r) => rowToLegacyShift(r)).join(", ");

      if (rowBlockId) {
        await updateBlock(rowBlockId, { content: rowStr });
      } else if (channelId) {
        const block = await createTextBlock(channelId, { title: "Row Pattern", content: rowStr });
        setRowBlockId(block.id);
      }

      if (shiftBlockId) {
        await updateBlock(shiftBlockId, { content: shiftStr });
      } else if (channelId) {
        const block = await createTextBlock(channelId, { title: "Shift Pattern", content: shiftStr });
        setShiftBlockId(block.id);
      }

      setSavedRows(jsonStr);
      setMessage({ kind: "success", text: "Grid layout saved." });
    } catch (err) {
      console.error("EditCurrentLayout: save failed", err);
      setMessage({ kind: "error", text: err?.message ?? "Save failed." });
    } finally {
      setSaving(false);
    }
  }, [rows, layoutBlockId, rowBlockId, shiftBlockId, channelId]);

  const hasChanges = savedRows !== null && serializeLayoutConfig(rows) !== savedRows;

  return (
    <Page>
      <PageHeader title="Grid layout">
        Drag a green block to slide the row, or its edges to resize. The pattern
        repeats down the Current page.
      </PageHeader>

      {loading ? (
        <Hint>Loading layout…</Hint>
      ) : (
        <>
          {rows.map((row, i) => (
            <DraggableRow
              key={i}
              index={i}
              row={row}
              onChange={handleRowChange}
              onRemove={handleRemove}
              canRemove={rows.length > 1}
            />
          ))}
          <div><Button $secondary onClick={handleAdd}>Add row</Button></div>
        </>
      )}

      <ActionBar status={message} message={saving ? "Saving…" : hasChanges && "Unsaved changes"}>
        {!saving && hasChanges && (
          <>
            <Button $secondary onClick={() => { setMessage(null); setRows(JSON.parse(savedRows).rows); }}>Discard</Button>
            <Button onClick={handleSave}>Save</Button>
          </>
        )}
      </ActionBar>
    </Page>
  );
}
