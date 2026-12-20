"use client";

import { BellRing, Check, ChevronDown, NotebookPen, Trash2 } from "lucide-react";
import { useEffect, useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Field, inputClass } from "@/components/ui/field";
import { TimeSelect } from "@/components/ui/time-select";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { QuickNote } from "@/lib/data";
import { NOTES_CHANGE_EVENT, notifyNotesChanged } from "@/lib/notes-events";
import { deleteQuickNote, markQuickNoteDone, saveQuickNote } from "../../quick-note-actions";
import { confirmRemove } from "@/lib/confirm";

// India time on the server and in the browser alike, so the page reads the same before and after it loads.
const TZ = "Asia/Kolkata";
const dayTime = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const dayOnly = new Intl.DateTimeFormat("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });
const indiaDay = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: TZ });
const indiaTime = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
/** "2026-12-21" + "09:00" in India time, as an instant. */
const fromIndia = (day: string, time: string) => Date.parse(`${day}T${time}:00+05:30`);

/** Quick picks: in an hour, this evening (while it's still ahead), tomorrow morning. */
function picks(now: number) {
  const today = indiaDay(now);
  const inHour = now + 3_600_000;
  const evening = fromIndia(today, "18:00");
  const tomorrow = indiaDay(now + 86_400_000);
  return [
    { label: "In 1 hour", day: indiaDay(inHour), time: indiaTime(Math.ceil(inHour / 900_000) * 900_000) },
    ...(evening - now > 3_600_000 ? [{ label: "This evening, 6 pm", day: today, time: "18:00" }] : []),
    { label: "Tomorrow, 9 am", day: tomorrow, time: "09:00" },
  ];
}

/**
 * Personal › Notes & reminders, as two lists: Notes (things to remember, no time) and Reminders (each with its day and
 * time, soonest first, red once due). Ticked-off ones move to Done. They are the same saved notes as the floating notes
 * button, so a change here shows there at once, and the other way round.
 */
