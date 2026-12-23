import { useEffect, useMemo, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import styled, { css } from "styled-components";
import { getGroupChannels, getGroupSlug, buildAreNaChannelWebUrl } from "../arena";
import { GRID } from "../grid";
import logo from "../assets/icons/strangecolor.svg";
import { Hint } from "../ui";
import {
  AddIcon,
  ChevronIcon,
  DashboardIcon,
  ExternalIcon,
  EyeIcon,
  FolderAddIcon,
  GlobeIcon,
  ImagesIcon,
  LayoutIcon,
  MoonIcon,
  PeopleIcon,
  ReorderIcon,
  ShuffleIcon,
  SunIcon,
} from "../ui/icons.jsx";

/** Pages with a single screen link straight to it. */
const PAGES = [
  {
    key: "current",
    label: "Current",
    links: [
      { to: "/current/new", label: "Submit a new entry", Icon: AddIcon },
      { to: "/current/reorder", label: "Reorder entries", Icon: ReorderIcon },
      { to: "/current/layout", label: "Grid layout", Icon: LayoutIcon },
    ],
  },
  {
    key: "project",
    label: "Project",
    links: [
      { to: "/project/new", label: "Submit a new project", Icon: FolderAddIcon },
      { to: "/project/manage", label: "Manage visibility", Icon: EyeIcon },
      { to: "/project/past-order", label: "Past order", Icon: ShuffleIcon },
    ],
  },
  { key: "our-practice", label: "Our practice", to: "/our-practice/edit", Icon: PeopleIcon },
  { key: "loading", label: "Loading screen", to: "/loading/edit", Icon: ImagesIcon },
];

/** Channels are grouped by how their titles start on Are.na. */
const CHANNEL_GROUPS = [
  { key: "page", label: "Page", matches: (t) => t.startsWith("Page /") },
  { key: "slash", label: "// Current", matches: (t) => t.startsWith("//") },
  { key: "arrow", label: "→ Project", matches: (t) => t.startsWith("→") },
  { key: "other", label: "Other", matches: () => true },
];

function groupChannels(channels) {
  const groups = CHANNEL_GROUPS.map((group) => ({ ...group, channels: [] }));
  for (const channel of channels) {
    const title = String(channel.title ?? "").trim();
    groups.find(({ matches }) => matches(title)).channels.push(channel);
  }
  const byTitle = (a, b) =>
    (a.title ?? "").localeCompare(b.title ?? "", undefined, { sensitivity: "base", numeric: true });
  groups.forEach((group) => group.channels.sort(byTitle));
  return groups.filter((group) => group.channels.length > 0);
}

// ─── Layout ─────────────────────────────────────────────

const Shell = styled.div`
  display: grid;
  grid-template-columns: var(--sidebar) minmax(0, 1fr);
  align-items: start;

  @media ${GRID.MEDIA_TABLET} { grid-template-columns: minmax(0, 1fr); }
`;

const Sidebar = styled.nav`
  position: sticky;
  top: 0;
  height: 100vh;
  overflow-y: auto;
  scrollbar-width: none;
  padding: 1rem 0.75rem 2rem;
  background: var(--sidebar-bg);
  display: flex;
  flex-direction: column;
  gap: 1.5rem;

  @media ${GRID.MEDIA_TABLET} {
    /* A bar with a Menu button; the rest opens over the page. */
    z-index: 30;
    height: auto;
    max-height: 100dvh;
    padding: 0.75rem;

    &:not([data-open]) > :not(:first-child) { display: none; }
  }
`;

const Content = styled.div`
  width: 100%;
  max-width: 72rem;
  margin: 0 auto;
  padding: 0 clamp(1.25rem, 4vw, 3.5rem);
`;

const Group = styled.section`
  display: grid;
  gap: 1px;

  h2 {
    padding: 0 0.6rem 0.4rem;
    font-size: 0.85rem;
    font-weight: 400;
    color: var(--muted);
  }
`;

const Brand = styled.div`
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0 0.6rem;
  font-weight: 500;

  img { width: 1.9rem; height: 1.9rem; border-radius: var(--radius-small); }

  button {
    display: none;
    margin-left: auto;
    border: none;
    border-radius: var(--radius-small);
    background: var(--fill-active);
    padding: 0.4rem 0.75rem;
    cursor: pointer;

    @media ${GRID.MEDIA_TABLET} { display: block; }
  }
`;

/** Stays at the bottom of the sidebar. */
const Footer = styled.div`
  display: grid;
  gap: 1px;
  margin-top: auto;
`;

const row = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  width: 100%;
  border: none;
  border-radius: var(--radius-small);
  background: none;
  padding: 0.45rem 0.6rem;
  line-height: 1.35;
  text-align: left;
  text-decoration: none;
  cursor: pointer;

  > svg { flex-shrink: 0; }

  &:hover { background: var(--fill-hover); }

  /* You are here: a soft fill with a dot of the brand green. */
  &.active { background: var(--fill-active); font-weight: 500; }

  &.active::after {
    content: "";
    flex-shrink: 0;
    width: 0.4rem;
    height: 0.4rem;
    margin-left: auto;
    border-radius: 50%;
    background: var(--green);
  }
`;

const RowLink = styled(NavLink)`${row}`;

const Toggle = styled.button.attrs({ type: "button" })`
  ${row}

  small { font-size: 0.85rem; color: var(--muted); }

  svg { transition: transform 0.15s ease; }
  &[aria-expanded="true"] svg { transform: rotate(90deg); }
  @media (prefers-reduced-motion: reduce) { svg { transition: none; } }
`;

/** The guide line drops from the middle of the arrow above. */
const Nested = styled.div`
  display: grid;
  gap: 1px;
  margin: 1px 0 0.35rem calc(0.6rem + 8px);
  padding-left: 0.6rem;
  border-left: 1px solid var(--line);

  &[hidden] { display: none; }
`;

const ChannelLinks = styled(Nested)`
  max-height: 40vh;
  overflow-y: auto;

  > a {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    border-radius: var(--radius-small);
    padding: 0.25rem 0.6rem;
    font-size: 0.9rem;
    text-decoration: none;
  }

  > a:hover { background: var(--fill-hover); }
`;

function Dropdown({ label, count, open, onToggle, scrolls = false, children }) {
  const List = scrolls ? ChannelLinks : Nested;
  return (
    <div>
      <Toggle aria-expanded={open} onClick={onToggle}>
        <ChevronIcon />
        {label}
        {count !== undefined && <small>{count}</small>}
      </Toggle>
      <List hidden={!open}>{children}</List>
    </div>
  );
}

// ─── Component ──────────────────────────────────────────

export default function CmsLayout() {
  const [channels, setChannels] = useState(null);
  const [channelsError, setChannelsError] = useState("");
  /** Dropdowns opened or closed by hand. Pages start open, channels closed. */
  const [toggled, setToggled] = useState({});
  /** Small screens only: the path the menu was opened on, so moving on closes it. */
  const [menuPath, setMenuPath] = useState(null);
  const { pathname } = useLocation();
  const menuOpen = menuPath === pathname;
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme);

  const channelGroups = useMemo(() => groupChannels(channels ?? []), [channels]);
  const isOpen = (key) => toggled[key] ?? PAGES.some((page) => page.key === key);
  const toggle = (key) => setToggled((prev) => ({ ...prev, [key]: !isOpen(key) }));

  useEffect(() => {
    let cancelled = false;
    getGroupChannels()
      .then((list) => { if (!cancelled) setChannels(list); })
      .catch((err) => { if (!cancelled) setChannelsError(err?.message ?? "Couldn’t load channels."); });
    return () => { cancelled = true; };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("cms-theme", next);
    } catch {
      /* storage unavailable: applies until reload */
    }
    setTheme(next);
  }

  return (
    <Shell>
      <Sidebar aria-label="CMS navigation" data-open={menuOpen || undefined}>
        <Brand>
          <img src={logo} alt="" />
          Strange Colour CMS
          <button type="button" aria-expanded={menuOpen} onClick={() => setMenuPath(menuOpen ? null : pathname)}>
            {menuOpen ? "Close" : "Menu"}
          </button>
        </Brand>

        <RowLink to="/" end><DashboardIcon />Dashboard</RowLink>

        <Group>
          <h2>Pages</h2>
          {PAGES.map((page) =>
            page.to ? (
              <RowLink key={page.key} to={page.to}><page.Icon />{page.label}</RowLink>
            ) : (
              <Dropdown key={page.key} label={page.label} open={isOpen(page.key)} onToggle={() => toggle(page.key)}>
                {page.links.map((link) => (
                  <RowLink key={link.to} to={link.to}><link.Icon />{link.label}</RowLink>
                ))}
              </Dropdown>
            ),
          )}
        </Group>

        <Group>
          <h2>Are.na channels</h2>
          {channelsError && <Hint style={{ color: "var(--error)", padding: "0 0.6rem" }}>{channelsError}</Hint>}
          {!channels && !channelsError && <Hint style={{ padding: "0 0.6rem" }}>Loading channels…</Hint>}
          {channelGroups.map(({ key, label, channels: list }) => (
            <Dropdown
              key={key}
              scrolls
              label={label}
              count={list.length}
              open={isOpen(`channels-${key}`)}
              onToggle={() => toggle(`channels-${key}`)}
            >
              {list.map((channel) => (
                <a
                  key={channel.id}
                  href={buildAreNaChannelWebUrl(channel)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {channel.title}
                </a>
              ))}
            </Dropdown>
          ))}
        </Group>

        <Footer>
          <RowLink as="a" href="https://strangecolour.com" target="_blank" rel="noopener noreferrer">
            <GlobeIcon />View site
          </RowLink>
          <RowLink as="a" href={`https://www.are.na/${encodeURIComponent(getGroupSlug())}`} target="_blank" rel="noopener noreferrer">
            <ExternalIcon />Open Are.na
          </RowLink>
          <RowLink as="button" type="button" onClick={toggleTheme}>
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </RowLink>
        </Footer>
      </Sidebar>

      <Content>
        <Outlet />
      </Content>
    </Shell>
  );
}
