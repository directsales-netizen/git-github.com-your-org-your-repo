import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import VisitorTracker from '@/components/VisitorTracker';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-space-grotesk',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-inter',
});

export const metadata: Metadata = {
  title: 'Premium TechNoir — Premium Technology. Smarter Value. Sustainable Impact.',
  description:
    'Shop professionally tested, responsibly sourced refurbished MacBooks, iPhones, iPads, and more — backed by honest grading and a 30-day warranty.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${spaceGrotesk.variable} ${inter.variable} h-full`}>
      <body className="flex min-h-full flex-col">
        {children}
        <VisitorTracker />
        {/* Vercel Web Analytics only works when hosted on Vercel; elsewhere (Cloudflare) its script 404s. The site's own VisitorTracker analytics run everywhere. */}
        {process.env.VERCEL ? <Analytics /> : null}
      </body>
    </html>
  );
}
