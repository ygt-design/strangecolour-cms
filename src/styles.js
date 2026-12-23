import { createGlobalStyle } from "styled-components";
import citerneRegular from "./assets/fonts/Citerne-Regular.woff2";
import citerneMedium from "./assets/fonts/Citerne-Medium.woff2";
import citerneBold from "./assets/fonts/Citerne-Bold.woff2";

/**
 * Compact, quiet tool UI with the website's type (Citerne) and green. Anything you can press or
 * that holds content is a soft rounded panel; green marks what is active.
 */
const GlobalStyle = createGlobalStyle`
  @font-face {
    font-family: 'Citerne';
    src: url(${citerneRegular}) format('woff2');
    font-weight: 400;
    font-display: swap;
  }

  @font-face {
    font-family: 'Citerne';
    src: url(${citerneMedium}) format('woff2');
    font-weight: 500;
    font-display: swap;
  }

  @font-face {
    font-family: 'Citerne';
    src: url(${citerneBold}) format('woff2');
    font-weight: 700;
    font-display: swap;
  }

  :root {
    color-scheme: light;
    --green: rgb(0, 255, 0);
    --bg: #ffffff;
    --ink: #212121;
    --muted: #6b6b6b;
    --line: #eaeaea;
    --line-strong: #c4c4c4;
    --sidebar: 16rem;
    --sidebar-bg: #f7f7f7;
    --fill: #f7f7f7;
    --fill-hover: #efefef;
    --fill-active: #e8e8e8;
    --raised: #ffffff;
    --radius: 8px;
    --radius-small: 6px;
    --error: #c0261c;
  }

  [data-theme="dark"] {
    color-scheme: dark;
    --bg: #212121;
    --ink: #ececec;
    --muted: #ababab;
    --line: #3a3a3a;
    --line-strong: #5c5c5c;
    --sidebar-bg: #1b1b1b;
    --fill: #292929;
    --fill-hover: #2e2e2e;
    --fill-active: #333333;
    --raised: #2e2e2e;
    --error: #ff8078;
  }

  *, *::before, *::after {
    box-sizing: border-box;
  }

  /* Everything is sized in rem, so this sets the density of the whole CMS. */
  html { font-size: 90%; }

  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font-family: 'Citerne', system-ui, -apple-system, sans-serif;
    font-size: 1rem;
    line-height: 1.4;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  h1, h2, p, ul { margin: 0; }

  h1, h2, strong, b { font-weight: 500; }

  button, input, textarea, select {
    font: inherit;
    color: inherit;
  }

  a { color: inherit; }

  img { display: block; }

  :focus-visible {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }

  ::selection {
    background: var(--green);
    color: #000;
  }
`;

export default GlobalStyle;
