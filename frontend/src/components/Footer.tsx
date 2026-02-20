import Link from 'next/link'

const footerLinks = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: 'mailto:support@yonko.my', label: 'Support', external: true },
]

export default function Footer() {
  return (
    <footer className="site-footer" role="contentinfo">
      <div className="site-footer__inner">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Link
              href="/"
              className="site-footer__name"
              aria-label="Yonko.my home"
            >
              Yonko.my
            </Link>
            <p className="site-footer__tagline">
              Digital marketplace and online services.
            </p>
          </div>

          <nav className="site-footer__links" aria-label="Footer links">
            {footerLinks.map((item) => (
              item.external ? (
                <a
                  key={item.href}
                  href={item.href}
                  className="site-footer__link"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className="site-footer__link"
                >
                  {item.label}
                </Link>
              )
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
