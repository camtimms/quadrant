import type { Metadata } from "next";
import { SiteLogo } from "@/components/SiteLogo";
import { SITE_NAME } from "@/lib/site";
import { OfflineView } from "./OfflineView";

export const metadata: Metadata = { title: `Offline · ${SITE_NAME}` };

/**
 * /offline — shown by the service worker (public/sw.js) in place of any page
 * that cannot be opened because there is no connection (R104, E89, T62).
 *
 * It is saved on the phone when the worker installs, so it must be the same
 * for everyone: fixed text, nothing that depends on who is signed in, and
 * public (src/lib/auth/paths.ts). What it shows is decided on the phone by
 * OfflineView (T63): the member's own films from the copy kept there, or a
 * message.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4 sm:p-6">
      <p className="flex items-center gap-2 font-semibold">
        <SiteLogo size={28} />
        {SITE_NAME}
      </p>
      <OfflineView />
    </main>
  );
}
