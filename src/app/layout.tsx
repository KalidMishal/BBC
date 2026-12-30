import type { Metadata } from "next";
import "./globals.css";
import { PodcastPlayerProvider } from "../context/PodcastPlayerContext";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
        : process.env.VERCEL_URL
        ? `https://${process.env.VERCEL_URL}`
        : "https://bbc-beryl.vercel.app")
  ),
  title: "Washington States News - Breaking News, World News, US News, Sports, Business & Analysis",
  description: "Visit Washington States News for breaking news, analysis, features, video and audio from our global team of journalists.",
  icons: {
    icon: "/fav-icon.jpg?v=2",
    shortcut: "/fav-icon.jpg?v=2",
    apple: "/fav-icon.jpg?v=2",
  },
  openGraph: {
    title: "Washington States News",
    description: "Breaking News, World News, US News, Sports, Business & Analysis",
    type: "website",
    images: [
      {
        url: "/thumbnail.jpg",
        width: 1200,
        height: 630,
        alt: "Washington States News",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Washington States News",
    description: "Breaking News, World News, US News, Sports, Business & Analysis",
    images: ["/thumbnail.jpg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "if ('scrollRestoration' in history) { history.scrollRestoration = 'manual'; }",
          }}
        />
      </head>
      <body className="min-h-screen bg-white text-neutral-900 font-sans antialiased" suppressHydrationWarning>
        <PodcastPlayerProvider>{children}</PodcastPlayerProvider>
      </body>
    </html>
  );
}
