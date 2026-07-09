export function Label({ htmlFor, children, required }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-bold text-[var(--color-fg)]">
      {children}
      {required && <span className="text-[var(--color-destructive)] ml-0.5">*</span>}
    </label>
  )
}

export function TextInput({ id, className = '', ...props }) {
  return (
    <input
      id={id}
      className={`field-control w-full ${className}`}
      {...props}
    />
  )
}

export function Select({ id, className = '', children, ...props }) {
  return (
    <select
      id={id}
      className={`field-control w-full cursor-pointer ${className}`}
      {...props}
    >
      {children}
    </select>
  )
}

export function HelperText({ children }) {
  return <p className="mt-1.5 text-sm leading-5 text-gray-500">{children}</p>
}
