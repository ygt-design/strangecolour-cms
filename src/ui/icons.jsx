/** One drawing style for every icon: 24-unit grid, rounded 1.75 strokes. */
function Icon({ size = 18, children }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

export const ChevronIcon = () => <Icon><path d="m9 6 6 6-6 6" /></Icon>;
export const PlusIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;

export const DashboardIcon = () => (
  <Icon>
    <rect x="4" y="4" width="6.5" height="9" rx="1.75" />
    <rect x="13.5" y="4" width="6.5" height="5" rx="1.75" />
    <rect x="13.5" y="12" width="6.5" height="8" rx="1.75" />
    <rect x="4" y="16" width="6.5" height="4" rx="1.75" />
  </Icon>
);

export const AddIcon = () => (
  <Icon>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M12 8.75v6.5M8.75 12h6.5" />
  </Icon>
);

/** Reorder: two arrows trading places. */
export const ReorderIcon = () => <Icon><path d="M8 19V5M4.5 8.5 8 5l3.5 3.5M16 5v14M12.5 15.5 16 19l3.5-3.5" /></Icon>;

export const ShuffleIcon = () => (
  <Icon><path d="M4 7h2.5c1.6 0 3 .8 3.9 2.1l3.2 4.8A4.7 4.7 0 0 0 17.5 16H20M4 17h2.5c1.6 0 3-.8 3.9-2.1l3.2-4.8A4.7 4.7 0 0 1 17.5 8H20M17.5 5.5 20 8l-2.5 2.5M17.5 13.5 20 16l-2.5 2.5" /></Icon>
);

export const LayoutIcon = () => (
  <Icon>
    <rect x="4" y="4" width="16" height="16" rx="3.5" />
    <path d="M4 10.5h16M13 10.5V20" />
  </Icon>
);

export const FolderAddIcon = () => (
  <Icon>
    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h2.6c.6 0 1.2.3 1.6.8l1.1 1.4c.2.2.5.3.8.3h4.9A2.5 2.5 0 0 1 20 10v6.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5Z" />
    <path d="M12 10.75v5M9.5 13.25h5" />
  </Icon>
);

export const EyeIcon = () => (
  <Icon>
    <path d="M3 12c2.2-4 5.2-6 9-6s6.8 2 9 6c-2.2 4-5.2 6-9 6s-6.8-2-9-6Z" />
    <circle cx="12" cy="12" r="2.75" />
  </Icon>
);

export const PeopleIcon = () => (
  <Icon>
    <circle cx="9" cy="8.25" r="3.25" />
    <path d="M3.5 19v-.75A4.25 4.25 0 0 1 7.75 14h2.5a4.25 4.25 0 0 1 4.25 4.25V19" />
    <path d="M15.5 5.2a3.25 3.25 0 0 1 0 6.1M17.5 14.3a4.25 4.25 0 0 1 3 4V19" />
  </Icon>
);

export const ImagesIcon = () => (
  <Icon>
    <rect x="7" y="4" width="13" height="13" rx="3" />
    <path d="M17 20H8a4 4 0 0 1-4-4V8" />
    <path d="m7.5 14.5 2.7-2.7a1.5 1.5 0 0 1 2.1 0l4.7 4.7" />
    <circle cx="15.5" cy="8.5" r=".75" />
  </Icon>
);

export const GlobeIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.25" />
    <path d="M3.75 12h16.5M12 3.75c2.2 2.3 3.3 5 3.3 8.25s-1.1 5.95-3.3 8.25c-2.2-2.3-3.3-5-3.3-8.25s1.1-5.95 3.3-8.25Z" />
  </Icon>
);

export const ExternalIcon = () => (
  <Icon>
    <path d="M13.5 4.5h6v6M19.5 4.5 11 13" />
    <path d="M10 5.5H7A2.5 2.5 0 0 0 4.5 8v9A2.5 2.5 0 0 0 7 19.5h9a2.5 2.5 0 0 0 2.5-2.5v-3" />
  </Icon>
);

export const SunIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="3.75" />
    <path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1" />
  </Icon>
);

export const MoonIcon = () => <Icon><path d="M20 14.3A8.25 8.25 0 0 1 9.7 4 8.25 8.25 0 1 0 20 14.3Z" /></Icon>;
