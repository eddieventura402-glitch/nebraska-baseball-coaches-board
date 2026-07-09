import { Check } from 'lucide-react'
import { PROFILE_COLORS } from '../data/mockData'

export default function ColorPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Profile color">
      {PROFILE_COLORS.map((c) => {
        const selected = value === c.hex
        return (
          <button
            key={c.hex}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={c.name}
            title={c.name}
            onClick={() => onChange(c.hex)}
            className={`relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg ring-2 ring-offset-2 transition-transform duration-200 ${
              selected ? 'scale-105 ring-[var(--color-primary)]' : 'ring-transparent hover:scale-105'
            }`}
            style={{ backgroundColor: c.hex }}
          >
            {selected && <Check size={18} className="text-white drop-shadow" />}
          </button>
        )
      })}
    </div>
  )
}
