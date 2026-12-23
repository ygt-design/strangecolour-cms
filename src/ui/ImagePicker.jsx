import { useMemo, useRef } from "react";
import styled from "styled-components";
import { Hint, TextButton, Thumb } from "./components.jsx";
import useImageDrop from "./useImageDrop.js";
import useObjectUrls from "./useObjectUrls.js";

const Zone = styled.button`
  width: 100%;
  border: 1px dashed ${(p) => (p.$isDragging ? "var(--ink)" : "var(--line-strong)")};
  border-radius: var(--radius);
  background: ${(p) => (p.$isDragging ? "var(--green)" : "transparent")};
  color: ${(p) => (p.$isDragging ? "#000" : "inherit")};
  padding: 1.25rem 1rem;
  text-align: left;
  cursor: pointer;

  &:hover { border-color: var(--muted); background: var(--fill); }
  &:disabled { opacity: 0.5; cursor: default; }
  u { text-underline-offset: 0.2em; }
`;

const Previews = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr));
  gap: 1rem;
`;

const Preview = styled.div`
  display: grid;
  gap: 0.35rem;
  justify-items: start;
  > :first-child { width: 100%; }
`;

const fileKey = (file) => `${file.name}-${file.size}-${file.lastModified}`;

/**
 * Choose images by browsing, dropping or pasting.
 *
 * `files` is always an array. With `multiple`, new files are added to it
 * (skipping duplicates); otherwise the new file replaces the old one.
 * `currentUrl` shows what is on the site now, until a file is chosen.
 */
export default function ImagePicker({ id, files, onChange, multiple = false, currentUrl }) {
  const inputRef = useRef(null);
  const urls = useObjectUrls(files);

  function add(incoming) {
    if (!incoming.length) return;
    if (!multiple) {
      onChange([incoming[0]]);
      return;
    }
    const seen = new Set(files.map(fileKey));
    onChange([...files, ...incoming.filter((file) => !seen.has(fileKey(file)))]);
  }

  const { isDragging, dropProps } = useImageDrop(add);

  const previews = useMemo(
    () => files.map((file, i) => ({ key: fileKey(file), url: urls[i], name: file.name })),
    [files, urls],
  );

  return (
    <>
      {previews.length > 0 ? (
        <Previews>
          {previews.map(({ key, url, name }, i) => (
            <Preview key={key}>
              <Thumb src={url} alt={name} contain />
              <TextButton onClick={() => onChange(files.filter((_, j) => j !== i))}>
                {currentUrl ? "Keep current" : "Remove"}
              </TextButton>
            </Preview>
          ))}
        </Previews>
      ) : (
        currentUrl && (
          <Previews>
            <Preview>
              <Thumb src={currentUrl} alt="Current image" contain />
              <Hint>On the site now</Hint>
            </Preview>
          </Previews>
        )
      )}
      <Zone
        type="button"
        id={id}
        $isDragging={isDragging}
        onClick={() => inputRef.current.click()}
        {...dropProps}
      >
        {multiple ? "Drop images here" : files.length || currentUrl ? "Drop a new image here" : "Drop an image here"}, or{" "}
        <u>choose from your computer</u>
      </Zone>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        hidden
        onChange={(e) => {
          add(Array.from(e.target.files ?? []).filter((file) => file.type.startsWith("image/")));
          e.target.value = "";
        }}
      />
    </>
  );
}
