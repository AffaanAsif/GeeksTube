import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy",
  description: "What GeeksTube stores, where it stays, and how the practice terminal is sandboxed.",
  alternates: { canonical: "/privacy" },
};

export default function Privacy() {
  return (
    <article className="doc">
      <h1>Privacy</h1>
      <p className="lead">Short version: you do not need an account. Your notes stay on your device unless you choose to sign in. The site uses Google Analytics to count visits and may show Google AdSense ads. Both can use cookies.</p>
      <h2>Stored in your browser only</h2>
      <p>These are saved in your browser&apos;s local storage and are never sent to GeeksTube servers:</p>
      <ul>
        <li>Watch history, liked videos, watch later, playlists and progress.</li>
        <li>Your notes, including timestamp notes.</li>
        <li>Your theme choice and settings.</li>
        <li>The state of the practice terminal for each video.</li>
      </ul>
      <p>Clearing your browser data, or using Reset in the terminal, removes them. You can also clear them from Settings.</p>
      <h2>Optional sign-in</h2>
      <p>
        If you sign in (Google, GitHub or an email link), your email address and a copy of the data listed above are stored in your own
        private row in our database, run by Supabase, so your progress follows you between devices. Only you can read it. Sign out and it is
        removed from that device. If you are signed out, Google may show a small sign-in box; its script comes from Google and can use cookies. To delete your account data, email {CONTACT_EMAIL} from the address you signed in with.
      </p>
      <h2>The practice terminal</h2>
      <ul>
        <li>It runs inside your browser in a sandbox. It has no network access and cannot reach other sites or computers.</li>
        <li>Code you type runs on your device. It is not sent to a server.</li>
        <li>The session (files and history) is kept in your browser for that video until you press Reset, which wipes it.</li>
        <li>It is for practice only, so do not paste passwords or private data into it.</li>
      </ul>
      <h2>What our servers see</h2>
      <p>
        When you search, the text you search for is sent to the GeeksTube server to find results, and the host keeps normal request logs
        (such as IP address and time). The optional &ldquo;Did this solve your problem?&rdquo; buttons store your answer without any account.
      </p>
      <h2>Third parties</h2>
      <p>
        Videos play in YouTube&apos;s embedded player, which may set its own cookies and is covered by YouTube&apos;s privacy policy.
        The site is hosted on Vercel and Render. To understand which pages are used, GeeksTube uses Vercel Analytics and Google Analytics (loaded through Google Tag Manager). Google Analytics records things such as pages viewed, searches, clicks, scrolling, your device type and rough location, and uses cookies. GeeksTube may show ads from Google AdSense. Google and its partners can use cookies to serve and measure ads. You can manage ad personalisation in Google&apos;s ad settings.
      </p>
      <h2>Your choices</h2>
      <p>
        Questions or deletion requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
      </p>
      <p className="meta">Last updated 27 December 2026.</p>
    </article>
  );
}
