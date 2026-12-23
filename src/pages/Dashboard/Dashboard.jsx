import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import {
  getGroupChannels,
  buildAreNaChannelWebUrl,
  setArenaToken,
  clearArenaToken,
  invalidateCache,
} from "../../arena";
import { GRID } from "../../grid";
import { Button, Hint, Input, Page, PageHeader, TextButton } from "../../ui";

const Stats = styled.div`
  display: flex;
  gap: 3rem;
  margin-bottom: 2.5rem;

  strong {
    display: block;
    font-size: 1.75rem;
    line-height: 1.2;
  }
`;

const Section = styled.section`
  margin-bottom: 2.5rem;

  h2 {
    margin-bottom: 0.6rem;
    font-size: 0.9rem;
    font-weight: 400;
    color: var(--muted);
  }
`;

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;

  a {
    border-radius: var(--radius);
    background: var(--fill);
    padding: 0.9rem 1rem;
    text-decoration: none;
  }

  a > :first-child { font-weight: 500; margin-bottom: 0.15rem; }
  a:hover { background: var(--fill-active); }

  @media ${GRID.MEDIA_MOBILE} { grid-template-columns: 1fr; }
`;

/* Negative margin lines the text up with the headings; the fill overhangs. */
const Row = styled.a`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 1.5rem;
  margin: 0 -0.75rem;
  padding: 0.45rem 0.75rem;
  border-radius: var(--radius-small);
  text-decoration: none;

  > :last-child { font-size: 0.9rem; color: var(--muted); white-space: nowrap; }
  &:hover { background: var(--fill-hover); }
`;

// ─── Access ─────────────────────────────────────────────

const Access = styled(Section)`
  display: grid;
  gap: 0.75rem;
  max-width: 34rem;
  justify-items: start;

  h2 { margin-bottom: 0; }

  form {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem 1rem;
    width: 100%;
  }

  input { flex: 1 1 16rem; }
`;

const LinkRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

function TokenSettings() {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  function save(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    setArenaToken(draft.trim());
    invalidateCache();
    window.location.reload();
  }

  function signOut() {
    clearArenaToken();
    invalidateCache();
    window.location.reload();
  }

  return (
    <Access>
      <h2>API token</h2>
      <Hint>You’re signed in on this browser with an Are.na token.</Hint>
      {editing ? (
        <form onSubmit={save}>
          <Input
            type="password"
            aria-label="New Are.na token"
            placeholder="Paste the new token"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); }}
          />
          <Button type="submit" disabled={!draft.trim()}>Save token</Button>
          <TextButton onClick={() => setEditing(false)}>Cancel</TextButton>
        </form>
      ) : (
        <LinkRow>
          <TextButton onClick={() => setEditing(true)}>Update token</TextButton>
          <TextButton onClick={signOut}>Sign out</TextButton>
        </LinkRow>
      )}
    </Access>
  );
}

// ─── Component ──────────────────────────────────────────

function formatDate(value) {
  if (!value) return "";
  const days = Math.floor((Date.now() - new Date(value)) / 86400000);
  if (days < 1) return "Today";
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

const startingWith = (channels, prefix) =>
  channels.filter(({ title }) => String(title ?? "").startsWith(prefix)).length;

export default function Dashboard() {
  const [channels, setChannels] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getGroupChannels()
      .then((list) => { if (!cancelled) setChannels(list); })
      .catch((err) => { if (!cancelled) setError(err?.message ?? "Couldn’t reach Are.na."); });
    return () => { cancelled = true; };
  }, []);

  const recent = useMemo(() => {
    const updated = (channel) => new Date(channel.updated_at ?? channel.created_at ?? 0);
    return [...(channels ?? [])].sort((a, b) => updated(b) - updated(a)).slice(0, 8);
  }, [channels]);

  return (
    <Page>
      <PageHeader title="Dashboard" />

      <Stats>
        <div>
          <strong>{channels ? startingWith(channels, "//") : "–"}</strong>
          <Hint>Current entries</Hint>
        </div>
        <div>
          <strong>{channels ? startingWith(channels, "→") : "–"}</strong>
          <Hint>Projects</Hint>
        </div>
        <div>
          <strong>{channels ? channels.length : "–"}</strong>
          <Hint>Channels on Are.na</Hint>
        </div>
      </Stats>

      <Section>
        <h2>Quick actions</h2>
        <Cards>
          <Link to="/current/new">
            <div>Submit current entry</div>
            <Hint>Add a new item to the Current page</Hint>
          </Link>
          <Link to="/project/new">
            <div>Submit project</div>
            <Hint>Add to Past and Project List</Hint>
          </Link>
          <Link to="/current/reorder">
            <div>Reorder entries</div>
            <Hint>Change the order on Current</Hint>
          </Link>
        </Cards>
      </Section>

      <Section>
        <h2>Recent activity</h2>
        {error && <Hint role="alert" style={{ color: "var(--error)" }}>{error}</Hint>}
        {!channels && !error && <Hint>Loading…</Hint>}
        {recent.map((channel) => (
          <Row
            key={channel.id}
            href={buildAreNaChannelWebUrl(channel)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <div>{channel.title}</div>
            <div>{formatDate(channel.updated_at ?? channel.created_at)}</div>
          </Row>
        ))}
      </Section>

      <TokenSettings />
    </Page>
  );
}
