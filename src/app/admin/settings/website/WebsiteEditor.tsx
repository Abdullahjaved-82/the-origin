"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { policyTitles, resolveSections, type EditorData, type FieldValues } from "@/lib/website";
import { Order, Photo } from "./Controls";
import { panels } from "./fields";
import { saveWebsite } from "./actions";

function initial(data: EditorData) {
  const values: Record<string, FieldValues> = { ...resolveSections(data.sections, data.products) };
  for (const [key, title] of Object.entries(policyTitles)) {
    const policy = data.sections[key];
    values[key] = policy?.body || data.revisions[key] ? policy : { title, body: "", published: false };
  }
  return values;
}

function Preview({ name, value }: { name: string; value: FieldValues }) {
  const v = value as Record<string, string>;
  if (value.enabled === false) return <p className="cms-preview">Hidden on the storefront</p>;
  if (name === "announcement")
    return (
      <div className="store-notice wrap-anywhere">
        {v.text} <u>{v.label}</u>
      </div>
    );
  if (!v.title && name !== "footer") return null;
  return (
    <div className="cms-preview">
      {v.kicker && <small>{v.kicker}</small>}
      {v.title && (
        <h3>
          {v.title} <em>{v.emphasis}</em>
        </h3>
      )}
      <p>{v.body || v.description || v.paragraphs || v.intro}</p>
      {v.philosophy && <em>{v.philosophy}</em>}
      <strong>{v.primary || v.label || v.copyright}</strong>
    </div>
  );
}

