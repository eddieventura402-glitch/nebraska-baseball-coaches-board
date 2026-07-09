import { useMemo, useState } from 'react'
import { Lock, Search as SearchIcon } from 'lucide-react'
import { useAppData } from '../context/AppDataContext'
import SearchFilterBar, { emptyFilters } from '../components/SearchFilterBar'
import ProfileSearchResults from '../components/ProfileSearchResults'
import { filterProfiles } from '../lib/filterPosts'

export default function Directory() {
  const { approvedProfiles, isApprovedMember, dataLoading } = useAppData()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const approvedViewer = isApprovedMember

  const matchedProfiles = useMemo(
    () => (approvedViewer ? filterProfiles(approvedProfiles, { query, filters }) : []),
    [approvedViewer, approvedProfiles, query, filters]
  )

  if (dataLoading && approvedViewer) {
    return (
      <div className="page-shell max-w-4xl">
        <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Coach Directory</h1>
        <div className="panel mt-8 rounded-[22px] p-8 text-center text-gray-600">Loading approved teams.</div>
      </div>
    )
  }

  if (!approvedViewer) {
    return (
      <div className="page-shell max-w-4xl">
        <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--color-primary)]">Members only</p>
        <h1 className="mt-1 text-3xl font-extrabold text-[var(--color-fg)] sm:text-4xl">Coach Directory</h1>
        <div className="panel mt-8 rounded-[22px] p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/70 bg-white/60 text-[var(--color-accent)]">
            <Lock size={24} />
          </div>
          <h2 className="mt-4 text-2xl font-semibold text-[var(--color-fg)]">Approved members only</h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-gray-600">
            The coach and team directory is only available to approved coaches and directors. Contact information is
            never shown until a profile has been verified and approved.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="page-shell">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="section-kicker">Approved members</p>
          <h1 className="mt-1 text-4xl font-extrabold uppercase leading-none tracking-[0.03em] text-[var(--color-fg)] sm:text-5xl">Coach Directory</h1>
          <p className="mt-2 max-w-2xl text-gray-600">
            Search approved coaches and teams. Direct contact is no longer exposed here and now only appears inside
            approved Fall Ball posts.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-md border border-[var(--color-border)] bg-white px-4 py-2 text-sm font-bold uppercase tracking-[0.08em] text-[var(--color-accent)]">
          <SearchIcon size={15} />
          Approved access only
        </div>
      </div>

      <div className="mt-6">
        <SearchFilterBar query={query} onQueryChange={setQuery} filters={filters} onFiltersChange={setFilters} />
      </div>

      <ProfileSearchResults
        profiles={matchedProfiles}
        query={query}
        showWithoutQuery
        eyebrow="Approved teams"
        title="Search coaches or teams"
        emptyMessage="No approved coaches or teams match those filters."
      />
    </div>
  )
}
