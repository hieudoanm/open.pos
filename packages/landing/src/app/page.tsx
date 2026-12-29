import type { Metadata, NextPage } from 'next';
import type { FC } from 'react';
import Features, { type Feature } from '@/components/molecules/Features';
import Hero from '@/components/molecules/Hero';
import SectionHead from '@/components/molecules/SectionHead';
import {
  PiCalendarCheck,
  PiChartLineUp,
  PiCheck,
  PiCoffee,
  PiCookingPot,
  PiGithubLogo,
  PiPackage,
  PiStorefront,
  PiTable,
  PiUsers,
} from 'react-icons/pi';
import { integrations, modules, reportFamilies, workflow } from '@/lib/content';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

const GITHUB = 'https://github.com/hieudoanm/open.pos';
const BASE = process.env.NODE_ENV === 'production' ? '/open.pos' : '';

type TokKind = 'prompt' | 'cmd' | 'flag' | 'dim' | 'ok' | 'out';

interface Tok {
  t: string;
  c?: TokKind;
}

const TK: Record<TokKind, string> = {
  prompt: 'text-neutral-content/50 select-none',
  cmd: 'font-semibold text-white',
  flag: 'text-gray-300',
  dim: 'text-neutral-content/50',
  ok: 'text-gray-200',
  out: 'text-gray-200',
};

const Terminal: FC<{ lines: Tok[][]; caption?: string }> = ({
  lines,
  caption,
}) => (
  <div className="mockup-code w-full text-left">
    {caption && (
      <div className="bg-neutral text-neutral-content/60 px-4 py-2 text-xs">
        {caption}
      </div>
    )}
    {lines.map((line, i) => {
      const prompt = line[0]?.c === 'prompt' ? line[0].t.trim() : null;
      const tokens = prompt ? line.slice(1) : line;
      return (
        <pre key={i} {...(prompt ? { 'data-prefix': prompt } : {})}>
          <code>
            {tokens.map((tok, j) => (
              <span key={j} className={TK[tok.c ?? 'ok']}>
                {tok.t}
              </span>
            ))}
          </code>
        </pre>
      );
    })}
  </div>
);

const FEATURE_ICONS = [
  PiStorefront,
  PiTable,
  PiCookingPot,
  PiCoffee,
  PiPackage,
  PiUsers,
  PiCalendarCheck,
  PiChartLineUp,
];

const FEATURES: Feature[] = modules.map((module, index) => ({
  title: module.title,
  body: `${module.summary} ${module.points.join(' · ')}`,
  icon: FEATURE_ICONS[index % FEATURE_ICONS.length],
}));

const CONTROL_POINTS = [
  'Orders must contain valid active menu items before they can be sent',
  'Modifier groups enforce required size, sweetness and topping selections',
  'Kitchen-started lines cannot be silently edited; corrections stay explicit',
  'Payment validates unresolved production work, total tender and recipe stock',
  'Local-first demo data stays in the browser or desktop webview unless exported',
  'Exports preserve a portable JSON workspace for backup, review and migration',
];

const REPORTS = reportFamilies;
const INTEGRATIONS = integrations;

const INSTALL_LINES: Tok[][] = [
  [
    { t: '$ ', c: 'prompt' },
    { t: 'git', c: 'cmd' },
    { t: ' clone https://github.com/hieudoanm/open.pos', c: 'dim' },
  ],
  [
    { t: '$ ', c: 'prompt' },
    { t: 'cd', c: 'cmd' },
    { t: ' open.pos', c: 'dim' },
  ],
  [
    { t: '$ ', c: 'prompt' },
    { t: 'pnpm', c: 'cmd' },
    { t: ' install', c: 'dim' },
  ],
  [
    { t: '$ ', c: 'prompt' },
    { t: 'pnpm', c: 'cmd' },
    { t: ' dev', c: 'dim' },
  ],
  [
    { t: 'landing', c: 'out' },
    { t: ' → :3000 · POS app → :3300', c: 'dim' },
  ],
];

