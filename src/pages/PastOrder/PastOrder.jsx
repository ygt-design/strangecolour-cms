import { useEffect, useState } from "react";
import styled from "styled-components";
import {
  listEntries,
  getEntryDetails,
  fetchAllChannelContents,
  createTextBlock,
  updateBlock,
} from "../../arena";
import { GRID } from "../../grid";
import { ActionBar, Button, Field, Hint, Page, PageHeader, Select, Thumb } from "../../ui";

/** Keep in sync with strangecolor-web/src/pages/Past/projectOrder.js */
const BLOCK_TITLE = "Past Order";

const PLACES = [
  { key: "first", label: "First" },
  { key: "second", label: "Second" },
  { key: "last", label: "Last" },
];

const Places = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem 1.25rem;
  margin-bottom: 1.5rem;

  @media ${GRID.MEDIA_MOBILE} { grid-template-columns: minmax(0, 1fr); }
`;

const nameOf = (project) => project.title.replace(/^→\s*/, "").trim();

/** What the site does with places that were never set. */
function defaultPlaces(projects) {
  return {
    first: projects[0]?.id ?? null,
    second: projects[1]?.id ?? null,
    last: projects.length > 2 ? projects.at(-1).id : null,
  };
}

function savedPlaces(block, projects) {
  let saved = {};
  try {
    saved = JSON.parse(block?.content?.plain ?? "") ?? {};
  } catch {
    /* not set yet, or edited by hand: fall back to the defaults */
  }
  const listed = (id) => projects.find((project) => String(project.id) === String(id))?.id;
  const places = Object.fromEntries(PLACES.map(({ key }) => [key, listed(saved[key]) ?? null]));
  return Object.values(places).some(Boolean) ? places : defaultPlaces(projects);
}

export default function PastOrder() {
  const [channel, setChannel] = useState(null);
  const [projects, setProjects] = useState([]);
  const [thumbnails, setThumbnails] = useState({});
  const [blockId, setBlockId] = useState(null);
  const [saved, setSaved] = useState(null);
  const [places, setPlaces] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ kind: "", text: "" });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { channel: past, entries } = await listEntries("Page / Past", "→");
      const contents = await fetchAllChannelContents(past.slug);
      if (cancelled) return;
      const block = contents.find(({ title }) => title?.toLowerCase() === BLOCK_TITLE.toLowerCase());
      const current = savedPlaces(block, entries);
      setChannel(past);
      setProjects(entries);
      setBlockId(block?.id ?? null);
      setSaved(current);
      setPlaces(current);
      entries.forEach((entry) => {
        getEntryDetails(entry)
          .catch(() => ({ thumbnail: null }))
          .then(({ thumbnail }) => {
            if (!cancelled) setThumbnails((prev) => ({ ...prev, [entry.id]: thumbnail }));
          });
      });
    }
    load().catch((err) => {
      if (!cancelled) setStatus({ kind: "error", text: err?.message ?? "Couldn’t load the projects." });
    });
    return () => { cancelled = true; };
  }, []);

  const hasChanges = places !== null && PLACES.some(({ key }) => places[key] !== saved[key]);

  /** Picking a project that already has a place swaps the two. */
  function choose(place, id) {
    setStatus({ kind: "", text: "" });
    setPlaces((prev) => {
      const next = { ...prev, [place]: id };
      const other = PLACES.find(({ key }) => key !== place && prev[key] === id);
      if (other) next[other.key] = prev[place];
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setStatus({ kind: "", text: "" });
    try {
      const content = JSON.stringify(places);
      if (blockId) await updateBlock(blockId, { content });
      else {
        const block = await createTextBlock(channel.id, { title: BLOCK_TITLE, content });
        setBlockId(block.id);
      }
      setSaved(places);
      setStatus({ kind: "success", text: "Past order saved." });
    } catch (err) {
      setStatus({ kind: "error", text: err?.message ?? "Couldn’t save the order." });
    } finally {
      setSaving(false);
    }
  }

  const between = places ? projects.length - Object.values(places).filter(Boolean).length : 0;

  return (
    <Page>
      <PageHeader title="Past order">
        Choose which projects open and close the Past page.
      </PageHeader>

      {places ? (
        <>
          <Places>
            {PLACES.map(({ key, label }) => (
              <Field key={key} label={label} htmlFor={`place-${key}`}>
                <Thumb
                  src={thumbnails[places[key]]}
                  empty={!places[key] || thumbnails[places[key]] === null ? "No image" : ""}
                />
                <Select
                  id={`place-${key}`}
                  disabled={saving}
                  value={places[key] ?? ""}
                  onChange={(e) => choose(key, Number(e.target.value))}
                >
                  {!places[key] && <option value="">Choose a project</option>}
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>{nameOf(project)}</option>
                  ))}
                </Select>
              </Field>
            ))}
          </Places>
          {between > 0 && (
            <Hint>
              The other {between} {between === 1 ? "project appears" : "projects appear"} after
              the second, in a new random order each visit.
            </Hint>
          )}
        </>
      ) : (
        !status.text && <Hint>Loading projects…</Hint>
      )}

      <ActionBar status={status} message={saving ? "Saving…" : hasChanges && "Unsaved changes"}>
        {!saving && hasChanges && (
          <>
            <Button $secondary onClick={() => setPlaces(saved)}>Discard</Button>
            <Button onClick={save}>Save</Button>
          </>
        )}
      </ActionBar>
    </Page>
  );
}
