"use client";

import posthog from "posthog-js";
import { useEffect } from "react";

// React render errors never reach window.onerror, so exception autocapture
// misses them. This boundary reports the ones nothing else catches.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    posthog.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <h2>Something went wrong</h2>
        <button type="button" onClick={() => reset()}>
          Try again
        </button>
      </body>
    </html>
  );
}
