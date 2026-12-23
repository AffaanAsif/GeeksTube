import type { Metadata } from "next";
import LabHome from "@/components/lab/LabHome";
import ComingSoon from "@/components/lab/ComingSoon";
import "../lab.css";
import "../labsoon.css";

// Flip to true to open the Visual Lab to everyone.
const LIVE = false;

const DESC = "Step through code one line at a time and watch the picture change: linked lists, sorting, gradient descent and unit tests, in Python, C++, Rust and JavaScript.";

export const metadata: Metadata = LIVE
  ? { title: "Visual Lab: watch code run", description: DESC, alternates: { canonical: "/lab" } }
  : { title: "Visual Lab: coming soon", robots: { index: false, follow: false } };

export default function LabPage() {
  if (LIVE) return <div className="lab"><LabHome /></div>;
  return <ComingSoon />;
}
