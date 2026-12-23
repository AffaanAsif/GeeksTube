import type { Metadata, Viewport } from "next";
import Shell from "@/components/Shell";
import GoogleOneTap from "@/components/GoogleOneTap";
import CookieNotice from "@/components/CookieNotice";
import SplashHide from "@/components/SplashHide";
import "./globals.css";
import "./trust.css";

const SITE = "https://www.geekstube.tech";
const DESC = "Programming videos that developers actually recommend, taken from real discussions on Hacker News, Stack Exchange and developer forums. Plus free full courses and step-by-step roadmaps.";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark light",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0f" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

export const metadata: Metadata = {
  other: { "google-adsense-account": "ca-pub-3011969752829047" },
  metadataBase: new URL(SITE),
  title: { default: "GeeksTube: programming videos developers actually recommend", template: "%s | GeeksTube" },
  description: DESC,
  applicationName: "GeeksTube",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  openGraph: { type: "website", siteName: "GeeksTube", title: "GeeksTube: programming videos developers actually recommend", description: DESC, locale: "en_US" },
  twitter: { card: "summary_large_image", title: "GeeksTube: programming videos developers actually recommend", description: DESC, creator: "@AsifAffaan" },
  // Paste the Search Console token here (the content="..." value) if you verify with the HTML tag method.
  verification: { google: process.env.NEXT_PUBLIC_GOOGLE_VERIFICATION || undefined },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": SITE + "/#website", url: SITE, name: "GeeksTube", alternateName: ["Geekstube", "geekstube.tech"], description: DESC, inLanguage: "en" },
    { "@type": "Organization", "@id": SITE + "/#org", name: "GeeksTube", alternateName: "Geekstube", url: SITE, logo: SITE + "/logo.svg", image: SITE + "/logo.svg", sameAs: ["https://github.com/AffaanAsif/GeeksTube"], founder: { "@id": SITE + "/#founder" } },
    { "@type": "Person", "@id": SITE + "/#founder", name: "Muhammad Affaan Asif", jobTitle: "Developer and founder of GeeksTube", url: "https://affaanasif.vercel.app", sameAs: ["https://github.com/AffaanAsif", "https://x.com/AsifAffaan", "https://www.linkedin.com/in/muhammad-affaan-asif-994485258/"] },
    { "@type": "WebApplication", "@id": SITE + "/#app", name: "GeeksTube", alternateName: "Geekstube", url: SITE, description: DESC, applicationCategory: "EducationalApplication", operatingSystem: "Any (web browser)", isAccessibleForFree: true, inLanguage: "en", image: SITE + "/opengraph-image", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@id": SITE + "/#founder" }, publisher: { "@id": SITE + "/#org" }, sameAs: ["https://github.com/AffaanAsif/GeeksTube"] },
    { "@type": "SiteNavigationElement", name: "Main pages", hasPart: [["Free courses", "/courses"], ["Roadmaps", "/roadmaps"], ["About", "/about"]].map(([name, p]) => ({ "@type": "WebPage", name, url: SITE + p })) },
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
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3011969752829047"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <div id="splash" className="splash" aria-hidden="true">
          <div className="splash-in">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline className="sp-a" points="6,5 14,12 6,19" pathLength="1" />
              <line className="sp-b" x1="15" y1="19.5" x2="21" y2="19.5" pathLength="1" />
            </svg>
            <b>geekstube</b>
            <i />
          </div>
        </div>
        <script dangerouslySetInnerHTML={{ __html: "window.__splashT=performance.now();try{if(sessionStorage.getItem('gt-splash')){document.documentElement.className+=' splash-skip'}}catch(e){}" }} />
        <SplashHide />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <script
          dangerouslySetInnerHTML={{
            __html: "window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};",
          }}
        />
        <script defer src="/_vercel/insights/script.js" />
        <Shell>{children}</Shell>
        <GoogleOneTap />
        <CookieNotice />
      </body>
    </html>
  );
}
