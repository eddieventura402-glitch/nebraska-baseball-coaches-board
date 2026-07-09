export default function BaseballIcon({ size = 24, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M6.2 5.3c1.6 1.7 2.6 4.1 2.6 6.7s-1 5-2.6 6.7" />
      <path d="M17.8 5.3c-1.6 1.7-2.6 4.1-2.6 6.7s1 5 2.6 6.7" />
    </svg>
  )
}
