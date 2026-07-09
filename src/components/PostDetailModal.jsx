import { Phone, MessageSquareText, Mail, Lock } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import Modal from './Modal'
import Badge from './Badge'
import ProfileColorTag from './ProfileColorTag'
import { useAppData } from '../context/AppDataContext'

const CONTACT_ACTIONS = {
  call: { label: 'Call', icon: Phone, href: (phone) => `tel:${phone.replace(/[^\d+]/g, '')}` },
  text: { label: 'Text', icon: MessageSquareText, href: (phone) => `sms:${phone.replace(/[^\d+]/g, '')}` },
  email: { label: 'Email', icon: Mail, href: (_, email) => `mailto:${email}` },
}

export default function PostDetailModal({ post, profile, title, badges = [], children, onClose }) {
  const { currentProfileId, profileById } = useAppData()
  const viewer = profileById(currentProfileId)
  const canSeeContact = post.type === 'fallball' && !!viewer && (viewer.role === 'coach' || viewer.role === 'director')

  if (!profile) {
    return (
      <Modal title={title} onClose={onClose}>
        <p className="text-sm text-gray-500">This coach's profile is no longer active.</p>
      </Modal>
    )
  }

  const resolvedMethods = post.contactOverride ? [post.contactOverride] : profile.contactPref

  return (
    <Modal title={title} onClose={onClose}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <ProfileColorTag color={profile.profileColor} name={profile.teamName} />
          <p className="mt-1 text-sm text-gray-500">{profile.name}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {badges.map((b, i) => (
          <Badge key={i} variant={i === 0 ? 'primary' : 'default'}>
            {b}
          </Badge>
        ))}
      </div>

      <div className="mt-4 text-sm leading-6 text-gray-600">{children}</div>

      <div className="mt-5 border-t border-[var(--color-border)] pt-4">
        <p className="text-xs font-extrabold uppercase tracking-wide text-gray-400">Contact</p>

        {canSeeContact ? (
          <>
            {post.contactOverride && (
              <p className="mt-1 text-sm text-gray-500">{profile.name} asked to be reached by {post.contactOverride} for this post.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {resolvedMethods.map((method) => {
                const action = CONTACT_ACTIONS[method]
                if (!action) return null
                const Icon = action.icon
                return (
                  <a
                    key={method}
                    href={action.href(profile.phone, profile.email)}
                    className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-[var(--color-primary)] px-4 py-2.5 text-sm font-bold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-[var(--color-secondary)]"
                  >
                    <Icon size={16} />
                    {action.label}
                  </a>
                )
              })}
            </div>
          </>
        ) : (
          <div className="mt-2 flex items-start gap-3 rounded-lg bg-[var(--color-muted)] p-3">
            <Lock size={16} className="mt-0.5 shrink-0 text-gray-400" />
            <p className="text-sm text-gray-500">
              Contact info is only available on approved Fall Ball posts, and only to approved coaches or directors.
              {' '}
              <NavLink to="/signup" onClick={onClose} className="cursor-pointer font-bold text-[var(--color-primary)] hover:underline">
                Create a profile
              </NavLink>
            </p>
          </div>
        )}
      </div>
    </Modal>
  )
}
