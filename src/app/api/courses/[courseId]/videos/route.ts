import { NextResponse } from "next/server";
import { courseSchema } from "~/lib/ai/schemas";
import { automatedRejected, isAutomated } from "~/lib/bot-check";
import { claimApiCall, RATE_LIMITED_MESSAGE } from "~/lib/rate-limit";
import { createClient } from "~/lib/supabase/server";
import {
  discoverCourseResources,
  discoverCourseVideos,
} from "~/lib/video-search";

export const maxDuration = 30;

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

  // Every call is a paid search credit, and this route takes
  // `?refresh=1` to skip its own cache — a loop that bills, by design.
  if (!(await claimApiCall(supabase, "search"))) {
    return NextResponse.json({ error: RATE_LIMITED_MESSAGE }, { status: 429 });
  }

  const { data: course } = await supabase
    .from("courses")
    .select("topic, generated")
    .eq("id", courseId)
    .eq("user_id", user.id)
    .maybeSingle<{ topic: string; generated: unknown }>();

  const parsed = course?.generated
    ? courseSchema.safeParse(course.generated)
    : null;
  if (!course || !parsed?.success) {
    return NextResponse.json(
      { error: "Build the course first." },
      { status: 422 },
    );
  }
  const generated = parsed.data;
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const directResources = generated.resources.filter(
    (resource) => resource.url,
  );
  const resourceConcepts = generated.sections.flatMap(
    (section) => section.key_points,
  );
  if (generated.videos.length > 0 && directResources.length > 0 && !refresh) {
    return NextResponse.json({
      videos: generated.videos,
      resources: directResources,
      cached: true,
    });
  }

  /* The course's own points stand in when the model wrote no video queries,
     which is every course built from uploaded material: sources-only mode is
     told to return an empty `video_searches`, because at build time the files
     are the world and the course must not point away from them. This route is
     the opposite situation — somebody has asked for videos — so the search
     runs on what the course is actually about instead of not running. */
  const videoQueries =
    generated.video_searches.length > 0
      ? generated.video_searches
      : resourceConcepts;

  const [videoDiscovery, resourceDiscovery] = await Promise.all([
    discoverCourseVideos(course.topic, videoQueries),
    discoverCourseResources(course.topic, resourceConcepts),
  ]);
  if (!videoDiscovery.searched && !resourceDiscovery.searched) {
    return NextResponse.json(
      { error: "Direct learning-link search is not configured." },
      { status: 503 },
    );
  }
  /* A video search that errored is reported, not saved.
   *
   * Saving it stamped `searched_at.videos`, and the panel then told the
   * student that YouTube had nothing on their topic, when the search had never
   * returned at all. Nothing is written here, so the course still offers the
   * button and the next press is a real attempt. The vendor and status go to
   * admins only, the same as the course builder's failures. */
  if (videoDiscovery.failed) {
    const { data: isAdmin } = await supabase.rpc("is_explainaloud_admin");
    return NextResponse.json(
      {
        error: "Video search isn't working right now. Try again later.",
        detail: isAdmin === true ? videoDiscovery.failed : undefined,
      },
      { status: 502 },
    );
  }
  const videos =
    videoDiscovery.videos.length > 0 ? videoDiscovery.videos : generated.videos;
  const resources =
    resourceDiscovery.resources.length > 0
      ? resourceDiscovery.resources
      : generated.resources.length > 0
        ? generated.resources
        : resourceConcepts.slice(0, 4).map((label) => ({
            label,
            why: `A direct resource for studying ${course.topic}.`,
          }));
  /* Recorded whether or not anything was found, and saved either way.
   *
   * A search that ran and came back empty used to return 404 and write
   * nothing, so the course still said "no videos yet" and the screen still
   * offered the same button — the credit was spent and the only trace of it
   * was a toast that disappeared. Stamping the attempt is what lets the panel
   * say "searched, nothing usable" instead of pretending it never happened. */
  const now = new Date().toISOString();
  const searched_at = {
    ...generated.searched_at,
    ...(videoDiscovery.searched ? { videos: now } : {}),
    ...(resourceDiscovery.searched && !resourceDiscovery.failed
      ? { resources: now }
      : {}),
  };

  const enriched = { ...generated, videos, resources, searched_at };
  const { error: saveError } = await supabase
    .from("courses")
    .update({ generated: enriched, updated_at: new Date().toISOString() })
    .eq("id", courseId)
    .eq("user_id", user.id);

  if (saveError) {
    return NextResponse.json(
      { error: "Found learning links but couldn't save them." },
      { status: 500 },
    );
  }

  return NextResponse.json({ videos, resources, searched_at, cached: false });
}