const Home: NextPage = () => (
  <main id="top">
    <Hero
      title="Restaurant operations, from order to close."
      description="A clean-room point-of-sale workspace informed by Vietnamese F&B operations: register, tables, modifiers, kitchen routing, recipe inventory, reservations, customer loyalty, online channels and shift reporting."
      primary={{ label: 'Explore the modules', href: '#features' }}
      secondary={{ label: 'Source on GitHub', href: GITHUB, external: true }}
      stats={[
        { value: '8+', label: 'operational modules' },
        { value: '4-step', label: 'controlled close' },
        { value: '100%', label: 'local-first demo' },
      ]}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static product preview */}
      <img
        src={`${BASE}/dashboard.svg`}
        alt="Open POS dashboard preview showing live orders, kitchen queues, table status, inventory alerts and shift metrics"
        width={1200}
        height={820}
        className="border-base-300 w-full rounded-2xl border shadow-xl"
      />
    </Hero>

    <Features
      title="A complete front-of-house and back-of-house system"
      description="The feature model covers the operational breadth restaurants, cafes and drink shops expect, while the implementation remains original, inspectable and open source."
      features={FEATURES}
    />

    <section id="security" className="bg-base-200 scroll-mt-20 py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <SectionHead
          title="Control is architectural, not bolted on"
          description="Service automation is useful only when staff can inspect order state, control corrections, reconcile cash and understand inventory movement. Open POS is designed around that operating principle."
        />
        <div className="grid gap-10 lg:grid-cols-2">
          <ul className="mx-auto flex w-full max-w-2xl flex-col gap-3">
            {CONTROL_POINTS.map((point) => (
              <li
                key={point}
                className="text-base-content/60 flex items-start gap-3">
                <PiCheck className="text-primary mt-1 h-5 w-5 shrink-0" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <div className="card border-base-300 bg-base-100 border p-6">
            <h3 className="text-base-content m-0 mb-4 text-lg font-bold">
              Report families
            </h3>
            <div className="flex flex-wrap gap-2">
              {REPORTS.map((report) => (
                <span key={report} className="badge badge-outline badge-lg">
                  {report}
                </span>
              ))}
            </div>
            <h3 className="text-base-content m-0 mt-8 mb-4 text-lg font-bold">
              Connection model
            </h3>
            <ul className="space-y-2 text-sm">
              {INTEGRATIONS.map((integration) => (
                <li key={integration} className="flex items-start gap-2">
                  <PiCheck className="text-success mt-0.5 shrink-0" />
                  <span className="text-base-content/60">{integration}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section id="how-it-works" className="scroll-mt-20 py-20">
      <div className="mx-auto w-full max-w-6xl px-5">
        <SectionHead
          title="How it works"
          description="A controlled close in four reviewable steps."
        />
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {workflow.map((step) => (
            <article
              key={step.step}
              className="card border-base-300 bg-base-100 border p-6">
              <span className="text-primary mb-2 block font-mono text-sm font-semibold">
                {step.step}
              </span>
              <h3 className="text-base-content m-0 mb-2 text-lg leading-tight text-balance">
                {step.title}
              </h3>
              <p className="text-base-content/60 text-sm">{step.detail}</p>
              <code className="bg-base-200 border-base-300 text-base-content/60 mt-4 block rounded-lg border px-3 py-2 font-mono text-xs break-all">
                human-approved · audit logged
              </code>
            </article>
          ))}
        </div>
      </div>
    </section>

    <section id="install" className="bg-base-200 scroll-mt-20 py-20">
      <div className="mx-auto w-full max-w-3xl px-5 text-center">
        <SectionHead
          title="Run it locally"
          description="Install the pnpm workspace and start the static landing site plus the local-first POS application. No remote ordering service is required for the demo."
        />
        <Terminal lines={INSTALL_LINES} caption="Install" />
        <p className="text-base-content/60 mt-5 text-sm">
          Open POS is a clean-room implementation informed by public product
          research. It does not copy proprietary code, copy, artwork or trade
          dress. See the{' '}
          <a
            href={`${GITHUB}#readme`}
            target="_blank"
            rel="noreferrer"
            className="text-primary font-semibold">
            README
          </a>{' '}
          for the monorepo overview.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="#features" className="btn btn-primary btn-lg">
            Explore features
          </a>
          <a
            href={GITHUB}
            target="_blank"
            rel="noreferrer"
            className="btn btn-outline btn-lg">
            <PiGithubLogo className="h-5 w-5" />
            Source on GitHub
          </a>
        </div>
      </div>
    </section>
  </main>
);

export default Home;
