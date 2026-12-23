import { useState } from "react";
import { buildAreNaChannelWebUrl, createProjectChannel } from "../../arena";
import { ActionBar, Button, Field, ImagePicker, Input, Page, PageHeader, Select, TextLink } from "../../ui";
import { SECTORS } from "../../sectors.js";
import Form from "../../ui/Form.jsx";

const TEXT_FIELDS = [
  { key: "client", label: "Client", placeholder: "City of Mississauga" },
  { key: "size", label: "Size", placeholder: "25,000", hint: "Square feet. Add “m²” if it’s metric and the site converts it." },
  { key: "scope", label: "Scope", placeholder: "Signage and wayfinding" },
  { key: "architect", label: "Architect" },
  { key: "year", label: "Year", placeholder: "2026" },
];

const EMPTY = { name: "", client: "", size: "", scope: "", architect: "", year: "", sector: "" };

export default function CreateProjectChannel() {
  const [values, setValues] = useState(EMPTY);
  const [thumbnail, setThumbnail] = useState([]);
  const [images, setImages] = useState([]);
  const [status, setStatus] = useState({ kind: "", text: "" });
  const [createdUrl, setCreatedUrl] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => {
    setValues((prev) => ({ ...prev, [key]: e.target.value }));
    setStatus({ kind: "", text: "" });
  };

  const canSubmit = Boolean(values.name.trim()) && !saving;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    setStatus({ kind: "", text: "" });
    setCreatedUrl(null);
    try {
      const { channel } = await createProjectChannel({
        ...values,
        thumbnailFile: thumbnail[0] ?? null,
        imageFiles: images,
      });
      setStatus({ kind: "success", text: `“${values.name.trim()}” submitted. It’s now on Past and Project List.` });
      setCreatedUrl(buildAreNaChannelWebUrl(channel));
      setValues(EMPTY);
      setThumbnail([]);
      setImages([]);
    } catch (err) {
      setStatus({
        kind: "error",
        text: err?.nothingSaved
          ? "The pictures didn’t upload, so nothing was submitted. Try again."
          : `${err?.message ?? "Something went wrong."} Part of it may have saved: check Are.na before trying again.`,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Page>
      <PageHeader
        title="Submit a new project"
        actions={<Button type="submit" form="new-project" disabled={!canSubmit}>Submit project</Button>}
      >
        Goes live on Past and Project List right away.
      </PageHeader>

      <Form id="new-project" onSubmit={handleSubmit}>
        <div>
          <Field label="Project name" htmlFor="name">
            <Input id="name" required value={values.name} onChange={set("name")} placeholder="Limberlost Place" />
          </Field>
          <Field label="Sector" htmlFor="sector">
            <Select id="sector" value={values.sector} onChange={set("sector")}>
              <option value="">Not set</option>
              {SECTORS.map((sector) => <option key={sector}>{sector}</option>)}
            </Select>
          </Field>
          {TEXT_FIELDS.map(({ key, label, placeholder, hint }) => (
            <Field key={key} label={label} htmlFor={key} hint={hint}>
              <Input id={key} value={values[key]} onChange={set(key)} placeholder={placeholder} />
            </Field>
          ))}
        </div>
        <div>
          <Field label="Main picture" htmlFor="thumbnail" hint="Optional. First in the Past slideshow, and the preview on Project List. Projects without pictures still show in the list.">
            <ImagePicker id="thumbnail" files={thumbnail} onChange={setThumbnail} />
          </Field>
          <Field label="More pictures" htmlFor="images" hint="Optional. These follow the main picture on Past.">
            <ImagePicker id="images" multiple files={images} onChange={setImages} />
          </Field>
        </div>
      </Form>

      <ActionBar status={status} message={saving && "Submitting… keep this page open."}>
        {createdUrl && (
          <TextLink href={createdUrl} target="_blank" rel="noopener noreferrer">View on Are.na ↗</TextLink>
        )}
      </ActionBar>
    </Page>
  );
}
