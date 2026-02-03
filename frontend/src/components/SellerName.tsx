'use client'

interface SellerNameProps {
  firstName: string
  lastName: string
  isAdmin?: boolean
  className?: string
}

export default function SellerName({ firstName, lastName, isAdmin, className = '' }: SellerNameProps) {
  const baseStyles = 'transition-colors'
  const adminStyles = 'text-amber-400 font-semibold drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]'
  const regularStyles = 'text-gray-400 hover:text-white'
  
  return (
    <span className={`${baseStyles} ${isAdmin ? adminStyles : regularStyles} ${className}`}>
      {firstName} {lastName}
    </span>
  )
}

export function getSellerNameStyles(isAdmin?: boolean): string {
  if (isAdmin) {
    return 'text-amber-400 font-semibold drop-shadow-[0_0_8px_rgba(251,191,36,0.4)]'
  }
  return 'text-gray-400 hover:text-white'
}
