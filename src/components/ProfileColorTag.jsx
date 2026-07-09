export default function ProfileColorTag({ color, name, size = 'md' }) {
  const dimensions = size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        className={`${dimensions} shrink-0 rounded-full ring-2 ring-white shadow-[0_0_0_1px_rgba(22,33,28,0.16)]`}
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      {name && <span className="truncate text-sm font-bold text-[var(--color-fg)]">{name}</span>}
    </span>
  )
}
