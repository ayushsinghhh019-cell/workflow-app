import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Work Flow AI — Cognitive Performance & Focus Operating System',
  description: 'The all-in-one performance operating system for high-stakes students and deep-work professionals. Features AI error matrix, anti-distraction Zen lock, and attendance optimization.',
  manifest: '/manifest.json',
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },
  applicationName: 'Work Flow AI',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Work Flow AI',
  },
};

export const viewport: Viewport = {
  themeColor: '#030014',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className="bg-[#030014] text-white selection:bg-purple-500 selection:text-white">
        {children}
      </body>
    </html>
  );
}
