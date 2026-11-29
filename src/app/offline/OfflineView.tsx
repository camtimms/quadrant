"use client";

// "use client" because everything here comes from the phone itself: the
// offline copy in its storage, and the address in its address bar.

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Avatar } from "@/components/Avatar";
import { QuadrantChart } from "@/components/chart/QuadrantChart";
import { formatScore } from "@/components/chart/scale";
import { FilmList, type ListFilm } from "@/components/film/FilmList";
import { PosterImage } from "@/components/film/PosterImage";
import { card, mutedText, textLink } from "@/components/ui/styles";
import { newestFirst } from "@/lib/filters";
import {
  offlineView,
  type OfflineView as View,
  readSnapshot,
  savedAtLabel,
  type SnapshotFilm,
} from "@/lib/offline/snapshot";
import { onlineOnlyMessage } from "@/lib/offline/messages";
import { loadSnapshotText } from "@/lib/offline/storage";
import { classify, PLACEMENT_LABELS } from "@/lib/quadrant";
import { TryAgain } from "./TryAgain";

/**
 * What /offline shows (R105, E89, E90, design 29.8, task T63).
 *
 * The service worker answers any page it cannot fetch with the saved
 * /offline page, but the address bar still says which page was asked for.
 * This reads that address and the copy of the member's own films kept on
 * the phone, and shows My films, one of their own films, or a message.
 * The rules for which are offlineView() in src/lib/offline/snapshot.ts.
 */
export function OfflineView() {
  // useSyncExternalStore reads something React does not own (the phone's
  // storage, the address bar). The third function is what the server
  // uses when it prepares the page: there is no phone there, so
  // "undefined", and nothing is drawn until the browser takes over. The
  // saved page is therefore the same for everyone.
  const text = useSyncExternalStore(neverChanges, loadSnapshotText, onServer);
  const pathname = useSyncExternalStore(neverChanges, currentPath, onServer);
  if (text === undefined || pathname === undefined) return null;

  const snapshot = readSnapshot(text);
  const view: View = offlineView(pathname, snapshot);

  if (view.kind === "no-copy") {
    return (
      <Message>
        <p>
          You&apos;re offline — open Quadrant once with a connection first, and
          your films will be here next time.
        </p>
      </Message>
    );
  }
  if (view.kind === "online-only" || !snapshot) {
    // R106 (T64): which part of the app this is, and that it comes back.
    const message = onlineOnlyMessage(pathname);
    return (
      <Message showWayBack>
        <p className="font-medium">{message.needs}</p>
        <p>{message.back}</p>
        {message.note ? <p className={mutedText}>{message.note}</p> : null}
        <p className={mutedText}>Your own films are still here.</p>
      </Message>
    );
  }

  const asOf = (
    <p className={`text-sm ${mutedText}`} role="status">
      You&apos;re offline — showing your films as of{" "}
      {savedAtLabel(snapshot.savedAt, new Date())}.
    </p>
  );
  const who = (
    // Their own name and picture, as last seen online (R105). The picture
    // falls back to their initial if the phone does not have it.
    <p className="flex items-center gap-2 text-sm">
      <Avatar
        name={snapshot.member.displayName}
        url={snapshot.member.pictureUrl}
      />
      <span>{snapshot.member.displayName}</span>
    </p>
  );

  if (view.kind === "own-film") {
    return <OwnFilm film={view.film} asOf={asOf} who={who} />;
  }

  // My films. No filters and no "Update scores": nothing can be saved
  // offline (R106), and the copy holds every film anyway.
  const films = newestFirst(snapshot.films.map(toListFilm));
  return (
    <>
      {who}
      <h1 className="text-2xl font-semibold">My films</h1>
      {asOf}
      {films.length === 0 ? (
        <p className={mutedText}>You hadn&apos;t rated any films yet.</p>
      ) : (
        <>
          <QuadrantChart films={films} />
          <FilmList films={films} />
        </>
      )}
    </>
  );
}

/** One of the member's own films, as its film page showed it to them. */
function OwnFilm({
  film,
  asOf,
  who,
}: {
  film: SnapshotFilm;
  asOf: React.ReactNode;
  who: React.ReactNode;
}) {
  const point = { quality: film.quality, enjoyment: film.enjoyment };
  return (
    <>
      {who}
      <div className="flex items-start gap-4">
        <PosterImage
          posterPath={film.posterPath}
          title={film.title}
          size="page"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold break-words">{film.title}</h1>
          <p className={mutedText}>{film.year ?? "Year unknown"}</p>
        </div>
      </div>
      {asOf}
      <section className={`${card} flex flex-col gap-2`}>
        <h2 className="font-semibold">Your rating</h2>
        <p>
          Quality {formatScore(point.quality)} · Enjoyment{" "}
          {formatScore(point.enjoyment)} · {PLACEMENT_LABELS[classify(point)]}
        </p>
        {film.review ? <p className="break-words">{film.review}</p> : null}
      </section>
      <p className={`text-sm ${mutedText}`}>
        Friends&apos; ratings and reviews of this film need a connection.
      </p>
      <Link href="/" className={`self-start ${textLink}`}>
        ← My films
      </Link>
    </>
  );
}

/** The plain "you're offline" box, with Try again. */
function Message({
  children,
  showWayBack = false,
}: {
  children: React.ReactNode;
  showWayBack?: boolean;
}) {
  return (
    <section className={`${card} flex flex-col gap-3`}>
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <TryAgain />
        {showWayBack ? (
          <Link href="/" className={textLink}>
            ← My films
          </Link>
        ) : null}
      </div>
    </section>
  );
}

const toListFilm = (film: SnapshotFilm): ListFilm => ({
  tmdbId: film.tmdbId,
  title: film.title,
  year: film.year,
  posterPath: film.posterPath,
  point: { quality: film.quality, enjoyment: film.enjoyment },
  ratedAt: film.ratedAt,
});

// For useSyncExternalStore: neither the copy nor the address changes while
// this page is open (a new address is a new page load), so there is
// nothing to listen for.
const neverChanges = () => () => {};
const currentPath = () => location.pathname;
const onServer = () => undefined;
