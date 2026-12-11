"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import ScrollRow from "@/components/ScrollRow";
import { courseHref, getRecommendedCourses, hoursLabel, type CourseCard } from "@/lib/courselist";

/** The course picture; when it is missing or fails to load, a plain placeholder with the course's first letter. */
function Thumb({ src, title }: { src: string; title: string }) {
  const [bad, setBad] = useState(!src);
  if (bad) return <span className="cthumb-ph" aria-hidden="true">{(title.trim()[0] || "?").toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" width={320} height={180} loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} />;
}

export default function RecommendedCourses() {
  const [courses, setCourses] = useState<CourseCard[] | null>(null);
  useEffect(() => {
    getRecommendedCourses("", 12).then((d) => setCourses(d.courses)).catch(() => setCourses([]));
  }, []);
  if (!courses || courses.length === 0) return null;
  return (
    <section className="shelf">
      <div className="section-head">
        <h3>Recommended courses <span className="sub small">· picked by people, plays right here</span></h3>
      </div>
      <ScrollRow>
        {courses.map((c) => (
          <Link key={c.course_id} href={courseHref(c.course_id)} className="ccard shelf-item">
            <span className="cthumb">
              <Thumb src={c.thumbnail} title={c.title} />
              <span className="cbadge">{c.lectures} lectures</span>
            </span>
            <b className="ctitle">{c.title}</b>
            <span className="sub small">{c.channel}</span>
            <span className="sub small">
              {hoursLabel(c.seconds)}{c.level ? ` · ${c.level}` : ""}
              {c.threads > 0 ? ` · recommended ${c.threads}×` : ""}
            </span>
          </Link>
        ))}
      </ScrollRow>
    </section>
  );
}
