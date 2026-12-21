import "server-only";

/**
 * The admin's assistant (bottom-left chat in the staff app) talks to Claude once ANTHROPIC_API_KEY is set on the server
 * (.env.local here, Vercel's environment variables online). The key is read only on the server and never reaches a page.
 */
export function isAssistantConnected(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}
