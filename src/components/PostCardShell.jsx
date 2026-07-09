import { useState } from 'react'
import { Check, Trash2 } from 'lucide-react'
import ProfileColorTag from './ProfileColorTag'
import Badge from './Badge'
import PostDetailModal from './PostDetailModal'
import { useAppData } from '../context/AppDataContext'

export default function PostCardShell({ post, badges = [], title, children, onMarkFilled, onDelete }) {
  const { profileById, currentProfileId } = useAppData()
  const profile = profileById(post.profileId)
  const isMine = post.profileId === currentProfileId
  const isFilled = post.status === 'filled'
  const [showDetail, setShowDetail] = useState(false)

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setShowDetail(true)}
        onKeyDown={(e) => e.key === 'Enter' && setShowDetail(true)}
        className={`post-card group relative cursor-pointer transition duration-200 hover:-translate-y-1 hover:shadow-[0_28px_70px_rgba(31,45,52,0.14)] ${
          isFilled ? 'opacity-60' : ''
        }`}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: profile?.profileColor ?? 'var(--color-secondary)' }}
          aria-hidden="true"
        />

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] pb-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {profile && <ProfileColorTag color={profile.profileColor} name={profile.teamName} />}
                {isMine && (
                  <span className="post-chip border-[var(--color-accent)]/15 bg-[rgba(214,31,44,0.06)] text-[var(--color-accent)]">
                    Your post
                  </span>
                )}
              </div>
              <h3 className="mt-3 text-[1.9rem] font-bold uppercase leading-none tracking-[0.02em] text-[var(--color-fg)]">{title}</h3>
            </div>
            {isFilled && <Badge variant="filled">Filled</Badge>}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <Badge key={i} variant={i === 0 ? 'primary' : 'default'}>
                {b}
              </Badge>
            ))}
          </div>

          <div className="mt-4 text-sm leading-6 text-gray-600">{children}</div>

          {isMine && !isFilled && (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-4">
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation()
                  await onMarkFilled()
                }}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-muted)] px-4 py-2 text-sm font-bold uppercase tracking-[0.06em] text-[var(--color-primary)] transition duration-200 hover:border-[var(--color-secondary)] hover:bg-white"
              >
                <Check size={15} />
                Mark as filled
              </button>
              <button
                type="button"
                onClick={async (e) => {
                  e.stopPropagation()
                  await onDelete()
                }}
                className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-white px-4 py-2 text-sm font-bold uppercase tracking-[0.06em] text-[var(--color-destructive)] transition duration-200 hover:border-[var(--color-destructive)]/40 hover:bg-[#fff6f6]"
              >
                <Trash2 size={15} />
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {showDetail && (
        <PostDetailModal post={post} profile={profile} title={title} badges={badges} onClose={() => setShowDetail(false)}>
          {children}
        </PostDetailModal>
      )}
    </>
  )
}
