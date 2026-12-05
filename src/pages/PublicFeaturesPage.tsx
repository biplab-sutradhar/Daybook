import { Activity, CalendarDays, CheckSquare, Download, Inbox, Keyboard, Layers3, MoonStar, NotebookPen, NotebookTabs, Sparkles, Target } from 'lucide-react';

import { APP_NAME } from '../lib/constants';
import { Button } from '../components/ui';

const features = [
  {
    icon: CheckSquare,
    title: 'To-dos that stay organized',
    description: 'Capture tasks, set priorities and due dates, and keep an eye on what needs attention.',
  },
  {
    icon: NotebookTabs,
    title: 'Notes and nested topics',
    description: 'Group ideas into topic pages and subpages, write checklists, and link related notes together.',
  },
  {
    icon: Inbox,
    title: 'A quick-capture inbox',
    description: 'Save thoughts before they slip away, then turn them into tasks, notes, or goals when you are ready.',
  },
  {
    icon: Target,
    title: 'Goals connected to your work',
    description: 'Track longer-term goals alongside the tasks and everyday work that move them forward.',
  },
  {
    icon: CalendarDays,
    title: 'A daily log',
    description: 'Write daily entries, browse them by date, and use optional prompts to reflect.',
  },
  {
    icon: Sparkles,
    title: 'A focused view of today',
    description: 'Bring current priorities, tasks, and your daily log together in one place.',
  },
  {
    icon: Activity,
    title: 'Activity and reviews',
    description: 'See recent progress and capture daily or weekly reflections to help plan what comes next.',
  },
  {
    icon: NotebookPen,
    title: 'Classic notes',
    description: 'Keep standalone notes with tags and favorites, in addition to notes organized by topic.',
  },
  {
    icon: Download,
    title: 'Data exports',
    description: 'Download your workspace as JSON, or export topics, classic notes, and daily logs as Markdown.',
  },
  {
    icon: Keyboard,
    title: 'Quick capture and shortcuts',
    description: 'Open quick capture from anywhere and use keyboard shortcuts to move faster.',
  },
  {
    icon: MoonStar,
    title: 'Light and dark themes',
    description: 'Choose a comfortable appearance, with layouts designed for desktop and mobile.',
  },
  {
    icon: Layers3,
    title: 'Try it without an account',
    description: 'Explore the workspace and add sample data as a guest. Guest changes stay in this browser and are not uploaded.',
  },
];

export function PublicFeaturesPage({
  onExplore,
  onBack,
  onSignIn,
  backLabel,
}: {
  onExplore: () => void;
  onBack: () => void;
  onSignIn?: () => void;
  backLabel: string;
}) {
  return (
    <main className="min-h-screen bg-stone-50 px-4 py-6 text-stone-900 dark:bg-stone-950 dark:text-stone-100 sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-3">
          <a href="#/" onClick={(event) => { event.preventDefault(); onBack(); }} className="flex items-center gap-2.5 font-semibold tracking-tight">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900">
              <Layers3 size={20} />
            </span>
            {APP_NAME}
          </a>
          <Button onClick={onBack}>{backLabel}</Button>
        </header>

        <section className="relative mt-8 overflow-hidden rounded-[2rem] bg-stone-900 px-6 py-12 text-white dark:bg-stone-900 sm:px-12 sm:py-16">
          <div aria-hidden="true" className="absolute -right-20 -top-32 h-96 w-96 rounded-full border border-white/10" />
          <div aria-hidden="true" className="absolute -right-4 -top-16 h-64 w-64 rounded-full border border-white/10" />
          <div className="relative max-w-3xl">
            <p className="text-xs font-medium tracking-[0.18em] text-amber-300 uppercase">A calmer way to get things done</p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.045em] sm:text-6xl">
              Make space for what matters.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-stone-300 sm:text-lg">
              {APP_NAME} brings your notes, plans, daily priorities, and reflections together in one thoughtful workspace.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button variant="primary" onClick={onExplore}>Explore the workspace</Button>
              {onSignIn && <Button className="border border-white/20 bg-white/5 text-white hover:bg-white/10" onClick={onSignIn}>Sign in to save online</Button>}
            </div>
            <p className="mt-4 text-sm text-stone-400">No account is needed to explore. Guest changes stay in this browser.</p>
          </div>
        </section>

        <section className="py-12 sm:py-16" aria-labelledby="features-heading">
          <div className="mb-7 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.15em] text-stone-500 uppercase">Everything in one workspace</p>
            <h2 id="features-heading" className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Features made for everyday thinking</h2>
            <p className="mt-3 text-sm leading-6 text-stone-600 dark:text-stone-400">
              Plan what is next, keep useful context close, and make room to reflect on what you have done.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <li key={title} className="surface min-h-44 p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-stone-600 dark:text-stone-400">{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 py-6 text-sm text-stone-500 dark:border-stone-800 dark:text-stone-400">
          <p>Try it first, create an account only when you want cloud storage.</p>
          <Button variant="ghost" onClick={onBack}>{backLabel}</Button>
          <p className="w-full border-t border-stone-200 pt-4 text-center text-xs dark:border-stone-800">
            Built by{' '}
            <a href="https://biplab-portfolio.vercel.app/" target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2 hover:text-stone-900 dark:hover:text-stone-200">
              Biplab
            </a>
          </p>
        </footer>
      </div>
    </main>
  );
}
