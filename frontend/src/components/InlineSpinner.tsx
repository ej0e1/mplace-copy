interface InlineSpinnerProps {
  className?: string
}

export default function InlineSpinner({ className = '' }: InlineSpinnerProps) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
      aria-hidden="true"
    />
  )
}
