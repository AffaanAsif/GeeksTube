import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiServer, isoDuration, SITE } from "@/lib/server";
import type { VideoResult } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

const getVideo = (id: string) => apiServer<VideoResult>(`/api/video/${encodeURIComponent(id)}`, 3600);

function mins(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function blurb(v: VideoResult) {
  const kind = v.course ? "full free course" : "video";
  return `${v.title} is a ${mins(v.duration)} ${kind} by ${v.channel}${v.level ? ` for ${v.level} learners` : ""}, picked by GeeksTube for its views and likes. Watch it free.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const v = await getVideo(id);
  if (!v) return { title: "Video not found", robots: { index: false } };
  const desc = blurb(v).slice(0, 300);
  return {
    title: v.title.slice(0, 70),
    description: desc,
    alternates: { canonical: `/video/${encodeURIComponent(id)}` },
    openGraph: { type: "video.other", url: `${SITE}/video/${encodeURIComponent(id)}`, title: v.title, description: desc, images: v.thumbnail ? [v.thumbnail] : undefined },
    twitter: { card: "summary_large_image", title: v.title, description: desc, images: v.thumbnail ? [v.thumbnail] : undefined },
  };
}

export default async function VideoPage({ params }: Props) {
  const { id } = await params;
  const v = await getVideo(id);
  if (!v) notFound();
  const embed = v.platform === "youtube" || !v.platform ? `https://www.youtube.com/embed/${encodeURIComponent(v.video_id)}` : v.embed_url || undefined;
  const ld = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: blurb(v),
    thumbnailUrl: v.thumbnail ? [v.thumbnail] : undefined,
    uploadDate: v.published || undefined,
    duration: v.duration ? isoDuration(v.duration) : undefined,
    embedUrl: embed,
    isFamilyFriendly: true,
    inLanguage: "en",
  };
  const watch = `/watch?v=${encodeURIComponent(v.video_id)}`;
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav aria-label="Breadcrumb" className="sub small"><Link href="/">Home</Link> / <Link href={v.course ? "/courses" : "/browse"}>{v.course ? "Courses" : "Videos"}</Link></nav>
      <h1>{v.title}</h1>
      {v.thumbnail && (
        <Link href={watch}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={v.thumbnail} alt={v.title} width={640} height={360} style={{ width: "100%", height: "auto", borderRadius: 12 }} />
        </Link>
      )}
      <p>{blurb(v)}</p>
      <p><Link href={watch} className="filter-btn">Watch on GeeksTube</Link></p>
      <p className="credit">Video by <b>{v.channel}</b>. <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(v.video_id)}`} target="_blank" rel="noopener noreferrer nofollow">Watch the original</a>. It belongs to its creator. <Link href="/sources">Credits and takedowns</Link></p>
      <p className="sub small">Channel: {v.channel} · Length: {mins(v.duration)}{v.level ? ` · Level: ${v.level}` : ""}</p>
      <p><Link href="/courses">More free courses</Link> · <Link href="/roadmaps">Roadmaps</Link> · <Link href="/categories">Browse topics</Link></p>
    </article>
  );
}
