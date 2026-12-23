import { useState } from "react";
import { buildAreNaChannelWebUrl, createSlashChannelForCurrent } from "../../arena";
import { ActionBar, Button, Field, ImagePicker, Input, Page, PageHeader, TextLink } from "../../ui";
import Form from "../../ui/Form.jsx";

const EMPTY = { title: "", subtitle: "" };

export default function CreateSlashChannel() {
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

  const isEmpty = !values.title.trim() && !values.subtitle.trim() && !thumbnail.length && !images.length;

  async function handleSubmit(e) {
    e.preventDefault();
    if (isEmpty || saving) return;
    setSaving(true);
    setStatus({ kind: "", text: "" });
    setCreatedUrl(null);
    try {
      const { channel } = await createSlashChannelForCurrent({
        ...values,
        thumbnailFile: thumbnail[0] ?? null,
        imageFiles: images,
      });
      setStatus({ kind: "success", text: "Entry submitted. It’s now on Current." });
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
        title="Submit a new entry"
        actions={<Button type="submit" form="new-entry" disabled={saving || isEmpty}>Submit entry</Button>}
      >
        Goes live on the Current page right away.
      </PageHeader>

      <Form id="new-entry" onSubmit={handleSubmit}>
        <div>
          <Field label="Title" htmlFor="title" hint="Shown under the picture, with // added for you. Leave it empty for no caption.">
            <Input id="title" value={values.title} onChange={set("title")} placeholder="26.11" />
          </Field>
          <Field label="Subtitle" htmlFor="subtitle" hint="Optional second line under the title.">
            <Input id="subtitle" value={values.subtitle} onChange={set("subtitle")} />
          </Field>
        </div>
        <div>
          <Field label="Main picture" htmlFor="thumbnail">
            <ImagePicker id="thumbnail" files={thumbnail} onChange={setThumbnail} />
          </Field>
          <Field label="More pictures" htmlFor="images" hint="Optional. Visitors click through these on the page.">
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
