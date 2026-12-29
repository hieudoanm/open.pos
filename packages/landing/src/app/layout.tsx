import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { FC, ReactNode } from 'react';
import Footer from '@/components/molecules/Footer';
import Navbar from '@/components/molecules/Navbar';
import './globals.css';

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('open-pos-theme');if(!t){t='open-pos-light';}document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

const inter = Inter({ subsets: ['latin'] });

const GITHUB = 'https://github.com/hieudoanm/open.pos';
const NAV_LINKS = [
  { label: 'Features', href: '/#features' },
  { label: 'Control', href: '/#security' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Install', href: '/#install' },
];

const DESCRIPTION =
  'Open POS is a clean-room, local-first restaurant point-of-sale workspace for register operations, tables, kitchen routing, inventory, customers, reservations and reports.';

const BASE = process.env.NODE_ENV === 'production' ? '/open.pos' : '';

export const metadata: Metadata = {
  metadataBase: new URL('https://hieudoanm.github.io/open.pos/'),
  title: {
    default: 'Open POS — restaurant operations, end to end',
    template: '%s — open.pos',
  },
  description: DESCRIPTION,
  keywords: [
    'point of sale',
    'open source pos',
    'restaurant pos',
    'f&b operations',
    'kitchen display',
    'inventory',
    'vietnam restaurant',
  ],
  authors: [{ name: 'hieudoan', url: 'https://github.com/hieudoanm/open.pos' }],
  category: 'business',
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: 'any' },
      { url: `${BASE}/favicon.svg`, type: 'image/svg+xml' },
    ],
  },
  openGraph: {
    siteName: 'Open POS',
    type: 'website',
    title: 'Open POS — restaurant operations, end to end',
    description: DESCRIPTION,
    url: 'https://hieudoanm.github.io/open.pos/',
    images: ['/og.png'],
  },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
};

const JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'Open POS',
      url: 'https://hieudoanm.github.io/open.pos/',
      description: DESCRIPTION,
    },
    {
      '@type': 'WebApplication',
      name: 'Open POS',
      applicationCategory: 'BusinessApplication',
      description:
        'Clean-room local-first restaurant POS workspace — register, tables, kitchen display, inventory, customers, reservations and reports.',
      url: 'https://hieudoanm.github.io/open.pos/',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
};

interface RootLayoutProps {
  children: ReactNode;
}

const RootLayout: FC<RootLayoutProps> = ({ children }) => (
  <html
    lang="en"
    data-theme="open-pos-light"
    suppressHydrationWarning
    className={`scroll-smooth antialiased motion-reduce:scroll-auto ${inter.className}`}>
    <body className="bg-base-100 text-base-content m-0 leading-relaxed">
      <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }}
      />
      <Navbar name="Open POS" links={NAV_LINKS} githubUrl={GITHUB} />
      {children}
      <Footer
        name="open.pos"
        tagline="Clean-room open-source restaurant POS"
        githubUrl={GITHUB}
      />
    </body>
  </html>
);

export default RootLayout;
