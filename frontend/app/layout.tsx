import type { Metadata } from "next";
import { Suspense } from "react";
import Shell from "@/components/Shell";
import "./globals.css";
import "./trust.css";

const SITE = "https://www.geekstube.tech";
const DESC = "GeeksTube is a free home for learning tech without the noise: programming videos and full courses that developers recommend, with roadmaps, labs and answers to real problems.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "GeeksTube: free programming courses, videos and roadmaps", template: "%s | GeeksTube" },
  description: DESC,
  applicationName: "GeeksTube",
  keywords: ["learn programming", "free programming courses", "best coding videos", "developer roadmaps", "tech tutorials", "full courses"],
  alternates: { canonical: "/" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  openGraph: { type: "website", url: SITE, siteName: "GeeksTube", title: "GeeksTube: free programming courses, videos and roadmaps", description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: "GeeksTube", description: DESC },
  // Paste the Search Console token here (the content="..." value) if you verify with the HTML tag method.
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || undefined },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#website", url: SITE, name: "GeeksTube", alternateName: ["Geekstube", "geekstube.tech"], description: DESC, inLanguage: "en",
      potentialAction: { "@type": "SearchAction", target: SITE + "/results?q={search_term_string}", "query-input": "required name=search_term_string" } },
    { "@type": "Organization", "@id": SITE + "/#org", name: "GeeksTube", alternateName: "Geekstube", url: SITE, logo: SITE + "/logo.svg", image: SITE + "/logo.svg", sameAs: ["https://github.com/AffaanAsif/GeeksTube"], founder: { "@type": "Person", name: "Muhammad Affaan Asif" } },
    { "@type": "WebApplication", "@id": SITE + "/#app", name: "GeeksTube", alternateName: "Geekstube", url: SITE, description: DESC, applicationCategory: "EducationalApplication", operatingSystem: "Any (web browser)", isAccessibleForFree: true, inLanguage: "en", image: SITE + "/opengraph-image", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@type": "Person", name: "Muhammad Affaan Asif", url: "https://github.com/AffaanAsif" }, sameAs: ["https://github.com/AffaanAsif/GeeksTube"] },
    { "@type": "SiteNavigationElement", name: "Main pages", hasPart: [["Free courses", "/courses"], ["Learn", "/learn"], ["Roadmaps", "/roadmaps"], ["Pre-programming course", "/learn/pre-programming"], ["About", "/about"]].map(([name, p]) => ({ "@type": "WebPage", name, url: SITE + p })) },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{var t=localStorage.getItem('gt-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}",
          }}
        />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <Suspense fallback={null}>
          <Shell>{children}</Shell>
        </Suspense>
      </body>
    </html>
  );
}