export function PersonalNotes({ initial, nowMs }: { initial: QuickNote[]; nowMs: number }) {
  const toast = useToast();
  const [notes, setNotesState] = useState<QuickNote[]>(initial);
  const [now, setNow] = useState(nowMs);
  const [showDone, setShowDone] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const onExternal = (e: Event) => {
      const detail = (e as CustomEvent<QuickNote[]>).detail;
      if (Array.isArray(detail)) setNotesState(detail);
    };
    window.addEventListener(NOTES_CHANGE_EVENT, onExternal);
    // A reminder turns red ("Due") as its time passes with the page open.
    const tick = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      window.removeEventListener(NOTES_CHANGE_EVENT, onExternal);
      window.clearInterval(tick);
    };
  }, []);

  function setNotes(next: QuickNote[]) {
    setNotesState(next);
    notifyNotesChanged(next);
  }

  function add(text: string, remindAt?: string, done?: () => void) {
    startTransition(async () => {
      const result = await saveQuickNote(text, remindAt);
      if (!result.ok) {
        toast(result.problem, "error");
        return;
      }
      setNotes([result.note, ...notes]);
      toast(remindAt ? `Reminder set for ${dayTime.format(Date.parse(remindAt))}` : "Note saved");
      done?.();
    });
  }

  function setDone(n: QuickNote, value: boolean) {
    startTransition(async () => {
      if (!(await markQuickNoteDone(n.id, value))) {
        toast("That note was already deleted.", "error");
        return;
      }
      setNotes(notes.map((x) => (x.id === n.id ? { ...x, done: value } : x)));
      toast(value ? "Moved to Done" : "Back on the list");
    });
  }

  function remove(n: QuickNote) {
    if (!confirmRemove("this", true)) return;
    startTransition(async () => {
      if (!(await deleteQuickNote(n.id))) {
        toast("Couldn't delete it.", "error");
        return;
      }
      setNotes(notes.filter((x) => x.id !== n.id));
      toast("Deleted");
    });
  }

  const open = notes.filter((n) => !n.done);
  const plain = open.filter((n) => !n.remindAt).sort((a, b) => b.at.localeCompare(a.at));
  const reminders = open.filter((n) => n.remindAt).sort((a, b) => a.remindAt!.localeCompare(b.remindAt!));
  const done = notes.filter((n) => n.done).sort((a, b) => b.at.localeCompare(a.at));
  const due = reminders.filter((n) => Date.parse(n.remindAt!) <= now).length;

  return (
    <div className="space-y-4">
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="surface p-5">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.3px] text-ink">
            <NotebookPen size={18} strokeWidth={1.9} className="text-accent" aria-hidden /> Notes
            <span className="font-normal tabular-nums text-ink-secondary">{plain.length}</span>
          </h2>
          <AddNote pending={pending} onAdd={(text, reset) => add(text, undefined, reset)} />
          <List
            items={plain}
            empty="No notes yet. Write one above."
            pending={pending}
            onDone={(n) => setDone(n, true)}
            onDelete={remove}
            meta={(n) => <span className="text-[12px] text-ink-tertiary">Written {dayTime.format(Date.parse(n.at))}</span>}
          />
        </section>

        <section className="surface p-5">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold tracking-[-0.3px] text-ink">
            <BellRing size={18} strokeWidth={1.9} className="text-accent" aria-hidden /> Reminders
            <span className="font-normal tabular-nums text-ink-secondary">{reminders.length}</span>
            {due > 0 && <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[12px] font-semibold text-danger">{due} due</span>}
          </h2>
          <AddReminder pending={pending} now={now} onAdd={(text, at, reset) => add(text, at, reset)} />
          <List
            items={reminders}
            empty="No reminders. Set one above: it pops up at that time and waits on the bell."
            pending={pending}
            onDone={(n) => setDone(n, true)}
            onDelete={remove}
            meta={(n) => {
              const at = Date.parse(n.remindAt!);
              const late = at <= now;
              return (
                <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium", late ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent")}>
                  <BellRing size={12} strokeWidth={2} aria-hidden />
                  {late ? "Due " : ""}
                  {dayTime.format(at)}
                </span>
              );
            }}
          />
        </section>
      </div>

      <section className="surface p-5">
        <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="flex w-full cursor-pointer items-center gap-2 text-left">
          <ChevronDown size={18} strokeWidth={2} className={cn("text-ink-secondary transition-transform", !showDone && "-rotate-90")} aria-hidden />
          <span className="text-[17px] font-semibold tracking-[-0.3px] text-ink">Done</span>
          <span className="tabular-nums text-ink-secondary">{done.length}</span>
        </button>
        {showDone && (
          <List
            items={done}
            empty="Nothing ticked off yet."
            pending={pending}
            doneList
            onDone={(n) => setDone(n, false)}
            onDelete={remove}
            meta={(n) => (
              <span className="text-[12px] text-ink-tertiary">
                {n.remindAt ? `Reminder ${dayTime.format(Date.parse(n.remindAt))}` : `Written ${dayOnly.format(Date.parse(n.at))}`}
              </span>
            )}
          />
        )}
      </section>
    </div>
  );
}

function AddNote({ pending, onAdd }: { pending: boolean; onAdd: (text: string, reset: () => void) => void }) {
  const [text, setText] = useState("");
  const save = () => text.trim() && onAdd(text, () => setText(""));
  return (
    <div className="mt-3">
      <textarea
        aria-label="New note"
        rows={3}
        maxLength={1000}
        className={cn(inputClass, "h-auto resize-none py-3")}
        placeholder="Write a note…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
        }}
      />
      <div className="mt-2 flex justify-end">
        <Button onClick={save} disabled={!text.trim() || pending}>
          Save note
        </Button>
      </div>
    </div>
  );
}

