import Link from "next/link";

const STEPS = [
  ["You describe the exact problem", "Paste the error or say what fails. No need to know the right keywords."],
  ["It reads real threads", "Reddit, Stack Exchange and Hacker News are searched for people who had the same problem."],
  ["It collects the videos they recommended", "Every YouTube link is pulled from posts and answers, with the timestamps people shared."],
  ["It finds the exact segment", "The transcript is matched to your problem, so you start at the moment that explains it."],
  ["It shows its evidence", "Each result lists the threads behind it, how many people said it worked, and links to the originals."],
  ["You tell it what happened", "Yes or Not yet feeds back into the ranking, and Not yet jumps to the next best match."],
];

export default function HowItWorks() {
  return (
    <div className="how">
      <h1>How GeeksTube works</h1>
      <p className="sub">
        Courses make you enrol before you know what is inside. Video sites rank by popularity. For problem searches,
        GeeksTube ranks by what people with the same problem said solved it. Topic and course pages use views, likes and
        course quality instead (see <Link href="/how-we-choose">how videos are chosen</Link>).
      </p>
      <ol>
        {STEPS.map(([t, d]) => (
          <li key={t}>
            <div>
              <b>{t}</b>
              <span className="sub">{d}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="sub small">
        Videos play in YouTube&apos;s own embedded player, so views and credit stay with the creators.
        GeeksTube is an independent project and is not affiliated with YouTube, Reddit, Stack Exchange or
        Hacker News.
      </p>
    </div>
  );
}
