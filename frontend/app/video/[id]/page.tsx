import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { apiServer, isoDuration, SITE } from "@/lib/server";
import type { VideoResult } from "@/lib/types";
import { videoIsRich } from "@/lib/videoGate";
import { relatedVideos } from "@/lib/library";

type Props = { params: Promise<{ id: string }> };

const getVideo = (id: string) => apiServer<VideoResult>(`/api/video/${encodeURIComponent(id)}`, 3600, 15000, { strict: true });

function mins(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function blurb(v: VideoResult) {
  const kind = v.course ? "full free course" : "video";
  const why = v.threads > 0
    ? `recommended by developers in ${v.threads} public ${v.threads === 1 ? "thread" : "threads"}`
    : "picked by GeeksTube for its views and likes";
  return `${v.title} is a ${mins(v.duration)} ${kind} by ${v.channel}${v.level ? ` for ${v.level} learners` : ""}, ${why}. Watch it free.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  let v: VideoResult | null;
  try { v = await getVideo(id); } catch { return { title: "Video" }; }
  if (!v) return { title: "Video not found", robots: { index: false } };
  const desc = blurb(v).slice(0, 300);
  const thumb = v.thumbnail?.replace(/\/(mq|sd)default\./, "/hqdefault.");
  return {
    ...(videoIsRich(v) ? {} : { robots: { index: false, follow: true } }),
    title: v.title.slice(0, 55),
    description: desc,
    alternates: { canonical: `/video/${encodeURIComponent(id)}` },
    openGraph: { type: "video.other", url: `${SITE}/video/${encodeURIComponent(id)}`, title: v.title, description: desc, images: thumb ? [thumb] : undefined },
    twitter: { card: "summary_large_image", title: v.title, description: desc, images: thumb ? [thumb] : undefined },
  };
}

export default async function VideoPage({ params }: Props) {
  const { id } = await params;
  const v = await getVideo(id);
  if (!v) notFound();
  const embed = v.platform === "youtube" || !v.platform ? `https://www.youtube.com/embed/${encodeURIComponent(v.video_id)}` : v.embed_url || undefined;
  const youtube = v.platform === "youtube" || !v.platform;
  const videoLd = v.thumbnail && v.published ? {
    "@type": "VideoObject",
    name: v.title,
    description: blurb(v),
    thumbnailUrl: v.thumbnail ? [v.thumbnail] : undefined,
    uploadDate: v.published || undefined,
    duration: v.duration ? isoDuration(v.duration) : undefined,
    embedUrl: embed,
    isFamilyFriendly: true,
    inLanguage: "en",
  } : null;
  const crumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE },
      { "@type": "ListItem", position: 2, name: v.course ? "Courses" : "Videos", item: SITE + (v.course ? "/courses" : "/browse") },
      { "@type": "ListItem", position: 3, name: v.title, item: `${SITE}/video/${encodeURIComponent(id)}` },
    ],
  };
  const ld = { "@context": "https://schema.org", "@graph": videoLd ? [videoLd, crumbs] : [crumbs] };
  const watch = `/watch?v=${encodeURIComponent(v.video_id)}`;
  const more = await relatedVideos(v.video_id);
  return (
    <article style={{ maxWidth: 860, margin: "0 auto", padding: "16px 0" }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <nav aria-label="Breadcrumb" className="sub small"><Link href="/">Home</Link> / <Link href={v.course ? "/courses" : "/browse"}>{v.course ? "Courses" : "Videos"}</Link></nav>
      <h1>{v.title}</h1>
      {youtube ? (
        <div style={{ aspectRatio: "16 / 9", width: "100%" }}>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.video_id)}`}
            title={v.title}
            loading="lazy"
            allowFullScreen
            allow="encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            style={{ width: "100%", height: "100%", border: 0, borderRadius: 12 }}
          />
        </div>
      ) : v.thumbnail && (
        <Link href={watch}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={v.thumbnail} alt={v.title} width={640} height={360} fetchPriority="high" decoding="async" style={{ width: "100%", height: "auto", borderRadius: 12 }} />
        </Link>
      )}
      <p>{blurb(v)}</p>
      {(v.outcomes?.length ?? 0) > 0 && (
        <>
          <h2>What this video covers</h2>
          <ul>{v.outcomes.slice(0, 6).map((o) => <li key={o}>{o}</li>)}</ul>
        </>
      )}
      {v.bridge && <p>{v.bridge}</p>}
      {(v.evidence?.length ?? 0) > 0 && (
        <>
          <h2>What people said about it</h2>
          <p className="sub small">From public threads where people recommended this video. Quotes belong to their authors.</p>
          <ul>
            {v.evidence.slice(0, 3).map((e) => (
              <li key={e.url}>
                {e.snippet.slice(0, 220)}{e.snippet.length > 220 ? "..." : ""} <small>({e.source}{e.community ? `, ${e.community}` : ""}, <a href={e.url} target="_blank" rel="noopener noreferrer nofollow ugc">thread</a>)</small>
              </li>
            ))}
          </ul>
        </>
      )}
      <p><Link href={watch} className="filter-btn">Watch on GeeksTube</Link></p>
      <p className="credit">Video by <b>{v.channel}</b>. <a href={`https://www.youtube.com/watch?v=${encodeURIComponent(v.video_id)}`} target="_blank" rel="noopener noreferrer nofollow">Watch the original</a>. It belongs to its creator. <Link href="/sources">Credits and takedowns</Link></p>
      <p className="sub small">Channel: {v.channel} · Length: {mins(v.duration)}{v.level ? ` · Level: ${v.level}` : ""}</p>
      {more.length > 0 && (
        <>
          <h2>More videos</h2>
          <ul>
            {more.map((m) => (
              <li key={m.video_id}><Link href={`/video/${encodeURIComponent(m.video_id)}`}>{m.title}</Link> <span className="sub small">by {m.channel}</span></li>
            ))}
          </ul>
        </>
      )}
      <p><Link href="/library">All videos</Link> · <Link href="/courses">More free courses</Link> · <Link href="/roadmaps">Roadmaps</Link> · <Link href="/categories">Browse topics</Link></p>
    </article>
  );
}
