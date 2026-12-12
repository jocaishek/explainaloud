import { initBotId } from "botid/client/core";

/**
 * Which requests carry a BotID challenge.
 *
 * Every path here is one the server checks with `isAutomated()` from
 * `~/lib/bot-check`. The two lists must agree: a route checked on the server
 * but missing here reads every real browser as a bot and refuses it.
 *
 * - The course API: grading, transcription, course generation, video search
 *   and uploads. Each one spends money on a shared provider key.
 * - The warm-up baseline, which transcribes audio on the same key.
 * - The login and signup pages, because the sign-in server action posts to the
 *   page it is called from, and it does a privileged username lookup that
 *   nothing outside this app's own form should be able to drive.
 */
initBotId({
  protect: [
    { path: "/api/courses/*", method: "*" },
    { path: "/api/speech/baseline", method: "POST" },
    { path: "/login", method: "POST" },
    { path: "/signup", method: "POST" },
  ],
});
