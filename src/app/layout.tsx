import type { Metadata, Viewport } from 'next';
import './globals.css';

const BASE_URL = 'https://studyflow-silk-three.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Work Flow AI — Cognitive Performance & Focus Operating System',
    template: '%s | Work Flow AI',
  },
  description:
    'The all-in-one performance operating system for high-stakes students (JEE, NEET, CBSE, UPSC) and deep-work professionals. Features AI Error Matrix, Focus Duel 1v1, Zen lock timer, and Bunk Meter attendance optimizer.',
  keywords: [
    'Work Flow AI',
    'study timer',
    'JEE study planner',
    'NEET focus app',
    'UPSC study tracker',
    'AI mistake notebook',
    'attendance tracker bunk meter',
    'pomodoro focus duel',
    'student productivity OS',
  ],
  authors: [{ name: 'Ayush Raj' }],
  creator: 'Ayush Raj',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: BASE_URL,
    siteName: 'Work Flow AI',
    title: 'Work Flow AI — Cognitive Performance & Focus Operating System',
    description:
      'Gamified study OS for JEE, NEET, CBSE & UPSC aspirants. AI Error Matrix, 1v1 Focus Duels, Zen Lock Timer, and Bunk Meter.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Work Flow AI — Cognitive Performance & Focus Operating System',
    description:
      'Gamified study OS for JEE, NEET, CBSE & UPSC aspirants. AI Error Matrix, 1v1 Focus Duels, Zen Lock Timer, and Bunk Meter.',
  },
  verification: {
    google: 'fukK6CEDgdBXraDhDAQzLm4EKnq_wC9h-i78swZVbBA',
  },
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
    <html lang="en" data-theme="light">
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="manifest" href="/manifest.json" />
        {/* Anti-flash: apply saved theme before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('workflow_theme');if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');document.documentElement.classList.add('dark');}else{document.documentElement.setAttribute('data-theme','light');document.documentElement.classList.add('light');}}catch(e){}})();`
          }}
        />
      </head>
      <body className="selection:bg-indigo-200 selection:text-indigo-900" style={{ background: 'var(--color-bg-base)', color: 'var(--color-text-primary)' }}>
        {children}
      </body>
    </html>
  );
}
