import { NextResponse } from "next/server";
import { NoSpeechDetectedError, transcribeAudio } from "~/lib/ai/provider";
import type { GeneratedCourse } from "~/lib/ai/schemas";
import { transcriptionVocabulary } from "~/lib/ai/vocabulary";
import { automatedRejected, isAutomated } from "~/lib/bot-check";
import { claimApiCall, RATE_LIMITED_MESSAGE } from "~/lib/rate-limit";
import { declaredLengthWithin } from "~/lib/request-size";
import { speechMetrics } from "~/lib/speech-metrics";
import { createClient } from "~/lib/supabase/server";

export const maxDuration = 120;

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const SUPPORTED_AUDIO_TYPES = new Set([
  "audio/flac",
  "audio/mp4",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "video/webm",
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ courseId: string }> },
) {
  if (await isAutomated()) return automatedRejected();
  const { courseId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  // Before anything that costs money. Checked here rather than trusted from
  // the browser: the caption loop claims the plan's quota client-side, which
  // says nothing about a caller who simply never runs that code.
  if (!(await claimApiCall(supabase, "transcribe"))) {
    return NextResponse.json({ error: RATE_LIMITED_MESSAGE }, { status: 429 });
  }

  const { data: course } = await supabase
    .from("courses")
    .select("topic, generated")
    .eq("id", courseId)
    .eq("user_id", user.id)
    .maybeSingle<{ topic: string; generated: GeneratedCourse | null }>();

  if (!course) {
    return NextResponse.json({ error: "Topic not found." }, { status: 404 });
  }

  /* Refused before the audio is buffered. `formData()` reads the whole body
     first, so the `audio.size` ceiling below — which is the one that actually
     holds — cannot run until the bytes have already been paid for. A recording
     is the largest thing anyone uploads here, so this is the route where that
     matters most. */
  const declared = declaredLengthWithin(request, MAX_AUDIO_BYTES);
  if (!declared.ok) {
    return NextResponse.json(
      { error: "That recording is too large." },
      { status: 413 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid audio upload." },
      { status: 400 },
    );
  }

  const audio = formData.get("audio");
  if (!(audio instanceof File) || audio.size === 0) {
    return NextResponse.json(
      { error: "No audio was captured." },
      { status: 400 },
    );
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "That recording is too large." },
      { status: 413 },
    );
  }

  const baseType = audio.type.split(";")[0] ?? "";
  if (baseType && !SUPPORTED_AUDIO_TYPES.has(baseType)) {
    return NextResponse.json(
      { error: "That audio format isn't supported." },
      { status: 415 },
    );
  }

  try {
    /* The course's own words, so the transcriber spells them the way the
     * grader expects to read them.
     *
     * This used to pass whole section titles and key points, which is
     * sentences, and the prompt is length-capped — so the budget bought about
     * eight sentences and spent most of itself protecting "copies" and
     * "before". `transcriptionVocabulary` spends the same room on terms, ranked
     * by how badly each one needs protecting, and falls through to the
     * subject's own vocabulary when the course has not been generated yet. */
    const vocabulary = transcriptionVocabulary(course.topic, course.generated);
    const { transcript, words } = await transcribeAudio(
      audio,
      course.topic,
      vocabulary,
    );
    /* Metrics ride along with the transcript rather than in a second request:
     * the word timings only exist here, and re-deriving them would mean paying
     * for the same transcription twice.
     *
     * The timed words ride along for the same reason, and for a second one.
     * An interview is several answers inside one recording, and the only
     * honest boundary between them is a moment in the audio — the browser
     * used to cut them out of the live caption text by string prefix, which
     * fails silently and completely whenever that text is rebuilt or stops
     * arriving. With the timings here the caller can cut the answers out of
     * the authoritative transcript instead. */
    return NextResponse.json({
      transcript,
      words,
      metrics: speechMetrics(words),
    });
  } catch (error) {
    if (error instanceof NoSpeechDetectedError) {
      return NextResponse.json(
        { error: "No speech was detected. Try recording again." },
        { status: 422 },
      );
    }
    console.error("Audio transcription failed:", error);
    return NextResponse.json(
      { error: "Couldn't transcribe that recording. Try again." },
      { status: 503 },
    );
  }
}
