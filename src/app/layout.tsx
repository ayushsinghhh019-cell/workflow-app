import type { Metadata, Viewport } from 'next';
import './globals.css';

const BASE_URL = 'https://studyflow-silk-three.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: 'Study Flow AI — Cognitive Performance & Focus Operating System',
    template: '%s | Study Flow AI',
  },
  description:
    'The all-in-one performance operating system for students. Features Focus Sanctuary, Focus Shield, Mistake Vault, Focus Duel, Planner, AI Tutor, and Attendance Intelligence.',
  keywords: [
    'Study Flow AI',
    'StudyFlow AI',
    'Focus Shield',
    'study timer',
    'JEE study planner',
    'NEET focus app',
    'UPSC study tracker',
    'AI mistake vault',
    'attendance intelligence',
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
    siteName: 'Study Flow AI',
    title: 'Study Flow AI — Cognitive Performance & Focus Operating System',
    description:
      'Focus operating system for JEE, NEET, CBSE & UPSC aspirants. Focus Sanctuary, Mistake Vault, 1v1 Focus Duels, and Attendance Intelligence.',
    images: ['/logo.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Study Flow AI — Cognitive Performance & Focus Operating System',
    description:
      'Focus operating system for JEE, NEET, CBSE & UPSC aspirants. Focus Sanctuary, Mistake Vault, 1v1 Focus Duels, and Attendance Intelligence.',
    images: ['/logo.png'],
  },
  verification: {
    google: 'fukK6CEDgdBXraDhDAQzLm4EKnq_wC9h-i78swZVbBA',
  },
  manifest: '/manifest.json',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  applicationName: 'Study Flow AI',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Study Flow AI',
  },
};

export const viewport: Viewport = {
  themeColor: '#FAF8F3',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="light">
      <head>
        <link rel="icon" href="/logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/logo.png" />
        <link rel="manifest" href="/manifest.json" />
        {/* Anti-flash: apply saved theme before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('workflow_theme');if(t==='dark'){document.documentElement.setAttribute('data-theme','dark');document.documentElement.classList.add('dark');}else{document.documentElement.setAttribute('data-theme','light');document.documentElement.classList.add('light');}}catch(e){}})();`
          }}
        />
      </head>
      <body style={{ background: 'var(--surface-0)', color: 'var(--text-1)' }}>
        {children}
      </body>
    </html>
  );
}
