import { Suspense } from "react";

// This page reads the URL query in the browser. The boundary lets it render on the client without breaking navigation.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={null}>{children}</Suspense>;
}
