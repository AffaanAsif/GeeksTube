import type { Metadata } from "next";
import LabHub from "@/components/lab/LabHub";
import { LAB_SLUGS } from "@/lib/labdata";
import "../lab.css";
import "../labsoon.css";

export const metadata: Metadata = {
  title: "Visual Lab: watch code run, line by line",
  description: `${LAB_SLUGS.length} free step-by-step lessons on algorithms, data structures, systems, networks, databases, machine learning and compilers. Watch each program run one line at a time.`,
  alternates: { canonical: "/lab" },
};

export default function LabPage() {
  return <LabHub slugs={LAB_SLUGS} />;
}
