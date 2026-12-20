"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { AttachFiles } from "@/components/forms/attach-files";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import type { Attachment, VaultDocument } from "@/lib/data/types";
import { saveDocument } from "../records-actions";

const kinds = ["Agreement", "Property paper", "Vehicle RC", "ID proof", "Bill or receipt", "Certificate", "Bank paper", "Other"];

/** Add document (or Edit, with `doc`): what it is, its type, the file, and the day it expires if it does. */
export function DocumentForm({ doc, onClose, usedKinds = [] }: { doc?: VaultDocument; onClose?: () => void; usedKinds?: string[] }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(Boolean(doc));
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(doc?.title ?? "");
  const [kind, setKind] = useState(doc?.kind ?? "");
  const [file, setFile] = useState<Attachment[]>(doc?.file ? [doc.file] : []);
  const [expires, setExpires] = useState(doc?.expires ?? "");
  const [note, setNote] = useState(doc?.note ?? "");
  const missing = title.trim().length < 2 ? "Enter what the document is." : file.length === 0 ? "Add the file: a PDF or a photo." : null;

  function close() {
    setOpen(false);
    onClose?.();
  }

  function save() {
    if (missing || pending) return;
    startTransition(async () => {
      const result = await saveDocument({ id: doc?.id, title, kind, file: file[0], expires: expires || undefined, note });
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      toast(doc ? `${title.trim()} saved` : `${title.trim()} added`);
      if (!doc) {
        setTitle("");
        setKind("");
        setFile([]);
        setExpires("");
        setNote("");
      }
      close();
      router.refresh();
    });
  }

  if (!open)
    return (
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setOpen(true)}>
          <Plus size={18} strokeWidth={2.25} aria-hidden /> Add document
        </Button>
      </div>
    );

  return (
    <form
      className="surface mb-5 space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <h2 className="text-[17px] font-semibold tracking-[-0.3px] text-ink">{doc ? `Edit ${doc.title}` : "Add document"}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What it is" htmlFor={`${id}-title`}>
          <input id={`${id}-title`} className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Shop rent agreement, Aadhaar card…" autoFocus />
        </Field>
        <Field label="Type" htmlFor={`${id}-kind`} hint="Pick one or type your own">
          <input id={`${id}-kind`} list={`${id}-kinds`} className={inputClass} value={kind} onChange={(e) => setKind(e.target.value)} maxLength={40} placeholder="Agreement" />
          <datalist id={`${id}-kinds`}>
            {[...new Set([...usedKinds, ...kinds])].map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
        </Field>
      </div>
      <AttachFiles label="File" hint="A PDF or photo, up to 4 MB. Replace it any time with Edit." value={file} onChange={setFile} max={1} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Expires on" htmlFor={`${id}-exp`} hint="Optional: a reminder chip shows 3 months before">
          <DatePicker id={`${id}-exp`} label="Expires on" value={expires} onChange={setExpires} clearable />
        </Field>
        <Field label="Note" htmlFor={`${id}-note`} hint="Optional">
          <input id={`${id}-note`} className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Original kept in the locker…" />
        </Field>
      </div>
      {missing && <p className="text-[13px] text-ink-secondary">{missing}</p>}
      <div className="flex justify-end gap-2">
        <Button variant="plain" onClick={close}>
          Cancel
        </Button>
        <Button type="submit" disabled={Boolean(missing) || pending}>
          {pending ? "Saving…" : doc ? "Save changes" : "Save"}
        </Button>
      </div>
    </form>
  );
}

/** Edit, opened by ?edit=<id> from a row's pencil; closing goes back to the plain list. */
export function EditDocument({ doc, usedKinds }: { doc: VaultDocument; usedKinds: string[] }) {
  const router = useRouter();
  return <DocumentForm key={doc.id} doc={doc} usedKinds={usedKinds} onClose={() => router.replace("/personal/documents", { scroll: false })} />;
}
