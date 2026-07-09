import { useMemo, useState } from 'react'
import { Plus, Users, Clock3, ExternalLink } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import SearchFilterBar, { emptyFilters } from '../components/SearchFilterBar'
import PostCardShell from '../components/PostCardShell'
import NewTournamentPostModal from '../components/NewTournamentPostModal'
import { filterPosts, daysUntil } from '../lib/filterPosts'

export default function TournamentFeed() {
  const { tournamentPosts, profileById, addTournamentPost, markTournamentFilled, deleteTournamentPost, isApprovedMember, isPending } = useAppData()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const [showModal, setShowModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const filtered = useMemo(
    () => filterPosts(tournamentPosts, { query, filters, profileById }),
    [tournamentPosts, query, filters, profileById]
  )

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-kicker">Events</p>
          <h1 className="mt-1 text-4xl font-extrabold uppercase leading-none tracking-[0.03em] text-[var(--color-fg)] sm:text-5xl">Tournaments</h1>
          <p className="mt-2 max-w-2xl text-gray-600">Hosting one and need more teams? Post it here.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          disabled={!isApprovedMember}
          className="btn-primary"
        >
          <Plus size={16} /> {isApprovedMember ? 'Post a tournament' : 'Approved members can post'}
        </button>
      </div>

      {!isApprovedMember && (
        <p className="mt-4 rounded-lg border border-[var(--color-border)] bg-white px-4 py-3 text-sm text-gray-600">
          {isPending
            ? 'Your profile is pending approval. You can browse the board now and start posting once approved.'
            : 'Browse is public. Posting is available after you verify your email and your coach profile is approved.'}
        </p>
      )}
      {errorMessage && <p className="mt-4 rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{errorMessage}</p>}

      <div className="mt-6">
        <SearchFilterBar query={query} onQueryChange={setQuery} filters={filters} onFiltersChange={setFilters} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filtered.length === 0 && (
          <p className="panel col-span-full rounded-xl py-12 text-center text-gray-500">No tournaments match your search yet. Try clearing a filter.</p>
        )}
        {filtered.map((post) => {
          const days = daysUntil(post.expirationDate)
          return (
            <PostCardShell
              key={post.id}
              post={post}
              title={post.title}
              badges={[post.ageGroup, post.contactOverride ? `${post.contactOverride} only` : null].filter(Boolean)}
              onMarkFilled={() => markTournamentFilled(post.id)}
              onDelete={() => deleteTournamentPost(post.id)}
            >
              <p className="text-[15px] leading-7 text-[color:rgba(31,45,52,0.78)]">{post.notes}</p>
              <div className="mt-4 space-y-2.5">
                <p className="meta-row"><Users size={14} className="mt-1 shrink-0 text-gray-400" /> <span>Needs {post.teamsNeeded} more team{post.teamsNeeded === 1 ? '' : 's'}</span></p>
                {post.status === 'active' && (
                  <p className="meta-row text-gray-400">
                    <Clock3 size={14} className="mt-1 shrink-0" />
                    <span>{days > 0 ? `Registration closes in ${days} day${days === 1 ? '' : 's'}` : days === 0 ? 'Registration closes today' : 'Registration closed'}</span>
                  </p>
                )}
                {post.signupLink && (
                  <a
                    href={post.signupLink}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/70 bg-white/60 px-4 py-2 text-sm font-bold text-[var(--color-primary)] shadow-[0_8px_22px_rgba(31,45,52,0.05)] backdrop-blur-lg transition duration-200 hover:bg-white/80"
                  >
                    <ExternalLink size={14} className="shrink-0" /> Register here
                  </a>
                )}
              </div>
            </PostCardShell>
          )
        })}
      </div>

      {showModal && (
        <NewTournamentPostModal
          onClose={() => setShowModal(false)}
          onSubmit={async (post) => {
            try {
              setErrorMessage('')
              await addTournamentPost(post)
              setShowModal(false)
            } catch (error) {
              setErrorMessage(error.message || 'Could not create the tournament post.')
            }
          }}
        />
      )}
    </div>
  )
}
