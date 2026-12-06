"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { courseHref, getRecommendedCourses, hoursLabel, type CourseCard } from "@/lib/courselist";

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
      <div className="shelf-row">
        {courses.map((c) => (
          <Link key={c.course_id} href={courseHref(c.course_id)} className="ccard shelf-item">
            <span className="cthumb">
              {c.thumbnail ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.thumbnail} alt="" loading="lazy" /> : null}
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
      </div>
    </section>
  );
}
