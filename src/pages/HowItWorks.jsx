import { NavLink } from 'react-router-dom'
import { UserPlus, ShieldCheck, MessageSquareText, CheckCircle2, ArrowRight } from 'lucide-react'

const STEPS = [
  {
    icon: UserPlus,
    title: '1. Create your profile',
    body: 'Add your name, team, age group, division, region, and a profile color — no logo needed, the color is your visual tag on every post.',
  },
  {
    icon: ShieldCheck,
    title: '2. Get approved',
    body: "Submit a real team link, like your USSSA page, Facebook page, GameChanger, or team website. An admin uses that link to confirm you are who you say you are before you can post.",
  },
  {
    icon: MessageSquareText,
    title: '3. Post and search',
    body: 'Once approved, post to Games, Fall Ball, Tryouts, or Tournaments and search by age group, division, region, or city. Contact information is only shown inside approved Fall Ball posts.',
  },
  {
    icon: CheckCircle2,
    title: '4. Keep it clean',
    body: 'Found an opponent or filled your roster? Mark the post as filled or delete it so the board stays useful for everyone else.',
  },
]

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Process</p>
      <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">How It Works</h1>
      <p className="mt-2 max-w-3xl leading-7 text-gray-600">
        A place for Nebraska youth and travel baseball coaches to line up games, scrimmages, tryouts, and
        tournaments — without digging through Facebook group posts.
      </p>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {STEPS.map((step) => {
          const Icon = step.icon
          return (
            <div key={step.title} className="panel flex gap-4 rounded-xl p-5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)]">
                <Icon size={20} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-[var(--color-fg)]">{step.title}</h2>
                <p className="mt-1 text-sm leading-6 text-gray-600">{step.body}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-8 rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5">
        <p className="font-extrabold text-[var(--color-fg)]">A reminder as you use the board:</p>
        <p className="mt-1 text-gray-600">
          Once a game's set, your roster's full, or your tryout's done, mark it filled or delete it. Verified teams
          and keeping direct contact limited to Fall Ball openings are what keep this more useful than a Facebook group.
        </p>
      </div>

      <NavLink
        to="/signup"
        className="btn-primary mt-8"
      >
        Create your profile <ArrowRight size={16} />
      </NavLink>
    </div>
  )
}
