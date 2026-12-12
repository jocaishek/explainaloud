import { checkBotId } from "botid/server";
import { NextResponse } from "next/server";

/**
 * Whether this request came from an automated client rather than a person
 * using the app in a browser. Vercel BotID, at its free Basic level.
 *
 * Every route this guards already requires a signed-in user and has per-user
 * rate limits (`~/lib/rate-limit`). Those stop one account from running up the
 * AI bill; they do not stop a script that signs up a hundred accounts and runs
 * each one to its ceiling. BotID does, because the challenge it checks is
 * produced by the page's own script and a headless client calling the
 * endpoint directly cannot produce it.
 *
 * **Fails open.** If BotID itself errors — Vercel's verifier unreachable, the
 * OIDC token missing in some environment — the request goes through and the
 * failure is logged. The other layers still hold, and a verifier hiccup must
 * not take grading down for every student at once. Only a definite `isBot`
 * blocks.
 *
 * In development `checkBotId` always answers human, so local work is
 * unaffected. A route that calls this must be listed in `protect` in
 * `src/instrumentation-client.ts`, or real browsers will be read as bots.
 */
export async function isAutomated(): Promise<boolean> {
  try {
    const verdict = await checkBotId();
    return verdict.isBot && !verdict.isVerifiedBot;
  } catch (error) {
    console.error("BotID check failed; allowing the request:", error);
    return false;
  }
}

/** The response a route sends when `isAutomated()` is true. */
export function automatedRejected() {
  return NextResponse.json(
    { error: "This request was blocked as automated traffic." },
    { status: 403 },
  );
}
