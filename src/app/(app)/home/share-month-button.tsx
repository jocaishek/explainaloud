"use client";

import { Download, Share } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "~/components/ui/button";

/**
 * Shares this month's grid as an image.
 *
 * On a phone it opens the share sheet with the picture attached, so it goes
 * straight to a story or a chat. Where the browser cannot share files —
 * most desktops — it downloads the picture instead, and says so.
 *
 * The image is fetched as soon as the pointer or a finger reaches the button,
 * not on the click. Safari only lets `navigator.share` open during the gesture
 * that asked for it, and a render that takes a second can outlast that; with
 * the image already in hand, the click shares synchronously. If the browser
 * refuses anyway, the picture is downloaded rather than lost.
 */
export function ShareMonthButton({ month }: { month: string }) {
  const pending = useRef<Promise<File> | null>(null);
  const [state, setState] = useState<"idle" | "working" | "saved" | "failed">(
    "idle",
  );

  /* Read after mount, so the server's render and the first client render
     agree on the icon; the browser's answer replaces it a frame later. */
  const [canShareFiles, setCanShareFiles] = useState(false);
  useEffect(() => {
    setCanShareFiles(typeof navigator.canShare === "function");
  }, []);

  const load = useCallback(() => {
    if (!pending.current) {
      pending.current = fetch("/api/share/month")
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.blob();
        })
        .then(
          (blob) =>
            new File([blob], `explainaloud-${month.toLowerCase()}.png`, {
              type: "image/png",
            }),
        )
        .catch((error) => {
          // Let the next attempt fetch again rather than replaying a failure.
          pending.current = null;
          throw error;
        });
    }
    return pending.current;
  }, [month]);

  const download = (file: File) => {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setState("saved");
  };

  const share = async () => {
    setState("working");
    let file: File;
    try {
      file = await load();
    } catch {
      setState("failed");
      return;
    }
    if (canShareFiles && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `My ${month} on explainaloud`,
          text: `My ${month} on explainaloud`,
        });
        setState("idle");
      } catch (error) {
        // Closing the sheet is a choice, not a failure.
        if (error instanceof DOMException && error.name === "AbortError") {
          setState("idle");
        } else {
          download(file);
        }
      }
      return;
    }
    download(file);
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        onPointerEnter={() => void load().catch(() => {})}
        onFocus={() => void load().catch(() => {})}
        onTouchStart={() => void load().catch(() => {})}
        onClick={() => void share()}
        disabled={state === "working"}
      >
        {canShareFiles ? (
          <Share aria-hidden strokeWidth={1.5} className="size-3.5" />
        ) : (
          <Download aria-hidden strokeWidth={1.5} className="size-3.5" />
        )}
        {state === "working" ? "Making it" : "Share"}
      </Button>
      <span aria-live="polite" className="text-subtle text-xs">
        {state === "saved" && "Saved as an image"}
        {state === "failed" && "Couldn't make the image. Try again"}
      </span>
    </div>
  );
}
