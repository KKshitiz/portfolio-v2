"use client";

import posthog from "posthog-js";

/** Captures a copy made from a code block anywhere inside. The copied text is not sent. */
export function CodeCopyTracker({ className, children }: { className?: string; children: React.ReactNode }) {
  const onCopy = () => {
    const node = window.getSelection()?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    const block = element?.closest("pre");
    if (!block) return;
    const language = block.querySelector("code")?.className.match(/language-([\w-]+)/)?.[1];
    posthog.capture("code_copied", { language: language ?? "unknown" });
  };

  return (
    <div className={className} onCopy={onCopy}>
      {children}
    </div>
  );
}
