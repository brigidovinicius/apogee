"use client";

import { useCallback, useEffect, useState } from "react";
import { OUT_OF_OFFICE, photoUrl, type PhotoSearch } from "@/lib/eventos/catalogo";

const endpoint = photoUrl(OUT_OF_OFFICE.slug, "/busca");

export function usePhotoSearch(enabled: boolean, submitting: boolean, closeCamera: () => void) {
  const [job, setJob] = useState<PhotoSearch>({ state: "idle" });
  const [offline, setOffline] = useState(false);
  const [revision, refresh] = useState(0);
  const pending = job.state === "queued" || job.state === "processing";
  const unread = job.state !== "idle" && job.unread;

  useEffect(() => {
    if (!enabled || submitting) return;
    let timer: ReturnType<typeof setTimeout>;
    let request: AbortController | undefined;
    async function check() {
      clearTimeout(timer);
      request?.abort();
      if (document.hidden) return;
      request = new AbortController();
      const { signal } = request;
      try {
        const response = await fetch(endpoint, { cache: "no-store", signal });
        if (!response.ok) throw new Error();
        const next: PhotoSearch = await response.json();
        if (signal.aborted) return;
        setOffline(false);
        setJob(next);
        if (next.state === "queued" || next.state === "processing") {
          // A different tab may already have submitted a search.
          closeCamera();
          timer = setTimeout(check, 4000);
        }
      } catch {
        if (!signal.aborted) {
          setOffline(true);
          timer = setTimeout(check, 12000);
        }
      }
    }
    void check();
    window.addEventListener("pageshow", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      request?.abort();
      clearTimeout(timer);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled, submitting, revision, closeCamera]);

  useEffect(() => {
    if (enabled) window.dispatchEvent(new Event("apogee:notifications"));
  }, [enabled, pending, unread]);

  const unreadTicket = job.state !== "idle" && job.unread ? job.ticket : null;
  const acknowledge = useCallback(async () => {
    if (!unreadTicket) return;
    try {
      const response = await fetch(endpoint, {
        method: "PATCH", headers: { "X-Apogee-Ticket": unreadTicket }, cache: "no-store",
      });
      if (!response.ok) throw new Error();
      refresh(value => value + 1);
    } catch {
      setOffline(true);
    }
  }, [unreadTicket]);

  return { job, setJob, pending, offline, acknowledge, retry: () => refresh(value => value + 1) };
}
