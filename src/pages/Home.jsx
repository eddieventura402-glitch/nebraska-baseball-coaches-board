import { NavLink } from 'react-router-dom'
import { ClipboardList, Trophy, ArrowRight, Newspaper, UserRoundPlus } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import BaseballIcon from '../components/BaseballIcon'

const CATEGORIES = [
  {
    to: '/games',
    icon: BaseballIcon,
    title: 'Games & Scrimmages',
    body: 'Find an opponent, or post that you already have one lined up.',
    accent: 'var(--color-primary)',
  },
  {
    to: '/fall-ball',
    icon: UserRoundPlus,
    title: 'Fall Ball',
    body: 'Post open fall ball roster spots. This is the only section with approved-member contact access.',
    accent: 'var(--color-accent)',
  },
  {
    to: '/tryouts',
    icon: ClipboardList,
    title: 'Tryouts',
    body: 'Open roster spots posted by coaches and org directors.',
    accent: 'var(--color-secondary)',
  },
  {
    to: '/tournaments',
    icon: Trophy,
    title: 'Tournaments',
    body: 'Hosting one and need more teams? Get the word out.',
    accent: 'var(--color-accent)',
  },
]

export default function Home() {
  const { gamePosts, fallBallPosts, tryoutPosts, tournamentPosts } = useAppData()
  const previewItems = [
    ...gamePosts.map((post) => ({
      id: `game-${post.id}`,
      title: `Game post${post.ageGroup ? ` · ${post.ageGroup}` : ''}`,
      meta: [post.region, post.city].filter(Boolean).join(' · ') || 'Approved board post',
    })),
    ...fallBallPosts.map((post) => ({
      id: `fallball-${post.id}`,
      title: `Fall ball opening${post.ageGroup ? ` · ${post.ageGroup}` : ''}`,
      meta: [post.region, post.city].filter(Boolean).join(' · ') || 'Approved board post',
    })),
    ...tryoutPosts.map((post) => ({
      id: `tryout-${post.id}`,
      title: `Tryout post${post.ageGroup ? ` · ${post.ageGroup}` : ''}`,
      meta: [post.city, post.complexName].filter(Boolean).join(' · ') || 'Approved board post',
    })),
    ...tournamentPosts.map((post) => ({
      id: `tournament-${post.id}`,
      title: post.title || `Tournament post${post.ageGroup ? ` · ${post.ageGroup}` : ''}`,
      meta: [post.city, post.expirationDate ? `Closes ${post.expirationDate}` : null].filter(Boolean).join(' · ') || 'Approved board post',
    })),
  ]
    .filter(Boolean)
    .slice(0, 3)

  const activeCounts = {
    games: gamePosts.filter((p) => p.status === 'active').length,
    'fall-ball': fallBallPosts.filter((p) => p.status === 'active').length,
    tryouts: tryoutPosts.filter((p) => p.status === 'active').length,
    tournaments: tournamentPosts.filter((p) => p.status === 'active').length,
  }

  return (
    <div>
      <section className="seam-pattern border-b border-[var(--color-border)] bg-[var(--color-bg)]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <div>
            <p className="section-kicker">
              Nebraska youth baseball
            </p>
            <h1 className="font-heading mt-3 max-w-3xl text-5xl font-extrabold leading-[0.94] text-[var(--color-fg)] sm:text-[5.4rem]">
              Find the right coach, team, or open spot faster.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[color:rgba(16,32,51,0.78)]">
              The Nebraska board for scheduling games, posting tryouts, filling tournaments, and finding approved
              coaches without digging through scattered Facebook posts.
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[color:rgba(16,32,51,0.62)]">
              Every coach submits a real team link, like USSSA, Facebook, GameChanger, or a team website, for
              approval. Contact info is only exposed inside Fall Ball posts and only to approved coaches and directors.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <NavLink
                to="/games"
                className="btn-primary px-6 py-3 text-base"
              >
                Browse the board <ArrowRight size={18} />
              </NavLink>
              <NavLink
                to="/how-it-works"
                className="btn-secondary px-6 py-3 text-base"
              >
                How it works
              </NavLink>
            </div>
            <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat value={activeCounts.games} label="Games" />
              <Stat value={activeCounts['fall-ball']} label="Fall Ball" />
              <Stat value={activeCounts.tryouts} label="Tryouts" />
              <Stat value={activeCounts.tournaments} label="Tournaments" />
            </div>
          </div>

          <div className="panel overflow-hidden rounded-lg">
            <div className="border-b border-[#21344f] bg-[var(--color-primary)] px-5 py-4 text-white">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/60">Top board items</p>
                  <h2 className="mt-1 text-xl font-bold uppercase tracking-[0.04em]">Open opportunities</h2>
                </div>
                <Newspaper size={22} className="text-white/72" />
              </div>
            </div>
            <div className="space-y-3 p-4">
              {previewItems.length ? (
                previewItems.map((item) => (
                  <PreviewRow key={item.id} title={item.title} meta={item.meta} />
                ))
              ) : (
                <EmptyPreview />
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold uppercase tracking-[0.03em] text-[var(--color-fg)]">Jump into a feed</h2>
            <p className="mt-1 text-gray-600">Search, filter, and post from one clean workspace.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon
            const key = cat.to.slice(1)
            return (
              <NavLink
                key={cat.to}
                to={cat.to}
                className="panel group flex cursor-pointer overflow-hidden rounded-xl transition duration-200 hover:-translate-y-0.5 hover:border-[var(--color-secondary)]/45"
              >
                <div className="w-1.5 shrink-0" style={{ backgroundColor: cat.accent }} aria-hidden="true" />
                <div className="p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-md bg-[var(--color-muted)]" style={{ color: cat.accent }}>
                    <Icon size={24} />
                  </span>
                  <h3 className="mt-5 text-2xl font-bold uppercase leading-none tracking-[0.03em] text-[var(--color-fg)]">{cat.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-gray-600">{cat.body}</p>
                  <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-gray-400">
                    {activeCounts[key]} active post{activeCounts[key] === 1 ? '' : 's'}
                  </p>
                </div>
              </NavLink>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function Stat({ value, label }) {
  return (
    <div className="sports-stat">
      <p className="text-3xl font-bold text-[var(--color-fg)]">{value}</p>
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-gray-500">{label}</p>
    </div>
  )
}

function PreviewRow({ title, meta }) {
  return (
    <div className="rounded-md border border-[var(--color-border)] bg-white p-4">
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[var(--color-muted)] text-[var(--color-primary)]">
          <Newspaper size={18} />
        </span>
        <div>
          <p className="font-bold leading-snug text-[var(--color-fg)]">{title}</p>
          <p className="mt-1 text-sm text-gray-500">{meta}</p>
        </div>
      </div>
    </div>
  )
}

function EmptyPreview() {
  return (
    <div className="rounded-md border border-dashed border-[var(--color-border)] bg-white/80 p-5">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-[var(--color-fg)]">No live posts yet</p>
      <p className="mt-2 text-sm leading-6 text-gray-600">
        Once approved coaches and directors begin posting, open opportunities will appear here automatically.
      </p>
    </div>
  )
}
