import type { Metadata } from "next";
import LabHome from "@/components/lab/LabHome";
import { SITE } from "@/lib/server";
import "../lab.css";

const DESC = "Step through code one line at a time and watch the picture change: linked lists, sorting, gradient descent and unit tests, in Python, C++, Rust and JavaScript.";

export const metadata: Metadata = {
  title: "Visual Lab: watch code run",
  description: DESC,
  alternates: { canonical: "/lab" },
  openGraph: { type: "website", url: `${SITE}/lab`, title: "Visual Lab: watch code run", description: DESC },
};

export default function LabPage() {
  return <div className="lab"><LabHome /></div>;
}
