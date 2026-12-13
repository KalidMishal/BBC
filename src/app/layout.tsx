import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BBC Home - Breaking News, World News, US News, Sports, Business, Innovation, Climate, Culture, Travel, Video & Audio",
  description: "Visit BBC for breaking news, analysis, features, video and audio from our global team of journalists across the UK and around the world.",
  icons: {
    icon: "/fav-icon.jpg?v=2",
    shortcut: "/fav-icon.jpg?v=2",
    apple: "/fav-icon.jpg?v=2",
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
        {children}
      </body>
    </html>
  );
}
