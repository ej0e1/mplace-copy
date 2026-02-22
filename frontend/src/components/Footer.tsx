import Link from 'next/link'

const footerLinks = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/privacy', label: 'Support' },
]

export default function Footer() {
  return (
    <footer className="market-footer">
      <div className="market-footer-container">
        <div className="market-copyright">
          &copy; 2026 Yonko.my. All rights reserved.
        </div>
        <nav className="market-links" aria-label="Footer navigation">
          {footerLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
