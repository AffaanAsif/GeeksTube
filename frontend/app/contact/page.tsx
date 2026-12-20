import type { Metadata } from "next";
import { CONTACT_EMAIL, REPO, GITHUB_PROFILE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact GeeksTube",
  description: "How to reach GeeksTube: send feedback, report a problem, ask for a video to be removed or suggest a roadmap. Every message is read by its founder.",
  alternates: { canonical: "/contact" },
};

export default function Contact() {
  return (
    <article className="doc">
      <h1>Contact GeeksTube</h1>
      <p className="lead">GeeksTube is built and run by one person. Every message is read by the founder, Muhammad Affaan Asif.</p>
      <h2>Email</h2>
      <p>
        Write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> for feedback, a wrong result, a roadmap suggestion, a privacy
        question or a request to remove a video.
      </p>
      <h2>Where we are</h2>
      <p>GeeksTube is run from Lahore, Pakistan. Email is the fastest way to reach us.</p>
      <h2>Report a problem or suggest a change</h2>
      <p>
        Open an issue or a pull request on <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub</a>, or message{" "}
        <a href={GITHUB_PROFILE} target="_blank" rel="noopener noreferrer">the founder on GitHub</a>.
      </p>
      <h2>Takedown requests</h2>
      <p>
        Videos stay on their original platforms and belong to their creators. If you own a video and want it removed from GeeksTube,
        email the address above with the video link. See also <a href="/sources">credits and takedowns</a>.
      </p>
    </article>
  );
}
