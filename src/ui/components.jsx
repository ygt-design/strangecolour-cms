import { useEffect, useState } from "react";
import styled, { css } from "styled-components";
import { GRID } from "../grid";

// ─── Page ────────────────────────────────────────────────

export const Page = styled.main`
  /* Room for the floating ActionBar. */
  padding-bottom: 7rem;
`;

const Header = styled.header`
  display: flex;
  align-items: start;
  justify-content: space-between;
  gap: 1rem 2rem;
  margin: 3rem 0 2rem;

  h1 {
    font-size: 1.75rem;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }

  small {
    margin-left: 0.6rem;
    font-size: 1rem;
    font-weight: 400;
    letter-spacing: 0;
    white-space: nowrap;
    color: var(--muted);
  }

  p {
    margin-top: 0.4rem;
    max-width: 40rem;
    color: var(--muted);
  }

  @media ${GRID.MEDIA_MOBILE} {
    margin: 1.75rem 0 1.5rem;
  }
`;

/** `count` is a quiet note beside the title; `actions` sit on the right. */
export function PageHeader({ title, count, actions, children }) {
  return (
    <Header>
      <div>
        <h1>
          {title}
          {count && <small>{count}</small>}
        </h1>
        {children && <p>{children}</p>}
      </div>
      {actions}
    </Header>
  );
}

// ─── Actions ─────────────────────────────────────────────

export const Button = styled.button.attrs((p) => ({ type: p.type ?? "button" }))`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: none;
  border-radius: var(--radius-small);
  background: ${(p) => (p.$secondary ? "var(--fill-active)" : "var(--ink)")};
  color: ${(p) => (p.$secondary ? "var(--ink)" : "var(--bg)")};
  padding: 0.5rem 0.95rem;
  font-weight: 500;
  line-height: 1.2;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;

  &:hover { opacity: 0.85; }

  &:disabled {
    opacity: 1;
    background: var(--fill-active);
    color: var(--muted);
    cursor: default;
  }
`;

/** Small rounded buttons for secondary actions. */
const textAction = css`
  display: inline-block;
  border: none;
  border-radius: var(--radius-small);
  background: var(--fill-active);
  padding: 0.3rem 0.6rem;
  font-size: 0.85rem;
  line-height: 1.3;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  color: ${(p) => (p.$danger ? "var(--error)" : "var(--ink)")};

  &:hover { filter: brightness(1.15); }
  [data-theme="light"] &:hover { filter: brightness(0.95); }
  &:disabled { opacity: 0.4; cursor: default; }
`;

export const TextButton = styled.button.attrs({ type: "button" })`${textAction}`;
export const TextLink = styled.a`${textAction}`;

// ─── Forms ───────────────────────────────────────────────

export const Hint = styled.p`
  font-size: 0.9rem;
  color: var(--muted);
`;

const FieldWrap = styled.div`
  display: grid;
  gap: 0.5rem;
  min-width: 0;

  > label, > span:first-child { font-weight: 500; }
`;

export function Field({ label, htmlFor, hint, children }) {
  return (
    <FieldWrap>
      {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span>{label}</span>}
      {children}
      {hint && <Hint>{hint}</Hint>}
    </FieldWrap>
  );
}

const inputStyles = css`
  width: 100%;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--fill);
  padding: 0.6rem 0.75rem;
  outline: none;

  &::placeholder { color: var(--muted); opacity: 1; }
  &:hover { border-color: var(--muted); }
  &:focus { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
`;

export const Input = styled.input`${inputStyles}`;

/** Native select in the CMS style; `$quiet` drops the box until hovered. */
export const Select = styled.select`
  ${inputStyles}
  appearance: none;
  padding-right: 2rem;
  background: ${(p) => (p.$quiet ? "transparent" : "var(--fill)")}
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E")
    right 0.5rem center / 1.1rem no-repeat;
  cursor: pointer;

  ${(p) =>
    p.$quiet &&
    css`
      border-color: transparent;
      border-radius: var(--radius-small);
      padding: 0.3rem 1.8rem 0.3rem 0.5rem;
      color: ${p.value ? "inherit" : "var(--muted)"};
      &:hover { border-color: var(--line-strong); }
    `}

  option { background: var(--bg); color: var(--ink); }
`;

export const Textarea = styled.textarea`
  ${inputStyles}
  min-height: 6rem;
  resize: vertical;
`;

