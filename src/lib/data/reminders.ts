import "server-only";
import { reminderRules as defaultRules, reminderTemplates as defaultTemplates } from "./reminder-defaults";
import { readRecord, writeRecord } from "./store";
import type { ReminderRules, ReminderTemplate } from "./types";

const FILE = "reminders.json";

const isStage = (v: unknown): v is ReminderTemplate["stage"] =>
  v === "first" || v === "repeat" || v === "final" || v === "thanks";

function cleanRules(raw: unknown): ReminderRules {
  const r = (raw ?? {}) as Partial<ReminderRules>;
  const int = (v: unknown, fallback: number, min = 0) =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.floor(v)) : fallback;
  return {
    firstAfterDays: int(r.firstAfterDays, defaultRules.firstAfterDays, 0),
    repeatEveryDays: int(r.repeatEveryDays, defaultRules.repeatEveryDays, 1),
    stopAfter: int(r.stopAfter, defaultRules.stopAfter, 1),
    sendAt: typeof r.sendAt === "string" && /^\d{2}:\d{2}$/.test(r.sendAt) ? r.sendAt : defaultRules.sendAt,
    skipSundays: typeof r.skipSundays === "boolean" ? r.skipSundays : defaultRules.skipSundays,
    smsIfWhatsappFails:
      typeof r.smsIfWhatsappFails === "boolean" ? r.smsIfWhatsappFails : defaultRules.smsIfWhatsappFails,
    minimumAmount: int(r.minimumAmount, defaultRules.minimumAmount, 0),
  };
}

function cleanTemplate(raw: unknown, fallback: ReminderTemplate): ReminderTemplate {
  const t = (raw ?? {}) as Partial<ReminderTemplate>;
  return {
    id: fallback.id,
    name: typeof t.name === "string" && t.name.trim() ? t.name.trim().slice(0, 60) : fallback.name,
    stage: isStage(t.stage) ? t.stage : fallback.stage,
    channel: t.channel === "sms" ? "sms" : t.channel === "whatsapp" ? "whatsapp" : fallback.channel,
    language: t.language === "te" ? "te" : t.language === "en" ? "en" : fallback.language,
    body: typeof t.body === "string" ? t.body.trim().slice(0, 800) : fallback.body,
    active: typeof t.active === "boolean" ? t.active : fallback.active,
  };
}

/** Saved reminder rules and message templates from `reminders.json`, falling back to built-in defaults. */
export function readReminderSetupFile(): { rules: ReminderRules; templates: ReminderTemplate[] } {
  const doc = readRecord(FILE) as { rules?: unknown; templates?: unknown[] } | undefined;
  const rules = cleanRules(doc?.rules);
  const rawList = Array.isArray(doc?.templates) ? doc.templates : [];
  const byId = new Map(
    rawList
      .filter((x): x is Partial<ReminderTemplate> => Boolean(x && typeof x === "object"))
      .map((x) => [x.id, x]),
  );
  const templates = defaultTemplates.map((def) => cleanTemplate(byId.get(def.id), def));
  return { rules, templates };
}

/** Saves customized reminder rules and templates into `reminders.json`; call only inside `saving()`. */
export function writeReminderSetupFile(rulesInput: ReminderRules, templatesInput: ReminderTemplate[]) {
  const rules = cleanRules(rulesInput);
  const byId = new Map(templatesInput.map((t) => [t.id, t]));
  const templates = defaultTemplates.map((def) => cleanTemplate(byId.get(def.id), def));
  writeRecord(FILE, {
    about: "WhatsApp and SMS payment reminder rules and templates from Settings > Reminder messages.",
    rules,
    templates,
  });
  return { rules, templates };
}

/** Resets reminder rules and templates back to the built-in defaults; call only inside `saving()`. */
export function resetReminderSetupFile() {
  return writeReminderSetupFile(defaultRules, defaultTemplates);
}
