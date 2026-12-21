"use server";

import { isAssistantConnected } from "@/lib/assistant-config";
import { getCurrentUser } from "@/lib/data";

export type AssistantTurn = { role: "user" | "assistant"; text: string };

export type AssistantReply = { ok: true; reply: string } | { ok: false; error: string; notConnected?: boolean };

/**
 * One question to the admin's assistant, with the conversation so far. Only the admin may ask. Until the API key is set
 * it answers that it isn't connected; connecting it (the Anthropic SDK, model claude-opus-5-5) is the next step, see
 * DECISIONS.md, and happens here so the key never leaves the server.
 */
export async function askAssistantAction(turns: AssistantTurn[]): Promise<AssistantReply> {
  const me = await getCurrentUser();
  if (me.role !== "owner") return { ok: false, error: "The assistant is for the admin only." };
  const clean = (Array.isArray(turns) ? turns : [])
    .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.text === "string" && t.text.trim())
    .slice(-20)
    .map((t) => ({ role: t.role, text: t.text.trim().slice(0, 4000) }));
  if (clean.length === 0 || clean.at(-1)?.role !== "user") return { ok: false, error: "Type a question first." };
  if (!isAssistantConnected()) {
    return {
      ok: false,
      notConnected: true,
      error: "I'm not connected yet. Once the API key is added on the server, I'll answer here.",
    };
  }
  return {
    ok: false,
    notConnected: true,
    error: "The API key is set, but the connection isn't switched on in the app yet. Ask the developer to finish connecting me.",
  };
}
