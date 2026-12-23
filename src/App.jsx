import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import styled from "styled-components";
import GlobalStyle from "./styles.js";
import GridOverlay from "./components/GridOverlay.jsx";
import CmsLayout from "./layouts/CmsLayout.jsx";
import Dashboard from "./pages/Dashboard/Dashboard.jsx";
import CreateSlashChannel from "./pages/CreateSlashChannel/CreateSlashChannel.jsx";
import CreateProjectChannel from "./pages/CreateProjectChannel/CreateProjectChannel.jsx";
import EditOurPractice from "./pages/EditOurPractice/EditOurPractice.jsx";
import ReorderCurrent from "./pages/ReorderCurrent/ReorderCurrent.jsx";
import EditCurrentLayout from "./pages/EditCurrentLayout/EditCurrentLayout.jsx";
import EditLoading from "./pages/EditLoading/EditLoading.jsx";
import PastOrder from "./pages/PastOrder/PastOrder.jsx";
import ManageProjects from "./pages/ManageProjects/ManageProjects.jsx";
import { getArenaToken, setArenaToken } from "./arena";
import { Button, Hint, Input, Notice } from "./ui";

// ─── Sign-in screen ─────────────────────────────────────

const SignInPage = styled.main`
  min-height: 100vh;
  display: grid;
  align-content: center;
  gap: 1rem;
  max-width: 28rem;
  margin: 0 auto;
  padding: 2rem 20px;

  h1 {
    font-size: 2rem;
    line-height: 1.2;
    letter-spacing: -0.01em;
  }

  h1::before {
    content: "";
    display: block;
    width: 1.5rem;
    height: 1.5rem;
    margin-bottom: 1.25rem;
    background: var(--green);
  }

  form {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  input { flex: 1 1 16rem; }
`;

function SignIn({ onAuthenticated }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;

    setChecking(true);
    setError("");

    try {
      const res = await fetch("https://api.are.na/v3/me", {
        headers: { Authorization: `Bearer ${trimmed}` },
      });
      if (!res.ok) {
        setError("Are.na didn’t accept that token. Check it and try again.");
        setChecking(false);
        return;
      }
    } catch {
      setError("Couldn’t reach Are.na. Check your connection and try again.");
      setChecking(false);
      return;
    }

    setArenaToken(trimmed);
    onAuthenticated();
  };

  return (
    <SignInPage>
      <h1>Strange Colour</h1>
      <Hint>
        Paste your Are.na token to edit the site. It’s saved in this browser, so
        you only do this once.
      </Hint>
      <form onSubmit={handleSubmit}>
        <Input
          type="password"
          aria-label="Are.na token"
          placeholder="Are.na token"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <Button type="submit" disabled={!value.trim() || checking}>
          {checking ? "Checking…" : "Sign in"}
        </Button>
      </form>
      <Notice status={{ kind: "error", text: error }} />
    </SignInPage>
  );
}

// ─── App ────────────────────────────────────────────────

function App() {
  const [hasToken, setHasToken] = useState(() => !!getArenaToken());

  return (
    <>
      <GlobalStyle />
      {import.meta.env.DEV && <GridOverlay />}
      {hasToken ? (
        <BrowserRouter>
          <Routes>
            <Route element={<CmsLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="current/new" element={<CreateSlashChannel />} />
              <Route path="current/reorder" element={<ReorderCurrent />} />
              <Route path="current/layout" element={<EditCurrentLayout />} />
              <Route path="loading/edit" element={<EditLoading />} />
              <Route path="project/past-order" element={<PastOrder />} />
              <Route path="project/manage" element={<ManageProjects />} />
              <Route
                path="project/new"
                element={<CreateProjectChannel />}
              />
              <Route
                path="our-practice/edit"
                element={<EditOurPractice />}
              />
            </Route>
          </Routes>
        </BrowserRouter>
      ) : (
        <SignIn onAuthenticated={() => setHasToken(true)} />
      )}
    </>
  );
}

export default App;
