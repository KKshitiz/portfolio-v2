"use client";

import Image from "next/image";
import posthog from "posthog-js";
import { useCallback, useEffect, useRef, useState } from "react";
import type { RaceEvent } from "@/lib/health/schema";

/**
 * Finished races and events as a highlight strip: a card each with the photos
 * in a staggered stack, the finish time and pace, and a full-screen photo
 * viewer (arrow keys, swipe, Esc).
 */

const KIND_LABEL: Record<RaceEvent["kind"], string> = {
  ocr: "Obstacle race",
  run: "Run",
  "half-marathon": "Half marathon",
  marathon: "Marathon",
  ultra: "Ultra",
  triathlon: "Triathlon",
  cycling: "Cycling",
  other: "Event",
};

/** "1:02:03" or "52:10" → seconds. */
function toSeconds(time: string): number {
  return time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

function pace(event: RaceEvent): string | null {
  if (!event.distanceKm || !event.finishTime) return null;
  const perKm = toSeconds(event.finishTime) / event.distanceKm;
  return `${Math.floor(perKm / 60)}:${String(Math.round(perKm % 60)).padStart(2, "0")} /km`;
}

const longDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

const monthYear = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-US", { month: "short", year: "numeric" });

/** The card's big number: the finish time, else obstacles cleared, else the distance. */
function headline(event: RaceEvent): { value: string; label: string } {
  if (event.finishTime) return { value: event.finishTime, label: pace(event) ?? "finish" };
  if (event.obstacles) return { value: `${event.obstacles.done}/${event.obstacles.total}`, label: "obstacles" };
  if (event.distanceKm) return { value: `${+event.distanceKm.toFixed(2)}`, label: "km" };
  return { value: "✓", label: "finished" };
}

const isSvg = (src: string) => src.endsWith(".svg");

/**
 * The highlight strip at the top of /health: one card per event in a row that
 * scrolls sideways, each with its photos fanned out in a staggered stack.
 */
export function EventHighlights({ events, kmRaced }: { events: RaceEvent[]; kmRaced: number }) {
  const [viewer, setViewer] = useState<{ event: number; photo: number } | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const updateEdges = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    setEdges({ start: rail.scrollLeft < 8, end: rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    updateEdges();
    window.addEventListener("resize", updateEdges);
    return () => window.removeEventListener("resize", updateEdges);
  }, [updateEdges]);

  const scrollBy = (dir: 1 | -1) => {
    const rail = railRef.current;
    rail?.scrollBy({ left: dir * Math.min(rail.clientWidth * 0.8, 760), behavior: "smooth" });
  };

  return (
    <section aria-label="Races and events" className="rise" style={{ ["--i" as string]: 2 }}>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="kicker text-highlight">
            <b>●</b>&nbsp;&nbsp;Highlights
          </p>
          <h2 className="mt-2 font-serif text-3xl leading-none tracking-tight md:text-4xl">
            Finish lines<span className="text-highlight">.</span>
          </h2>
          <p className="mt-2 text-sm text-muted">
            {events.length} {events.length === 1 ? "race" : "races"} finished
            {kmRaced ? ` · ${Math.round(kmRaced)} km raced` : ""}
          </p>
        </div>
        {events.length > 1 && (
          <div className="hidden gap-2 sm:flex">
            <RailButton dir={-1} disabled={edges.start} onClick={() => scrollBy(-1)} />
            <RailButton dir={1} disabled={edges.end} onClick={() => scrollBy(1)} />
          </div>
        )}
      </div>

      <div
        ref={railRef}
        onScroll={updateEdges}
        className="event-rail -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 pt-2 md:-mx-1 md:px-1"
        style={{
          maskImage: `linear-gradient(90deg, ${edges.start ? "#000" : "transparent"}, #000 4%, #000 92%, ${
            edges.end ? "#000" : "transparent"
          })`,
        }}
      >
        {events.map((event, i) => (
          <HighlightCard
            key={`${event.date}-${event.name}`}
            event={event}
            order={i}
            onOpen={(photo) => {
              posthog.capture("race_photos_opened", { race: event.name, race_kind: event.kind });
              setViewer({ event: i, photo });
            }}
          />
        ))}
      </div>

      {viewer && (
        <PhotoViewer
          event={events[viewer.event]}
          index={viewer.photo}
          onIndex={(photo) => setViewer({ ...viewer, photo })}
          onClose={() => setViewer(null)}
        />
      )}
    </section>
  );
}

function RailButton({ dir, disabled, onClick }: { dir: 1 | -1; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 1 ? "Next events" : "Previous events"}
      className="grid size-8 place-items-center rounded-full border border-border text-muted transition-colors hover:border-border-strong hover:text-foreground disabled:opacity-30 disabled:hover:border-border disabled:hover:text-muted"
    >
      {dir === 1 ? "›" : "‹"}
    </button>
  );
}

