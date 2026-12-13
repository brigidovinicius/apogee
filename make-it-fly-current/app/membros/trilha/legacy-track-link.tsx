"use client";

import { useEffect } from "react";
import { legacyTrackDestination } from "@/lib/deliverables/education-tracks";

// Fragments from saved links are only available in the browser.
export function LegacyTrackLink() {
  useEffect(() => {
    function followFragment() {
      const href = legacyTrackDestination(window.location.hash);
      if (href) window.location.replace(href);
    }
    followFragment();
    window.addEventListener("hashchange", followFragment);
    return () => window.removeEventListener("hashchange", followFragment);
  }, []);
  return null;
}
