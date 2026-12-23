import { useCallback, useEffect, useRef, useState } from "react";
import styled from "styled-components";
import {
  findChannelByTitle,
  fetchAllChannelContents,
  updateBlock,
  replaceImageBlock,
} from "../../arena";
import { ActionBar, Button, Field, Hint, ImagePicker, Page, PageHeader } from "../../ui";
import Form from "../../ui/Form.jsx";

const EditorWrap = styled.div`
  border: 1px solid transparent;
  border-radius: var(--radius);
  background: var(--fill);
  &:hover { background: var(--fill-hover); }
  &:focus-within { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
`;

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem;
  padding: 0.4rem 0.4rem 0;

  /* Formatting tools appear while you edit. */
  @media (hover: hover) {
    ${EditorWrap}:not(:focus-within) & { display: none; }
  }

  button {
    border: none;
    border-radius: var(--radius-small);
    background: none;
    padding: 0.2rem 0.5rem;
    font-size: 0.85rem;
    color: var(--muted);
    cursor: pointer;
  }

  button:hover { background: var(--fill-hover); color: var(--ink); }
`;

const Editor = styled.div`
  min-height: 6rem;
  max-height: 28rem;
  overflow-y: auto;
  padding: 0.7rem 0.85rem;
  outline: none;

  p { margin: 0 0 0.65em; }
  p:last-child { margin-bottom: 0; }
  ul, ol { margin: 0 0 0.65em; padding-left: 1.25em; }
