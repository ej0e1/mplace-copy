import Link from 'next/link'

const footerLinks = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/contact', label: 'Support' },
]

export default function Footer() {
  return (
    <footer className="site-footer" role="contentinfo">
      <div className="site-footer__inner">
        <div className="site-footer__top">
          <nav className="site-footer__links" aria-label="Footer links">
            {footerLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="site-footer__link"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="site-footer__bottom">
          &copy; 2026 Yonko.my. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
