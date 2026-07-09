import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, ShieldCheck, LogOut, Home } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import ProfileColorTag from './ProfileColorTag'

const LINKS = [
  { to: '/games', label: 'Games' },
  { to: '/fall-ball', label: 'Fall Ball' },
  { to: '/tryouts', label: 'Tryouts' },
  { to: '/tournaments', label: 'Tournaments' },
  { to: '/directory', label: 'Directory', approvedOnly: true },
  { to: '/how-it-works', label: 'How It Works' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const { user, myProfile, pendingProfiles, logout, isApprovedMember, isAdmin } = useAppData()
  const signedIn = !!user
  const onAuthPage = location.pathname === '/signin' || location.pathname === '/signup'
  const me = myProfile || (isAdmin && user ? {
    name: 'Admin',
    profileColor: '#1E3A8A',
  } : null)
  const visibleLinks = LINKS.filter((link) => !link.approvedOnly || isApprovedMember)

  const linkClass = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-bold uppercase tracking-[0.08em] transition duration-200 cursor-pointer ${
      isActive
        ? 'bg-white text-[var(--color-primary)] shadow-sm'
        : 'text-white/72 hover:bg-white/10 hover:text-white'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-[#1d2c46] bg-[var(--color-primary)] text-white shadow-[0_10px_28px_rgba(16,32,51,0.28)]">
      <nav className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <NavLink to="/" className="flex cursor-pointer items-center gap-2.5 text-white">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-[var(--color-accent)] text-white shadow-[0_8px_18px_rgba(214,31,44,0.28)]">
            <Home size={17} />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-extrabold uppercase tracking-[0.08em]">NE Coaches</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-white/58">Baseball Board</span>
          </span>
        </NavLink>

        <div className="hidden items-center gap-1 rounded-md border border-white/10 bg-white/6 p-1 md:flex">
          {visibleLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-2 md:flex">
          {isAdmin && (
            <NavLink
              to="/admin"
              className="relative flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-2 text-sm font-bold uppercase tracking-[0.08em] text-white/72 transition duration-200 hover:bg-white/10 hover:text-white"
            >
              <ShieldCheck size={16} />
              Admin
              {pendingProfiles.length > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--color-destructive)] text-[10px] font-bold text-white">
                  {pendingProfiles.length}
                </span>
              )}
            </NavLink>
          )}
          {signedIn ? (
            <>
              <NavLink
                to="/profile"
                className="flex cursor-pointer items-center gap-2 rounded-md border border-white/10 bg-white/8 px-3 py-2 text-sm font-bold uppercase tracking-[0.08em] transition duration-200 hover:bg-white/12"
              >
                <ProfileColorTag color={me?.profileColor || '#1E3A8A'} name={isAdmin ? 'Admin' : me?.name} size="sm" />
                <span>{isAdmin ? 'Admin Account' : 'My Profile'}</span>
              </NavLink>
              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-white/10 px-3 py-2 text-sm font-bold uppercase tracking-[0.08em] text-white/72 transition duration-200 hover:bg-white/10 hover:text-white"
              >
                <LogOut size={16} />
                <span>Log Out</span>
              </button>
            </>
          ) : !onAuthPage ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('/signin')}
                className="inline-flex min-h-10 items-center rounded-md border border-white/16 px-4 py-2 text-sm font-bold uppercase tracking-[0.08em] text-white/82 transition duration-200 hover:bg-white/10 hover:text-white"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="btn-primary"
              >
                Sign Up
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          className="cursor-pointer rounded-md border border-white/10 bg-white/10 p-2 text-white md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-white/10 bg-[#12233a] px-4 py-3 shadow-lg md:hidden">
          <div className="flex flex-col gap-1">
            {visibleLinks.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass} onClick={() => setOpen(false)}>
                {l.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>
                Admin{pendingProfiles.length > 0 ? ` (${pendingProfiles.length})` : ''}
              </NavLink>
            )}
            {signedIn ? (
              <NavLink to="/profile" className={linkClass} onClick={() => setOpen(false)}>
                {isAdmin ? 'Admin Account' : 'My Profile'}
              </NavLink>
            ) : !onAuthPage ? (
              <>
                <button
                  type="button"
                  className={`${linkClass({ isActive: false })} text-left`}
                  onClick={() => {
                    setOpen(false)
                    navigate('/signin')
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`${linkClass({ isActive: false })} text-left`}
                  onClick={() => {
                    setOpen(false)
                    navigate('/signup')
                  }}
                >
                  Sign Up
                </button>
              </>
            ) : null}
            {signedIn && (
              <button
                type="button"
                onClick={() => {
                  logout()
                  setOpen(false)
                }}
                className={`${linkClass({ isActive: false })} flex items-center gap-1.5 text-left`}
              >
                <LogOut size={16} /> Log out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
