import Link from 'next/link'

const footerLinks = [
  { href: '/about', label: 'About Us' },
  { href: '/terms', label: 'Terms of Service' },
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/refund', label: 'Refund Policy' },
  { href: '/contact', label: 'Contact Support' },
]

export default function Footer() {
  return (
    <footer
      className="mt-16 border-t border-white/10 bg-gradient-to-b from-[#0f131a] to-[#090b10]"
      role="contentinfo"
    >
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
        <div className="max-w-md">
          <Link
            href="/"
            className="inline-block text-lg font-semibold tracking-tight text-white"
            aria-label="Yonko.my home"
          >
            Yonko.my
          </Link>
          <p className="mt-2 text-sm leading-6 text-white/60">
            Digital marketplace and online services.
          </p>
        </div>

        <nav
          className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 sm:gap-x-8 sm:gap-y-3 lg:grid-cols-1"
          aria-label="Footer links"
        >
          {footerLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-white/75 transition-colors duration-200 hover:text-white"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto w-full max-w-7xl px-4 py-4 text-center text-xs text-white/45 sm:px-6 lg:px-8">
          &copy; 2026 Yonko.my. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