function HighlightCard({ event, order, onOpen }: { event: RaceEvent; order: number; onOpen: (photo: number) => void }) {
  const photos = event.photos.slice(0, 5);
  const n = photos.length;
  const top = headline(event);

  return (
    <article
      className="event-card event-ticket group/card relative flex w-[21rem] shrink-0 snap-start flex-col gap-4 p-5 sm:w-[30rem]"
      style={{ ["--order" as string]: order }}
    >
      {n > 0 ? (
        <div className="event-stack relative h-[17rem] sm:h-[19rem]" style={{ ["--n" as string]: n }}>
          {photos.map((photo, i) => (
            <button
              key={photo.src + i}
              onClick={() => onOpen(i)}
              className={`event-shot absolute top-0 h-[13.5rem] w-[66%] sm:h-[15.5rem] overflow-hidden rounded-lg bg-accent ${n === 1 ? "event-shot-solo" : ""}`}
              style={{ ["--k" as string]: i, ["--mid" as string]: (n - 1) / 2 }}
              aria-label={`Open photo ${i + 1} of ${event.photos.length}: ${photo.alt ?? photo.caption ?? event.name}`}
            >
              <Image
                src={photo.src}
                alt={photo.alt ?? `${event.name}, photo ${i + 1}`}
                fill
                sizes="(min-width: 640px) 320px, 230px"
                unoptimized={isSvg(photo.src)}
                // The strip sits in the hero and scrolls sideways, where lazy loading
                // can leave photos unloaded; there are only a handful, so load them all.
                loading="eager"
                fetchPriority={order === 0 && i === 0 ? "high" : undefined}
                className="object-cover"
              />
            </button>
          ))}
        </div>
      ) : (
        <div className="grid h-[17rem] place-items-center rounded-lg bg-accent/60 text-xs text-subtle sm:h-[19rem]">No photos yet</div>
      )}

      <div className="ticket-tear" aria-hidden />

      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="kicker truncate">{KIND_LABEL[event.kind]}</p>
          <h3 className="mt-1.5 line-clamp-2 text-lg font-medium leading-snug tracking-tight">{event.name}</h3>
          <p className="mt-0.5 truncate text-sm text-muted" title={longDate(event.date)}>
            {[monthYear(event.date), event.location, event.distanceKm && `${+event.distanceKm.toFixed(2)} km`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-serif text-4xl leading-none tabular-nums tracking-tight text-highlight">{top.value}</p>
          <p className="mt-1.5 text-[11px] text-subtle">{top.label}</p>
        </div>
      </div>

      {(event.rank || event.category || event.splits?.length) && (
        <div className="flex flex-col gap-3">
          {(event.rank || event.category) && (
            <p className="flex justify-between gap-4 text-xs">
              <span className="text-subtle">{event.category ?? "Rank"}</span>
              {event.rank && <span className="tabular-nums text-muted">{event.rank}</span>}
            </p>
          )}
          {event.splits && event.splits.length > 0 && <Splits splits={event.splits} />}
        </div>
      )}

      {event.url && (
        <a
          href={event.url}
          target="_blank"
          rel="noreferrer"
          onClick={() => posthog.capture("race_result_clicked", { race: event.name, race_kind: event.kind })}
          className="kicker self-start underline-offset-4 transition-colors hover:text-foreground hover:underline"
        >
          Official result ↗
        </a>
      )}
    </article>
  );
}

/** Splits as one bar of segments sized by time; hover a segment for its time. */
function Splits({ splits }: { splits: NonNullable<RaceEvent["splits"]> }) {
  return (
    <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full" aria-label={splits.map((s) => `${s.label} ${s.time}`).join(", ")}>
      {splits.map((s, i) => (
        <span
          key={s.label + i}
          className="chart-mark h-full"
          style={{
            flexGrow: toSeconds(s.time),
            background: `color-mix(in srgb, var(--series-1) ${100 - i * (50 / splits.length)}%, var(--card))`,
          }}
          data-tip={`${s.time}\n${s.label}`}
        />
      ))}
    </div>
  );
}

function PhotoViewer({
  event,
  index,
  onIndex,
  onClose,
}: {
  event: RaceEvent;
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const count = event.photos.length;
  const go = useCallback((step: number) => onIndex((index + step + count) % count), [index, count, onIndex]);
  const [touchX, setTouchX] = useState<number | null>(null);
  const photo = event.photos[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [go, onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${event.name} photos`}
      className="event-viewer fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-sm"
      onClick={onClose}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX == null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between gap-4 px-5 py-4 text-sm text-white/80">
        <span>
          {event.name}
          {event.finishTime && <span className="text-white/40"> · {event.finishTime}</span>}
        </span>
        <span className="flex items-center gap-4">
          <span className="tabular-nums text-white/50">
            {index + 1} / {count}
          </span>
          <button onClick={onClose} className="rounded-full px-2 py-1 text-white/70 hover:text-white" aria-label="Close">
            ✕
          </button>
        </span>
      </div>

      <div className="relative flex-1" onClick={(e) => e.stopPropagation()}>
        <Image
          key={photo.src + index}
          src={photo.src}
          alt={photo.alt ?? `${event.name}, photo ${index + 1}`}
          fill
          sizes="100vw"
          unoptimized={isSvg(photo.src)}
          className="event-viewer-photo object-contain"
          priority
        />
        {count > 1 && (
          <>
            <ViewerButton side="left" onClick={() => go(-1)} />
            <ViewerButton side="right" onClick={() => go(1)} />
          </>
        )}
      </div>

      <div className="flex flex-col items-center gap-3 px-5 py-4" onClick={(e) => e.stopPropagation()}>
        {photo.caption && <p className="text-center text-sm text-white/75">{photo.caption}</p>}
        {count > 1 && (
          <div className="flex gap-1.5">
            {event.photos.map((p, i) => (
              <button
                key={p.src + i}
                onClick={() => onIndex(i)}
                aria-label={`Photo ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-white" : "w-1.5 bg-white/35 hover:bg-white/60"}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ViewerButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-xl text-white backdrop-blur transition-colors hover:bg-white/20 ${
        side === "left" ? "left-4" : "right-4"
      }`}
    >
      {side === "left" ? "‹" : "›"}
    </button>
  );
}
