import Link from 'next/link'

const footerLinks = [
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: 'mailto:support@yonko.my', label: 'Support', external: true },
]

export default function Footer() {
  return (
    <footer
      className="mt-14 border-t border-[#2a3a50] bg-[#15273d]/90 backdrop-blur-sm"
      role="contentinfo"
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-2 border-b border-[#2a3a50] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/"
              className="text-base font-semibold tracking-tight text-[#e8f1ff]"
              aria-label="Yonko.my home"
            >
              Yonko.my
            </Link>
            <p className="mt-1 text-sm text-[#8ea2bd]">
              Digital marketplace and online services.
            </p>
          </div>

          <nav className="flex items-center gap-5 text-sm" aria-label="Footer links">
            {footerLinks.map((item) => (
              item.external ? (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[#8ea2bd] transition-colors duration-300 hover:text-[#3b82f6]"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-[#8ea2bd] transition-colors duration-300 hover:text-[#3b82f6]"
                >
                  {item.label}
                </Link>
              )
            ))}
          </nav>
        </div>

        <div className="pt-3 text-xs text-[#7b8ea7]">
          &copy; 2026 Yonko.my. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
