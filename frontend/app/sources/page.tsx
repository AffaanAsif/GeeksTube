import type { Metadata } from "next";
import { CONTACT_EMAIL, UPDATED, feedbackMail } from "@/lib/site";

export const metadata: Metadata = {
  title: "Credits and takedowns",
  description: "Where GeeksTube content comes from, who owns it, and how creators can ask for a video to be removed.",
  alternates: { canonical: "/sources" },
};

export default function Sources() {
  return (
    <article className="doc">
      <h1>Credits and takedowns</h1>
      <p className="lead">The videos belong to the people who made them. GeeksTube only helps you find them.</p>
      <h2>How credit works</h2>
      <ul>
        <li>Every video page names the channel and links to the original video on its own site.</li>
        <li>Videos play in the original platform&apos;s embedded player, so views, ads and credit stay with the creator.</li>
        <li>GeeksTube does not download, re-upload or edit anyone&apos;s video.</li>
        <li>Titles, thumbnails and channel names are shown to identify the video. They belong to their owners.</li>
      </ul>
      <h2>Where information comes from</h2>
      <table>
        <thead><tr><th>Source</th><th>Used for</th></tr></thead>
        <tbody>
          <tr><td>YouTube (Data API and embedded player)</td><td>Video details and playback</td></tr>
          <tr><td>PeerTube and Internet Archive</td><td>Open and archived lectures, with a link to the original</td></tr>
          <tr><td>Hacker News, Stack Exchange, Reddit, GitHub lists</td><td>Public recommendations from learners</td></tr>
        </tbody>
      </table>
      <h2>Creators: ask for a takedown</h2>
      <div className="box">
        <p>
          If you made a video listed here and want it removed or changed, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the link to the video. I will remove it as soon as I can, normally within a few days.
        </p>
        <p><a href={feedbackMail("GeeksTube takedown request")}>Write a takedown request</a></p>
      </div>
      <p>
        GeeksTube is an independent project. It is not affiliated with or endorsed by YouTube, Google, Reddit, Stack Exchange or Hacker News.
      </p>
      <p className="meta">Last updated {UPDATED}.</p>
    </article>
  );
}
