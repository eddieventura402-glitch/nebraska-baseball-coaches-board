import { useId, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { AGE_GROUPS, DIVISIONS, REGIONS } from '../data/mockData'
import { useAppData } from '../context/AppDataContext'
import { Select } from './FormField'

const emptyFilters = { ageGroup: '', division: '', region: '', city: '' }

export default function SearchFilterBar({ query, onQueryChange, filters, onFiltersChange }) {
  const { approvedProfiles } = useAppData()
  const [open, setOpen] = useState(false)
  const listboxId = useId()

  const existingTeams = useMemo(
    () => Array.from(new Set(approvedProfiles.map((p) => p.teamName).filter(Boolean))),
    [approvedProfiles]
  )

  const suggestions = useMemo(() => {
    if (!query || query.trim().length < 2) return []
    const q = query.trim().toLowerCase()
    return existingTeams.filter((t) => t.toLowerCase().includes(q)).slice(0, 6)
  }, [query, existingTeams])

  const activeCount = Object.values(filters).filter(Boolean).length

  function setFilter(key, val) {
    onFiltersChange({ ...filters, [key]: val })
  }

  return (
    <div className="panel overflow-hidden rounded-lg">
      <div className="border-b border-[var(--color-border)] bg-[var(--color-primary)] px-4 py-3 text-white sm:px-5">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/66">Search center</p>
        <p className="mt-1 text-lg font-bold uppercase tracking-[0.04em]">Find teams, coaches, and openings</p>
      </div>
      <div className="p-4 sm:p-5">
      <div className="relative">
        <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listboxId}
          autoComplete="off"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          placeholder="Search by team or coach name..."
          className="field-control w-full pl-10"
        />
        {open && suggestions.length > 0 && (
          <ul id={listboxId} role="listbox" className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-md border border-[var(--color-border)] bg-white shadow-xl">
            {suggestions.map((team) => (
              <li key={team} role="option">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onQueryChange(team)
                    setOpen(false)
                  }}
                  className="w-full cursor-pointer px-4 py-2.5 text-left text-sm font-semibold transition-colors duration-150 hover:bg-[var(--color-muted)]"
                >
                  {team}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Select aria-label="Filter by age group" value={filters.ageGroup} onChange={(e) => setFilter('ageGroup', e.target.value)}>
          <option value="">All ages</option>
          {AGE_GROUPS.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </Select>
        <Select aria-label="Filter by division" value={filters.division} onChange={(e) => setFilter('division', e.target.value)}>
          <option value="">All divisions</option>
          {DIVISIONS.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </Select>
        <Select aria-label="Filter by region" value={filters.region} onChange={(e) => setFilter('region', e.target.value)}>
          <option value="">All regions</option>
          {REGIONS.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </Select>
        <input
          type="text"
          aria-label="Filter by city"
          placeholder="City"
          value={filters.city}
          onChange={(e) => setFilter('city', e.target.value)}
          className="field-control"
        />
      </div>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={() => onFiltersChange(emptyFilters)}
          className="mt-3 flex cursor-pointer items-center gap-1.5 text-sm font-bold text-[var(--color-primary)] hover:underline"
        >
          <X size={14} />
          Clear {activeCount} filter{activeCount > 1 ? 's' : ''}
        </button>
      )}
      </div>
    </div>
  )
}

export { emptyFilters }
