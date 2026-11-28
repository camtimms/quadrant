import type { Metadata } from "next";
import { SiteLogo } from "@/components/SiteLogo";
import { card, mutedText } from "@/components/ui/styles";
import { SITE_NAME } from "@/lib/site";
import { TryAgain } from "./TryAgain";

export const metadata: Metadata = { title: `Offline · ${SITE_NAME}` };

/**
 * /offline — shown by the service worker (public/sw.js) in place of any page
 * that cannot be opened because there is no connection (R104, E89, T62).
 *
 * It is saved on the phone when the worker installs, so it must be the same
 * for everyone: fixed text, nothing that depends on who is signed in, and
 * public (src/lib/auth/paths.ts). T63 will add the member's own films, read
 * from the copy kept on their phone.
 */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 p-4 sm:p-6">
      <p className="flex items-center gap-2 font-semibold">
        <SiteLogo size={28} />
        {SITE_NAME}
      </p>
      <section className={`${card} flex flex-col gap-3`}>
        <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
        <p>
          This page needs a connection. Check your signal or Wi-Fi, then try
          again.
        </p>
        <p className={mutedText}>
          Friends&apos; films, search and rating only work online.
        </p>
        <TryAgain />
      </section>
    </main>
  );
}
