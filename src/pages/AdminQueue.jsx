import { useState } from 'react'
import { Check, X, ShieldBan, ExternalLink, Inbox } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import ProfileColorTag from '../components/ProfileColorTag'
import Badge from '../components/Badge'

const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Approved' },
  { key: 'banned', label: 'Banned' },
]

export default function AdminQueue() {
  const {
    pendingProfiles,
    approvedProfiles,
    bannedProfiles,
    approveProfile,
    denyProfile,
    banProfile,
    isAdmin,
    authLoading,
    dataLoading,
    lastError,
  } = useAppData()
  const [tab, setTab] = useState('pending')
  const [confirmBan, setConfirmBan] = useState(null)

  if (authLoading || dataLoading) {
    return (
      <div className="page-shell max-w-5xl">
        <h1 className="text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Admin</h1>
        <div className="panel mt-6 rounded-xl p-6 text-gray-600">Loading admin queue.</div>
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="page-shell max-w-5xl">
        <h1 className="text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Admin</h1>
        <div className="panel mt-6 rounded-xl p-6 text-gray-600">This page is only available to approved admins.</div>
      </div>
    )
  }

  return (
    <div className="page-shell max-w-5xl">
      <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Controls</p>
      <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Admin</h1>
      <p className="mt-2 text-gray-600">Review new signups and manage existing accounts. Visible only to Eddie.</p>
      {lastError && <p className="mt-4 rounded-lg bg-[var(--color-destructive)]/10 px-4 py-3 text-sm text-[var(--color-destructive)]">{lastError}</p>}
      {lastError && (
        <p className="mt-3 text-sm text-gray-500">
          If the queue itself stays empty after sign-in, the site is working but the Supabase admin query or schema still needs to be synced.
        </p>
      )}

      <div className="mt-6 inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)]/70 p-1">
        {TABS.map((t) => {
          const count = t.key === 'pending' ? pendingProfiles.length : t.key === 'approved' ? approvedProfiles.length : bannedProfiles.length
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`cursor-pointer rounded-lg px-4 py-2.5 text-sm font-bold transition-colors duration-200 ${
                tab === t.key
                  ? 'bg-[var(--color-primary)] text-white shadow-sm'
                  : 'text-gray-500 hover:bg-white hover:text-gray-800'
              }`}
            >
              {t.label} {count > 0 && <span className="ml-1 text-xs text-gray-400">({count})</span>}
            </button>
          )
        })}
      </div>

      <div className="mt-6 space-y-4">
        {tab === 'pending' && (
          pendingProfiles.length === 0 ? (
            <EmptyState message="No pending signups right now." />
          ) : (
            pendingProfiles.map((p) => (
              <div key={p.id} className="panel rounded-xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <ProfileColorTag color={p.profileColor} name={p.name} />
                    <p className="mt-1 text-sm text-gray-500 capitalize">{p.role} &middot; {p.teamName}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="primary">{p.ageGroup}</Badge>
                    <Badge>{p.division}</Badge>
                    <Badge>{p.region}</Badge>
                  </div>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm text-gray-600 sm:grid-cols-2">
                  <Row label="City" value={p.city} />
                  <Row label="Phone" value={p.phone} />
                  <Row label="Email" value={p.email} />
                  <Row label="Contact pref" value={p.contactPref.join(', ')} />
                </dl>

                <a
                  href={p.verificationLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex cursor-pointer items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:underline"
                >
                  Verification link <ExternalLink size={14} />
                </a>

                <div className="mt-4 flex gap-2 border-t border-[var(--color-border)] pt-4">
                  <button
                    type="button"
                    onClick={() => approveProfile(p.id)}
                    className="btn-primary"
                  >
                    <Check size={15} /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => denyProfile(p.id)}
                    className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--color-destructive)] px-4 py-2 text-sm font-bold text-[var(--color-destructive)] transition-colors duration-200 hover:bg-[var(--color-destructive)]/10"
                  >
                    <X size={15} /> Deny
                  </button>
                </div>
              </div>
            ))
          )
        )}

        {tab === 'approved' && (
          approvedProfiles.length === 0 ? (
            <EmptyState message="No approved coaches yet." />
          ) : (
            approvedProfiles.map((p) => (
              <div key={p.id} className="panel flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
                <div>
                  <ProfileColorTag color={p.profileColor} name={p.name} />
                  <p className="mt-1 text-sm text-gray-500">{p.teamName} &middot; {p.ageGroup} {p.division} &middot; {p.region}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmBan(p)}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold text-[var(--color-destructive)] transition-colors duration-200 hover:bg-[var(--color-destructive)]/10"
                >
                  <ShieldBan size={15} /> Ban
                </button>
              </div>
            ))
          )
        )}

        {tab === 'banned' && (
          bannedProfiles.length === 0 ? (
            <EmptyState message="No banned users." />
          ) : (
            bannedProfiles.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-gray-50 p-4 opacity-75">
                <div>
                  <ProfileColorTag color={p.profileColor} name={p.name} />
                  <p className="mt-1 text-sm text-gray-500">{p.teamName}</p>
                </div>
                <Badge variant="filled">Banned</Badge>
              </div>
            ))
          )
        )}
      </div>

      {confirmBan && (
        <ConfirmBanDialog
          profile={confirmBan}
          onCancel={() => setConfirmBan(null)}
          onConfirm={() => {
            banProfile(confirmBan.id)
            setConfirmBan(null)
          }}
        />
      )}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-2 sm:block">
      <dt className="font-semibold text-gray-400">{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function EmptyState({ message }) {
  return (
    <div className="panel flex flex-col items-center gap-2 rounded-xl border-dashed py-12 text-center text-gray-500">
      <Inbox size={28} />
      <p>{message}</p>
    </div>
  )
}

function ConfirmBanDialog({ profile, onCancel, onConfirm }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-fg)]/55 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div role="alertdialog" aria-modal="true" className="panel w-full max-w-sm rounded-xl p-6 shadow-2xl">
        <h2 className="text-xl font-extrabold text-[var(--color-fg)]">Ban {profile.name}?</h2>
        <p className="mt-2 text-sm text-gray-600">
          This removes {profile.teamName} from approved coaches. They won't be able to post or appear in search.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="cursor-pointer rounded-lg px-4 py-2 text-sm font-bold text-gray-600 transition-colors duration-200 hover:bg-gray-100">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="cursor-pointer rounded-lg bg-[var(--color-destructive)] px-4 py-2 text-sm font-bold text-white transition-opacity duration-200 hover:opacity-90">
            Ban user
          </button>
        </div>
      </div>
    </div>
  )
}
