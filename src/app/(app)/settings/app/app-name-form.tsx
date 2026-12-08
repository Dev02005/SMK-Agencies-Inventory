"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { saveAppName } from "./actions";

/** The app name and short name, filled with the ones in use. Left empty, each goes back to its default. */
export function AppNameForm({ name: savedName, shortName: savedShort, defaultName, defaultShort }: { name: string; shortName: string; defaultName: string; defaultShort: string }) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(savedName);
  const [shortName, setShortName] = useState(savedShort);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const shownName = name.trim() || defaultName;
  const shownShort = shortName.trim() || defaultShort;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setProblem(null);
        startTransition(async () => {
          const result = await saveAppName({ name, shortName });
          if (!result.ok) return setProblem(result.problem);
          toast("App name saved");
          router.refresh();
        });
      }}
    >
      <Field label="App name" htmlFor={`${id}-name`} hint="Changing the firm name in Firm details does not change this.">
        <input id={`${id}-name`} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={defaultName} required />
      </Field>
      <Field label="Short name" htmlFor={`${id}-short`} hint="After each page title and under the installed app's icon. Up to 12 letters.">
        <input id={`${id}-short`} className={inputClass} value={shortName} onChange={(e) => setShortName(e.target.value)} maxLength={12} placeholder={defaultShort} />
      </Field>
      <div className="rounded-xl bg-card-subtle px-4 py-3 text-[13px] text-ink-secondary">
        <p>
          Browser tab: <span className="text-ink">Sales · {shownShort}</span>
        </p>
        <p>
          Sign-in page and sidebar: <span className="text-ink">{shownName}</span>
        </p>
      </div>
      {problem && (
        <p role="alert" className="text-[13px] text-danger">
          {problem}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save app name"}
        </Button>
      </div>
    </form>
  );
}
