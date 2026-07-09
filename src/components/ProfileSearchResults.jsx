import { ShieldCheck } from 'lucide-react'
import Badge from './Badge'
import ProfileColorTag from './ProfileColorTag'

export default function ProfileSearchResults({
  profiles,
  query,
  showWithoutQuery = false,
  eyebrow = 'Approved teams',
  title = 'Coach directory matches',
  emptyMessage = 'No approved teams match that search yet.',
}) {
  if (!showWithoutQuery && !query?.trim()) return null

  return (
    <section className="mt-6">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="section-kicker">{eyebrow}</p>
          <h2 className="mt-1 text-3xl font-extrabold uppercase leading-none tracking-[0.03em] text-[var(--color-fg)]">{title}</h2>
        </div>
        <span className="post-chip">{profiles.length} result{profiles.length === 1 ? '' : 's'}</span>
      </div>

      {profiles.length === 0 ? (
        <div className="panel rounded-xl p-5 text-sm text-gray-500">
          {emptyMessage}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {profiles.map((profile) => (
            <div key={profile.id} className="post-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <ProfileColorTag color={profile.profileColor} name={profile.teamName} />
                  <p className="mt-3 text-[1.85rem] font-extrabold uppercase leading-none tracking-[0.02em] text-[var(--color-fg)]">{profile.name}</p>
                  <p className="mt-1 text-sm text-gray-500">
                    {profile.role === 'director' ? 'Org Director' : 'Coach'} in {profile.city}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--color-accent)]">
                  <ShieldCheck size={12} />
                  Approved
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Badge variant="primary">{profile.ageGroup}</Badge>
                <Badge>{profile.division}</Badge>
                <Badge>{profile.region}</Badge>
              </div>

              <p className="mt-4 text-sm leading-6 text-[color:rgba(31,45,52,0.72)]">
                This is an approved team profile. Contact information is no longer exposed in the directory. Direct
                contact only appears inside approved Fall Ball posts when a coach chooses to post an opening there.
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