`;

// ─── Helpers ────────────────────────────────────────────

function getImageUrl(block) {
  const img = block?.image;
  return img?.src ?? img?.display?.url ?? img?.original?.url ?? null;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function plainToHtml(text) {
  const value = String(text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!value) return "";
  return value
    .split(/\n\s*\n/)
    .map((paragraph) => `<p>${paragraph.split("\n").map(escapeHtml).join("<br>")}</p>`)
    .join("");
}

function normalizeEditorHtml(html) {
  const value = String(html ?? "").replace(/\u00a0/g, " ");
  if (!value.trim()) {
    // Preserve editor structure during input (e.g. paragraph breaks / blank lines)
    // instead of collapsing to empty and fighting the caret/Enter behavior.
    const hasStructuralBreaks = /<br\s*\/?>|<p>\s*<\/p>|<li>\s*<\/li>/i.test(value);
    return hasStructuralBreaks ? value : "";
  }
  return value;
}

function readBlockHtml(block) {
  if (!block || block.type !== "Text") return "";
  const plain = (block.content?.plain ?? "").trim();
  if (!plain && block.content?.html) return normalizeEditorHtml(block.content.html);
  const looksHtml = /<\/?[a-z][\s\S]*>/i.test(plain);
  return normalizeEditorHtml(looksHtml ? plain : plainToHtml(plain));
}

function runEditorCommand(editorRef, command, value, onChange) {
  const editor = editorRef.current;
  if (!editor) return;
  editor.focus();
  document.execCommand(command, false, value);
  onChange(normalizeEditorHtml(editor.innerHTML));
}

// ─── Rich text editor ───────────────────────────────────

function RichTextField({ field, value, onChange }) {
  const editorRef = useRef(null);

  useEffect(() => {
    const editor = editorRef.current;
    const normalized = normalizeEditorHtml(value);
    if (editor && normalizeEditorHtml(editor.innerHTML) !== normalized) {
      editor.innerHTML = normalized;
    }
  }, [value]);

  const commit = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    onChange(normalizeEditorHtml(editor.innerHTML));
  }, [onChange]);

  function addLink() {
    const raw = window.prompt("Enter URL");
    const href = raw?.trim();
    if (!href) return;
    runEditorCommand(editorRef, "createLink", href, onChange);
  }

  const run = (command) => () => runEditorCommand(editorRef, command, null, onChange);

  return (
    <Field label={field.label} hint={field.hint}>
      <EditorWrap>
        {/* Keep the text selection when a tool is pressed. */}
        <Toolbar onMouseDown={(e) => e.preventDefault()}>
          <button type="button" onClick={run("bold")}><b>Bold</b></button>
          <button type="button" onClick={run("italic")}><i>Italic</i></button>
          <button type="button" onClick={run("underline")}><u>Underline</u></button>
          <button type="button" onClick={run("insertUnorderedList")}>List</button>
          <button type="button" onClick={run("insertOrderedList")}>Numbered list</button>
          <button type="button" onClick={addLink}>Link</button>
        </Toolbar>
        <Editor
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-label={field.label}
          contentEditable
          suppressContentEditableWarning
          onInput={commit}
          onBlur={commit}
        />
      </EditorWrap>
    </Field>
  );
}

/** `key` is the block's title on Are.na. */
const TEXT_FIELDS = [
  { key: "Lead", label: "Opening statement" },
  { key: "Body", label: "About" },
  { key: "Scope", label: "Services" },
  { key: "Contact", label: "Contact" },
  { key: "Collaborators", label: "Collaborators, inspiration + thanks", hint: "One name per line." },
  { key: "Donations", label: "Donations", hint: "One organization per line." },
  { key: "Notes and Legal", label: "Notes and Legal" },
];

// ─── Component ──────────────────────────────────────────

export default function EditOurPractice() {
  const [loading, setLoading] = useState(true);
  const [channelId, setChannelId] = useState(null);
  const [blocks, setBlocks] = useState({});
  const [htmls, setHtmls] = useState({});
  const [originalHtmls, setOriginalHtmls] = useState({});
  const [imageFiles, setImageFiles] = useState([]);
  const [bgImageFiles, setBgImageFiles] = useState([]);
  const [imageCurrentUrl, setImageCurrentUrl] = useState(null);
  const [bgImageCurrentUrl, setBgImageCurrentUrl] = useState(null);
  const [status, setStatus] = useState({ kind: "", text: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const channel = await findChannelByTitle("Page / Our Practice");
      if (!channel) {
        if (!cancelled) {
          setStatus({ kind: "error", text: "Could not find 'Page / Our Practice' channel." });
          setLoading(false);
        }
        return;
      }

      const contents = await fetchAllChannelContents(channel.slug);
      if (cancelled) return;

      setChannelId(channel.id);
      const blockMap = {};
      const htmlMap = {};

      for (const block of contents) {
        const title = block.title;
        if (!title) continue;
        blockMap[title] = block;
        if (block.type === "Text") {
          htmlMap[title] = readBlockHtml(block);
        }
      }

      setBlocks(blockMap);
      setHtmls(htmlMap);
      setOriginalHtmls(htmlMap);
      setImageCurrentUrl(getImageUrl(blockMap.Image));
      setBgImageCurrentUrl(getImageUrl(blockMap["bg-Image"]));
      setLoading(false);
    }

    load().catch((err) => {
      if (!cancelled) {
        setStatus({ kind: "error", text: err?.message ?? "Failed to load content." });
        setLoading(false);
      }
    });

    return () => { cancelled = true; };
  }, []);

  function handleHtmlChange(key, value) {
    const next = normalizeEditorHtml(value);
    // The editor also reports on blur; only a real edit clears the last message.
    if (next !== htmls[key]) setStatus({ kind: "", text: "" });
    setHtmls((prev) => ({ ...prev, [key]: next }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ kind: "", text: "" });

    if (!channelId) {
      setStatus({ kind: "error", text: "Cannot save: missing Page / Our Practice channel id." });
      return;
    }

    const [imageFile] = imageFiles;
    const [bgImageFile] = bgImageFiles;
    setIsSubmitting(true);
    try {
      const changedHtml = {};

      for (const field of TEXT_FIELDS) {
        const block = blocks[field.key];
        if (!block) continue;
        const current = normalizeEditorHtml(htmls[field.key] ?? "");
        const original = normalizeEditorHtml(originalHtmls[field.key] ?? "");
        if (current !== original) {
          await updateBlock(block.id, { content: current });
          changedHtml[field.key] = current;
        }
      }

      if (imageFile) {
        if (!blocks.Image) throw new Error('Missing "Image" block in Page / Our Practice.');
        const newBlock = await replaceImageBlock(
          channelId, blocks.Image.id, imageFile, "Image", blocks.Image.connection?.id,
        );
        setBlocks((prev) => ({ ...prev, Image: newBlock }));
        setImageCurrentUrl(getImageUrl(newBlock));
        setImageFiles([]);
      }

      if (bgImageFile) {
        if (!blocks["bg-Image"]) throw new Error('Missing "bg-Image" block in Page / Our Practice.');
        const newBlock = await replaceImageBlock(
          channelId, blocks["bg-Image"].id, bgImageFile, "bg-Image", blocks["bg-Image"].connection?.id,
        );
        setBlocks((prev) => ({ ...prev, "bg-Image": newBlock }));
        setBgImageCurrentUrl(getImageUrl(newBlock));
        setBgImageFiles([]);
      }

      if (Object.keys(changedHtml).length > 0) {
        setOriginalHtmls((prev) => ({ ...prev, ...changedHtml }));
      }

      setStatus({ kind: "success", text: "Our Practice updated." });
    } catch (err) {
      setStatus({
        kind: "error",
        text: err?.message ?? "Something went wrong. Some changes may have saved - check Are.na.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasChanges =
    imageFiles.length > 0 ||
    bgImageFiles.length > 0 ||
    TEXT_FIELDS.some(({ key }) => (htmls[key] ?? "") !== (originalHtmls[key] ?? ""));

  return (
    <Page>
      <PageHeader title="Our practice" />

      {loading ? (
        <Hint>Loading the page…</Hint>
      ) : (
        <Form id="our-practice" onSubmit={handleSubmit}>
          <div>
            {TEXT_FIELDS.map((field) =>
              blocks[field.key] ? (
                <RichTextField
                  key={field.key}
                  field={field}
                  value={htmls[field.key] ?? ""}
                  onChange={(value) => handleHtmlChange(field.key, value)}
                />
              ) : (
                <Field key={field.key} label={field.label}>
                  <Hint>
                    Not set up yet, so the site shows its built-in text. To edit it here,
                    add a text block titled “{field.key}” to Page / Our Practice on Are.na.
                  </Hint>
                </Field>
              ),
            )}
          </div>
          <div>
            <Field label="Photo" htmlFor="photo">
              <ImagePicker id="photo" files={imageFiles} onChange={setImageFiles} currentUrl={imageCurrentUrl} />
            </Field>
            <Field label="Photo on hover" htmlFor="photo-hover" hint="Appears when visitors point at the photo. Can be a GIF.">
              <ImagePicker id="photo-hover" files={bgImageFiles} onChange={setBgImageFiles} currentUrl={bgImageCurrentUrl} />
            </Field>
          </div>
        </Form>
      )}

      <ActionBar status={status} message={isSubmitting ? "Saving… keep this page open." : hasChanges && "Unsaved changes"}>
        {!isSubmitting && hasChanges && (
          <>
            <Button
              $secondary
              onClick={() => { setHtmls(originalHtmls); setImageFiles([]); setBgImageFiles([]); }}
            >
              Discard
            </Button>
            <Button type="submit" form="our-practice">Save</Button>
          </>
        )}
      </ActionBar>
    </Page>
  );
}
