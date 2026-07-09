import { useMemo, useState } from 'react'
import { Plus, MapPin, Calendar, Clock3 } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import SearchFilterBar, { emptyFilters } from '../components/SearchFilterBar'
import PostCardShell from '../components/PostCardShell'
import NewGamePostModal from '../components/NewGamePostModal'
import { filterPosts, daysUntil, formatDateTime, formatVenue } from '../lib/filterPosts'

export default function GamesFeed() {
  const { gamePosts, profileById, addGamePost, markGameFilled, deleteGamePost, isApprovedMember, isPending } = useAppData()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const [showModal, setShowModal] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const filtered = useMemo(
    () => filterPosts(gamePosts, { query, filters, profileById }),
    [gamePosts, query, filters, profileById]
  )

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-kicker">Matchups</p>
          <h1 className="mt-1 text-4xl font-extrabold uppercase leading-none tracking-[0.03em] text-[var(--color-fg)] sm:text-5xl">Games &amp; Scrimmages</h1>
          <p className="mt-2 max-w-2xl text-gray-600">Find an opponent, or let others know you've got one lined up.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          disabled={!isApprovedMember}
          className="btn-primary"
        >
          <Plus size={16} /> {isApprovedMember ? 'Post a game' : 'Approved members can post'}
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
          <p className="panel col-span-full rounded-xl py-12 text-center text-gray-500">No games match your search yet. Try clearing a filter.</p>
        )}
        {filtered.map((post) => {
          const days = daysUntil(post.expirationDate)
          return (
            <PostCardShell
              key={post.id}
              post={post}
              title={post.postType === 'looking' ? 'Need opponent' : 'Have a game, need info'}
              badges={[post.ageGroup, post.division, post.region]}
              onMarkFilled={() => markGameFilled(post.id)}
              onDelete={() => deleteGamePost(post.id)}
            >
              <p className="text-[15px] leading-7 text-[color:rgba(31,45,52,0.78)]">{post.notes}</p>
              <div className="mt-4 space-y-2.5">
                <p className="meta-row"><MapPin size={14} className="mt-1 shrink-0 text-gray-400" /> <span>{formatVenue(post)}</span></p>
                <p className="meta-row"><Calendar size={14} className="mt-1 shrink-0 text-gray-400" /> <span>{formatDateTime(post.eventDate)}</span></p>
                {post.status === 'active' && (
                  <p className="meta-row text-gray-400">
                    <Clock3 size={14} className="mt-1 shrink-0" />
                    <span>{days > 0 ? `Expires in ${days} day${days === 1 ? '' : 's'}` : days === 0 ? 'Expires today' : 'Expired'}</span>
                  </p>
                )}
              </div>
            </PostCardShell>
          )
        })}
      </div>

      {showModal && (
        <NewGamePostModal
          onClose={() => setShowModal(false)}
          onSubmit={async (post) => {
            try {
              setErrorMessage('')
              await addGamePost(post)
              setShowModal(false)
            } catch (error) {
              setErrorMessage(error.message || 'Could not create the game post.')
            }
          }}
        />
      )}
    </div>
  )
}
