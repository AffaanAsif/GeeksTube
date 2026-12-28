import type { Metadata, Viewport } from "next";
import Shell from "@/components/Shell";
import GoogleOneTap from "@/components/GoogleOneTap";
import CookieNotice from "@/components/CookieNotice";
import SplashHide from "@/components/SplashHide";
import { SpeedInsights } from "@vercel/speed-insights/next";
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
  keywords: ["GeeksTube", "Geekstube", "geekstube.tech", "free programming videos", "best programming tutorials", "free coding courses", "full length programming courses", "learn to code free", "developer recommended videos", "programming roadmaps", "step by step learning paths", "computer science courses free", "MIT OpenCourseWare", "Harvard CS50", "Stanford lectures", "freeCodeCamp", "data structures and algorithms", "system design", "operating systems", "databases", "machine learning", "web development", "Python", "JavaScript", "Java", "C++", "Rust", "Go", "SQL", "Git", "Linux command line", "DevOps", "cloud computing", "cybersecurity", "LeetCode alternative", "practice terminal online", "timestamped video notes", "AI quiz generator", "coding interview preparation", "YouTube alternative for programmers", "curated programming videos", "Hacker News recommended videos", "Stack Overflow recommended tutorials", "learn programming without ads clutter", "free developer education", "Visual Lab coding animations"],
  authors: [{ name: "Muhammad Affaan Asif", url: "https://affaanasif.vercel.app" }],
  category: "education",
  alternates: { canonical: SITE },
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
    { "@type": "WebApplication", "@id": SITE + "/#app", name: "GeeksTube", alternateName: "Geekstube", url: SITE, description: DESC, applicationCategory: "EducationalApplication", operatingSystem: "Any (web browser)", isAccessibleForFree: true, featureList: ["Free full-length programming courses and university lectures", "Step-by-step roadmaps with free videos, reading and a final project", "Programming videos recommended by developers on Hacker News and Stack Exchange", "Short vertical coding videos", "Describe a problem and get videos that explain it", "AI-written quizzes on any topic (can contain mistakes)", "Offline practice terminal for Linux, Git, Python, JavaScript and SQL", "Timestamped notes and segments inside videos", "Playlists, liked videos, history and watch later", "Dark and light themes", "No account required; optional sign in with Google or GitHub"], keywords: "free programming videos, programming courses, coding roadmaps, computer science, data structures, algorithms, system design, Python, JavaScript, SQL, Git, Linux", inLanguage: "en", image: SITE + "/opengraph-image", offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, author: { "@id": SITE + "/#founder" }, publisher: { "@id": SITE + "/#org" }, sameAs: ["https://github.com/AffaanAsif/GeeksTube"] },
    { "@type": "SiteNavigationElement", name: "Main pages", hasPart: [["Free programming courses", "/courses"], ["Learn Linux for free", "/topics/linux"], ["Learn Python for free", "/topics/python"], ["Developer roadmaps", "/roadmaps"], ["Short coding videos", "/shorts"], ["Fix a coding error with a video", "/problems"], ["Programming quizzes", "/quiz"], ["Practice terminal", "/terminal"], ["Visual Lab: watch code run", "/lab"], ["Videos by topic", "/categories"], ["Open source repos", "/repos"], ["How GeeksTube works", "/how-it-works"], ["Common questions", "/faq"], ["About GeeksTube", "/about"], ["Contact", "/contact"]].map(([name, p]) => ({ "@type": "WebPage", name, url: SITE + p })) },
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
        <script dangerouslySetInnerHTML={{ __html: "window.__splashT=performance.now();" }} />
        <SplashHide />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <script
          dangerouslySetInnerHTML={{
            __html: "window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};",
          }}
        />
        <script defer src="/_vercel/insights/script.js" />
        {/* Google Tag Manager: the container holds Google Analytics */}
        <script
          dangerouslySetInnerHTML={{
            __html: "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','GTM-KX4LKVBD');",
          }}
        />
        <Shell>{children}</Shell>
        <GoogleOneTap />
        <CookieNotice />
        <SpeedInsights />
      </body>
    </html>
  );
}