export const Checkbox = styled.input.attrs({ type: "checkbox" })`
  appearance: none;
  flex-shrink: 0;
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  border: 1px solid var(--muted);
  border-radius: 5px;
  background: var(--bg);
  cursor: pointer;

  &:hover { border-color: var(--ink); }

  &:checked {
    border-color: #000;
    background: var(--green)
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23000' stroke-width='2'%3E%3Cpath d='M3 8.5l3.2 3.2L13 5'/%3E%3C/svg%3E")
      center / 90% no-repeat;
  }

  &:disabled { opacity: 0.4; cursor: default; }
`;

// ─── Feedback ────────────────────────────────────────────

const NoticeBox = styled.div`
  padding: 0.75rem 1rem;
  border-radius: var(--radius);
  background: ${(p) => (p.$kind === "error" ? "transparent" : "var(--green)")};
  border: 1px solid ${(p) => (p.$kind === "error" ? "var(--error)" : "var(--green)")};
  color: ${(p) => (p.$kind === "error" ? "var(--error)" : "#000")};
`;

/** `status` is { kind: "success" | "error" | "", text }. Renders nothing when empty. */
export function Notice({ status, children }) {
  if (!status?.text) return null;
  return (
    <NoticeBox $kind={status.kind} role={status.kind === "error" ? "alert" : "status"}>
      {status.text} {children}
    </NoticeBox>
  );
}

// ─── Media ───────────────────────────────────────────────

const ThumbBox = styled.div`
  position: relative;
  aspect-ratio: ${(p) => p.$ratio ?? "4 / 3"};
  border-radius: var(--radius);
  background: var(--fill-hover);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.8rem;
  color: var(--muted);
  overflow: hidden;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: ${(p) => (p.$contain ? "contain" : "cover")};
  }
`;

export function Thumb({ src, alt = "", ratio, contain, empty = "No image" }) {
  return (
    <ThumbBox $ratio={ratio} $contain={contain}>
      {src ? <img src={src} alt={alt} draggable={false} loading="lazy" /> : empty}
    </ThumbBox>
  );
}

// ─── Action bar ──────────────────────────────────────────

const Bar = styled.div`
  position: fixed;
  z-index: 20;
  bottom: 1.5rem;
  left: var(--sidebar);
  right: 0;
  width: min(34rem, calc(100% - var(--sidebar) - 2.5rem));
  margin: 0 auto;
  min-height: 3.5rem;
  padding: 0.55rem 0.6rem 0.55rem 1rem;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--raised);
  box-shadow: 0 8px 30px rgb(0 0 0 / 0.18);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem 1.25rem;
  animation: bar-in 0.18s ease-out;

  @keyframes bar-in {
    from { opacity: 0; transform: translateY(0.5rem); }
  }

  @media ${GRID.MEDIA_TABLET} {
    left: 0;
    bottom: 1rem;
    width: calc(100% - 2rem);
  }

  @media (prefers-reduced-motion: reduce) { animation: none; }

  > :last-child:not(:first-child) {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.4rem;
  }
`;

const BarStatus = styled.div`
  min-width: 0;
  color: ${(p) => (p.$kind === "error" ? "var(--error)" : "inherit")};

  /* A saved change is confirmed with a dot of the brand green. */
  ${(p) =>
    p.$kind === "success" &&
    css`
      &::before {
        content: "";
        display: inline-block;
        width: 0.5rem;
        height: 0.5rem;
        margin-right: 0.6rem;
        border-radius: 50%;
        background: var(--green);
      }
    `}
`;

const SUCCESS_VISIBLE_MS = 5000;

/**
 * Floating bar for saving. Stays out of the way until there is something to do
 * (`message` plus buttons as children) or a result to report (`status`).
 * Success messages leave by themselves; errors stay.
 */
export function ActionBar({ status, message, children }) {
  const [dismissed, setDismissed] = useState(null);

  useEffect(() => {
    if (status?.kind !== "success") return;
    const timer = setTimeout(() => setDismissed(status), SUCCESS_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [status]);

  const result = status?.text && status !== dismissed ? status : null;
  if (!result && !message) return null;

  return (
    <Bar>
      <BarStatus $kind={result?.kind} role="status">{result?.text ?? message}</BarStatus>
      {children && <div>{children}</div>}
    </Bar>
  );
}
