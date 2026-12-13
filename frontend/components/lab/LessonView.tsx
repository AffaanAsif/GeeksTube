"use client";

import FitLab from "./FitLab";
import ListLab from "./ListLab";
import SortLab from "./SortLab";
import TestLab from "./TestLab";

export default function LessonView({ slug }: { slug: string }) {
  if (slug === "linked-list") return <ListLab />;
  if (slug === "sorting") return <SortLab />;
  if (slug === "gradient-descent") return <FitLab />;
  if (slug === "unit-tests") return <TestLab />;
  return null;
}
