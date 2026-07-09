const VARIANTS = {
  default: 'text-gray-600 border-white/70 bg-white/66',
  primary: 'text-[var(--color-primary)] border-[var(--color-primary)]/12 bg-[rgba(255,255,255,0.82)]',
  accent: 'text-[var(--color-accent)] border-[var(--color-accent)]/12 bg-[rgba(255,255,255,0.82)]',
  filled: 'text-gray-500 border-white/70 bg-white/58',
}

export default function Badge({ children, variant = 'default' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] shadow-[0_6px_18px_rgba(31,45,52,0.04)] backdrop-blur-lg ${VARIANTS[variant]}`}
    >
      {children}
    </span>
  )
}
