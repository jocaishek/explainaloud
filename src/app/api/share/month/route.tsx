import { NextResponse } from "next/server";
import {
  type ActivityDay,
  buildMonth,
  monthStart,
  todayIn,
} from "~/lib/month-activity";
import { createClient } from "~/lib/supabase/server";
import { monthImage } from "./month-image";

/**
 * The signed-in person's month as a picture to post: the month card from the
 * home dashboard, drawn at 1080×1350 (the portrait size Instagram, LinkedIn
 * and X all show uncropped in a feed).
 *
 * Their own data only, read with their own session under the same RLS that
 * guards the dashboard. What goes on the picture is what they chose to share
 * by pressing the button: their handle if they have one — never their name —
 * and counts of days. No topics, no scores.
 */

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, timezone")
    .eq("user_id", user.id)
    .maybeSingle<{ username: string | null; timezone: string | null }>();

  const today = todayIn(profile?.timezone ?? "UTC");
  const { data: days } = await supabase
    .from("recording_days")
    .select("day, sessions")
    .eq("user_id", user.id)
    .gte("day", monthStart(today))
    .returns<ActivityDay[]>();

  const month = buildMonth(today, days ?? []);
  const image = monthImage({
    month,
    today,
    username: profile?.username ?? null,
  });

  // Personal, so never cached by anything between here and the person.
  image.headers.set("Cache-Control", "private, no-store");
  return image;
}