function protectDrafts(active: boolean) {
  if (!active) return;
  const unload = (event: BeforeUnloadEvent) => {
    event.preventDefault();
    event.returnValue = true;
  };
  const leave = (event: Event) => {
    if (
      event.target instanceof Element &&
      event.target.closest("a[href],aside form") &&
      !window.confirm("Leave website settings and lose your unsaved changes?")
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  window.addEventListener("beforeunload", unload);
  document.addEventListener("click", leave, true);
  return () => {
    window.removeEventListener("beforeunload", unload);
    document.removeEventListener("click", leave, true);
  };
}

export function WebsiteEditor({ data }: { data: EditorData }) {
  const options = panels(data.categories);
  const [name, select] = useState("announcement");
  const [saved, setSaved] = useState(() => initial(data));
  const [drafts, setDrafts] = useState(saved);
  const [revisions, setRevisions] = useState(data.revisions);
  const [dates, setDates] = useState(data.dates);
  const [assets, setAssets] = useState(data.assets);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [success, setSuccess] = useState(false);
  const lock = useRef(false);
  const busy = saving || uploading;
  const panel = options.find((p) => p.name === name)!;
  const draft = drafts[name];
  const dirty = (section: string) => JSON.stringify(drafts[section]) !== JSON.stringify(saved[section]);
  const unsaved = options.some((p) => dirty(p.name)) || busy;
  useEffect(() => protectDrafts(unsaved), [unsaved]);
  function resetMessages() {
    setNotice("");
    setErrors({});
    setSuccess(false);
  }
  function change(key: string, value: string | string[] | boolean) {
    resetMessages();
    setDrafts((prev) => ({ ...prev, [name]: { ...prev[name], [key]: value } }));
  }
  function discard() {
    if (!confirm("Discard all unsaved changes in " + panel.label + "?")) return;
    setDrafts({ ...drafts, [name]: saved[name] });
    document
      .querySelectorAll<HTMLInputElement>(".cms input[type=tel]")
      .forEach((input) => input.setCustomValidity(""));
    resetMessages();
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current || busy || !dirty(name)) return;
    if (draft.published && !saved[name].published && !confirm("Publish this policy for all visitors?"))
      return;
    lock.current = true;
    setSaving(true);
    resetMessages();
    try {
      const result = await saveWebsite(name, revisions[name] ?? "", draft);
      if (!result.ok) {
        setNotice(result.message);
        setErrors(result.fields ?? {});
        const field = Object.keys(result.fields ?? {})[0];
        if (field) requestAnimationFrame(() => document.getElementById("website-" + field)?.focus());
        return;
      }
      const { value, revision, updatedAt } = result.data.data;
      setSaved({ ...saved, [name]: value });
      setDrafts({ ...drafts, [name]: value });
      setRevisions({ ...revisions, [name]: revision });
      if (updatedAt) setDates({ ...dates, [name]: updatedAt });
      setSuccess(true);
      setNotice("Changes saved.");
    } catch {
      setNotice("Couldn’t save your changes. Check your connection and try again.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  function choose(next: string) {
    select(next);
    document.querySelector(".cms")?.scrollIntoView({ block: "start" });
    resetMessages();
  }
  const itemLabel = (key: string, label: string) => label + (dirty(key) ? " •" : "");
  return (
    <div className="cms">
      <nav aria-label="Website sections">
        {options.map((p) => (
          <button
            type="button"
            disabled={busy}
            key={p.name}
            aria-current={name === p.name ? "true" : undefined}
            onClick={() => choose(p.name)}
          >
            {itemLabel(p.name, p.label)}
          </button>
        ))}
      </nav>
      <label className="cms-picker">
        Edit section
        <select value={name} disabled={busy} onChange={(e) => choose(e.target.value)}>
          {options.map((p) => (
            <option key={p.name} value={p.name}>
              {itemLabel(p.name, p.label)}
            </option>
          ))}
        </select>
      </label>
      <form key={name} onSubmit={save}>
        <header>
          <h2>{panel.label}</h2>
          <p>{panel.hint}</p>
          {dates[name] && (
            <small>
              {saved[name].published ? "Published" : "Draft"} · Last updated{" "}
              {new Date(dates[name]).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} PKT
            </small>
          )}
        </header>
        <fieldset disabled={saving}>
          {panel.fields.map((f) => {
            const key = f.key;
            const value = draft[key];
            const id = "website-" + key;
            const props = {
              id,
              value: String(value ?? ""),
              required: f.required,
              maxLength: f.limit,
              "aria-invalid": !!errors[key],
              "aria-describedby": id + "-help",
              onChange: (e: { target: { value: string } }) => change(key, e.target.value),
            };
            const group = f.kind === "order" || f.kind === "photo";
            return (
              <div className="cms-field" key={key}>
                {f.kind === "toggle" ? (
                  <label className="cms-toggle">
                    <input
                      type="checkbox"
                      checked={!!value}
                      onChange={(e) => change(key, e.target.checked)}
                    />
                    {f.label}
                  </label>
                ) : (
                  <>
                    {group ? (
                      <span>{f.label}</span>
                    ) : (
                      <label htmlFor={id}>
                        {f.label}
                        {f.required ? " *" : ""}
                      </label>
                    )}
                    {f.kind === "photo" ? (
                      <Photo
                        field={f}
                        src={assets[String(value)]}
                        busy={busy}
                        setBusy={setUploading}
                        change={(id, url) => {
                          if (id) setAssets((a) => ({ ...a, [id]: url }));
                          change(key, id);
                        }}
                      />
                    ) : f.kind === "order" ? (
                      <Order
                        items={value as string[]}
                        choices={
                          key === "products"
                            ? data.products
                            : data.categories.map((c) => ({ ...c, id: c.slug }))
                        }
                        products={key === "products"}
                        onChange={(v) => change(key, v)}
                      />
                    ) : f.kind === "product" ? (
                      <select {...props}>
                        <option value="">No linked product</option>
                        {value && !data.products.some((p) => p.id === value) && (
                          <option value={String(value)}>No longer published</option>
                        )}
                        {data.products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    ) : f.kind === "area" ? (
                      <textarea {...props} rows={key === "body" ? 12 : 4} />
                    ) : (
                      <input
                        {...props}
                        type={f.kind}
                        pattern={f.kind === "tel" ? "\\+?[0-9 \\(\\)\\-]+" : undefined}
                        onInput={(e) => {
                          const el = e.currentTarget;
                          el.setCustomValidity(
                            el.type === "tel" &&
                              el.value &&
                              !/^(?:0\d{9,10}|\+?[1-9]\d{7,14})$/.test(el.value.replace(/[ ()-]/g, ""))
                              ? "Enter a valid local or international phone number."
                              : "",
                          );
                        }}
                      />
                    )}
                  </>
                )}
                <div id={id + "-help"}>
                  {errors[key] && <p role="alert">{errors[key]}</p>}
                  {f.limit && (
                    <small>
                      {f.hint} {String(value ?? "").length}/{f.limit}
                    </small>
                  )}
                </div>
              </div>
            );
          })}
        </fieldset>
        {!["contact", "social"].includes(name) && (
          <section className="cms-proof">
            <small>Live preview</small>
            <Preview name={name} value={draft} />
          </section>
        )}
        <div className="cms-actions">
          <p role={success || !notice ? "status" : "alert"}>
            {notice ||
              (uploading ? "Uploading photo…" : dirty(name) ? "Unsaved changes" : "All changes saved")}
          </p>
          <button type="button" disabled={busy || !dirty(name)} onClick={discard}>
            Discard
          </button>
          <button type="submit" disabled={busy || !dirty(name)}>
            {saving ? "Saving…" : draft.published ? "Save and publish" : "Save changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
