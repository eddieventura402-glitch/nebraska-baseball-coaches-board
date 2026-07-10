import { useId, useMemo, useState } from 'react'
import { TextInput } from './FormField'
import { useAppData } from '../context/AppDataContext'

export default function TeamAutocomplete({ value, onChange, placeholder = 'Start typing your team name...' }) {
  const { approvedProfiles } = useAppData()
  const [open, setOpen] = useState(false)
  const listboxId = useId()

  const existingTeams = useMemo(
    () => Array.from(new Set(approvedProfiles.map((p) => p.teamName).filter(Boolean))),
    [approvedProfiles]
  )

  const suggestions = useMemo(() => {
    if (!value || value.trim().length < 2) return []
    const q = value.trim().toLowerCase()
    return existingTeams.filter((t) => t.toLowerCase().includes(q)).slice(0, 6)
  }, [value, existingTeams])

  return (
    <div className="relative">
      <TextInput
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={listboxId}
        aria-autocomplete="list"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
      />
      {open && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1.5 w-full overflow-hidden rounded-lg border border-[var(--color-border)] bg-white shadow-xl"
        >
          {suggestions.map((team) => (
            <li key={team} role="option" aria-selected={team === value}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange(team)
                  setOpen(false)
                }}
                className="w-full cursor-pointer px-4 py-2.5 text-left text-sm font-semibold text-[var(--color-fg)] transition-colors duration-150 hover:bg-[var(--color-muted)]"
              >
                {team}
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && value.trim().length >= 2 && suggestions.length === 0 && (
        <p className="mt-1.5 text-sm text-gray-500">No existing team matches — this will be added as a new team.</p>
      )}
    </div>
  )
}