function AddReminder({ pending, now, onAdd }: { pending: boolean; now: number; onAdd: (text: string, at: string, reset: () => void) => void }) {
  const id = useId();
  const toast = useToast();
  const first = picks(now)[0];
  const [text, setText] = useState("");
  const [day, setDay] = useState(first.day);
  const [time, setTime] = useState(first.time);
  const at = fromIndia(day, time);
  const problem = !text.trim() ? "Write what to remind you about." : !Number.isFinite(at) ? "Pick the day and time." : at <= now ? "Pick a time later than now." : null;

  function save() {
    // The clock is read here, on the tap; the page's own clock only ticks every half minute.
    const late = Number.isFinite(at) && at <= Date.now();
    if (problem || late) {
      if (text.trim()) toast(problem ?? "Pick a time later than now.", "error");
      return;
    }
    onAdd(text, new Date(at).toISOString(), () => {
      setText("");
      const next = picks(Date.now())[0];
      setDay(next.day);
      setTime(next.time);
    });
  }

  return (
    <div className="mt-3 space-y-3">
      <textarea
        aria-label="What to remind you about"
        rows={2}
        maxLength={1000}
        className={cn(inputClass, "h-auto resize-none py-3")}
        placeholder="Remind me to…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="grid grid-cols-[1.3fr_1fr] gap-2">
        <Field label="On" htmlFor={`${id}-day`}>
          <DatePicker id={`${id}-day`} label="Remind me on" value={day} min={indiaDay(now)} onChange={(d) => d && setDay(d)} />
        </Field>
        <Field label="At" htmlFor={`${id}-time`}>
          <TimeSelect id={`${id}-time`} label="Remind me at" value={time} onChange={setTime} />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {picks(now).map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setDay(p.day);
              setTime(p.time);
            }}
            className={cn(
              "cursor-pointer rounded-full border px-3 py-1 text-[13px] transition-colors",
              p.day === day && p.time === time ? "border-accent bg-accent-soft text-accent" : "border-hairline text-ink-secondary hover:text-ink",
            )}
          >
            {p.label}
          </button>
        ))}
        <Button className="ml-auto" onClick={save} disabled={!text.trim() || pending}>
          Save reminder
        </Button>
      </div>
    </div>
  );
}

function List({
  items,
  empty,
  pending,
  doneList = false,
  onDone,
  onDelete,
  meta,
}: {
  items: QuickNote[];
  empty: string;
  pending: boolean;
  doneList?: boolean;
  onDone: (n: QuickNote) => void;
  onDelete: (n: QuickNote) => void;
  meta: (n: QuickNote) => React.ReactNode;
}) {
  if (items.length === 0) return <p className="mt-4 text-[14px] text-ink-secondary">{empty}</p>;
  return (
    <ul className="mt-4 space-y-2">
      {items.map((n) => (
        <li key={n.id} className={cn("flex items-start gap-3 rounded-2xl p-3", doneList ? "bg-card-subtle" : "bg-warning-soft/40")}>
          <button
            type="button"
            disabled={pending}
            onClick={() => onDone(n)}
            aria-label={doneList ? "Put back on the list" : "Tick off"}
            title={doneList ? "Put back on the list" : "Tick off"}
            className={cn(
              "mt-0.5 grid size-6 shrink-0 cursor-pointer place-items-center rounded-full border-2 transition-colors",
              doneList ? "border-good bg-good text-white" : "border-ink-tertiary text-transparent hover:border-good hover:text-good",
            )}
          >
            <Check size={14} strokeWidth={3} aria-hidden />
          </button>
          <div className="min-w-0 flex-1">
            <p className={cn("whitespace-pre-line break-words text-[15px] text-ink", doneList && "text-ink-secondary line-through")}>{n.text}</p>
            <div className="mt-1">{meta(n)}</div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={() => onDelete(n)}
            aria-label="Delete"
            title="Delete"
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-stone-500 hover:text-danger"
          >
            <Trash2 size={16} strokeWidth={1.9} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
