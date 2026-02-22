'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSearchStore } from '@/src/store/search'
import {
  Squares2X2Icon,
  ShoppingCartIcon,
  Bars3Icon,
  XMarkIcon,
  BuildingStorefrontIcon,
  ShieldCheckIcon,
  SparklesIcon,
  MagnifyingGlassIcon,
} from '@heroicons/react/24/outline'
import { useAuthStore } from '@/src/store/auth'
import { useUIStore } from '@/src/store/ui'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'

export default function Navigation({ hideSearch = false }: { hideSearch?: boolean }) {
  const router = useRouter()
  const pathname = usePathname()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { user, clearAuth } = useAuthStore()
  const { getItemCount } = useCartStore()
  const { openDrawer } = useCartDrawer()
  const { openLogin, openRegister } = useUIStore()
  const { search, setSearch } = useSearchStore()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Helper to check if we are in a dashboard/management area
  const isDashboardArea = pathname?.startsWith('/dashboard') ||
    pathname?.startsWith('/seller') ||
    pathname?.startsWith('/admin')

  const isInDashboard = pathname?.startsWith('/dashboard')

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false)
  }, [pathname])

  // Debounce search param updates for Homepage
  useEffect(() => {
    if (pathname === '/') {
      const handler = setTimeout(() => {
        const params = new URLSearchParams(window.location.search)
        const currentSearch = params.get('search') || ''

        if (search !== currentSearch) {
          if (search) {
            params.set('search', search)
          } else {
            params.delete('search')
          }
          router.push(`/?${params.toString()}`, { scroll: false })
        }
      }, 400) // 400ms debounce
      return () => clearTimeout(handler)
    }
  }, [search, pathname, router])

  const cartCount = getItemCount()

  return (
    <header className="border-b border-card-border bg-background/95 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 sm:px-6 py-2 max-w-7xl">
        <div className="flex items-center justify-between gap-4">

          {/* Left Section: Logo & Primary Links */}
          <div className="flex items-center gap-6 lg:gap-10 min-w-fit">
            <Link href="/" className="text-lg sm:text-xl font-bold text-gradient-cyan flex items-center gap-2 shrink-0">
              <SparklesIcon className="w-5 h-5 text-accent-cyan" />
              Marketplace
            </Link>

            {/* Primary Navigation - Desktop Links */}
            <nav className="hidden md:flex items-center gap-5">
              <Link href="/" className="text-sm text-gray-400 hover:text-white transition-colors font-medium">
                Browse
              </Link>
              {mounted && user && (
                <Link href="/dashboard" className="text-sm text-gray-400 hover:text-white transition-colors font-medium flex items-center gap-2">
                  <Squares2X2Icon className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
              )}
            </nav>
          </div>

          {/* Center Section: Search Bar */}
          {!isInDashboard && !hideSearch && (
            <div className="hidden lg:flex flex-1 justify-center max-w-md">
              <div className="relative w-full">
                <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && pathname !== '/') {
                      router.push(`/?search=${encodeURIComponent(search)}`)
                    }
                  }}
                  className="w-full pl-10 pr-4 py-2 bg-card/50 border border-card-border/60 rounded-lg focus:outline-none focus:ring-1 focus:ring-accent-cyan focus:border-accent-cyan/50 text-sm text-white placeholder-gray-500 transition-all"
                />
              </div>
            </div>
          )}

          {/* Right Section: Secondary Navigation & Cart */}
          <div className="flex items-center gap-4 lg:gap-6 min-w-fit justify-end">

            <div className="hidden md:flex items-center gap-4">

              {mounted && user ? (
                <>
                  {user.isAdmin && (
                    <Link
                      href="/admin"
                      className="text-gray-400 hover:text-white transition-colors p-1.5 relative group"
                      title="Admin Panel"
                    >
                      <ShieldCheckIcon className="w-5 h-5" />
                    </Link>
                  )}
                  <button
                    onClick={openDrawer}
                    className="text-gray-400 hover:text-white transition-colors p-1.5 relative"
                  >
                    <ShoppingCartIcon className="w-5 h-5" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 bg-accent-cyan text-black text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-2 ring-background">
                        {cartCount}
                      </span>
                    )}
                  </button>

                  {isDashboardArea && !isInDashboard && (
                    <div className="flex items-center gap-4 pl-4 border-l border-card-border">
                      <span className="text-sm text-gray-500 hidden xl:block max-w-[120px] truncate">{user?.email}</span>
                      <button
                        onClick={clearAuth}
                        className="px-3 py-1.5 text-xs font-medium text-gray-400 hover:text-white border border-card-border rounded-lg hover:border-gray-500 transition-all"
                      >
                        Logout
                      </button>
                    </div>
                  )}
                </>
              ) : mounted ? (
                <div className="flex items-center gap-3">
                  <button
                    onClick={openLogin}
                    className="px-4 py-1.5 text-sm font-medium text-gray-300 border border-card-border rounded-lg hover:border-gray-500 hover:text-white transition-all"
                  >
                    Login
                  </button>
                  <button
                    onClick={openRegister}
                    className="px-4 py-1.5 bg-accent-cyan hover:bg-accent-cyan/90 text-black rounded-lg text-sm font-semibold transition-all"
                  >
                    Register
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3 min-h-[36px]">
                  <div className="h-9 w-16 rounded-lg bg-card-border/40 animate-pulse" />
                  <div className="h-9 w-24 rounded-lg bg-card-border/40 animate-pulse" />
                </div>
              )}
            </div>

            {/* Mobile Actions Container */}
            <div className="flex items-center gap-2 md:hidden">
              <button
                onClick={openDrawer}
                className="relative p-2 text-gray-400 hover:text-white transition-colors"
              >
                <ShoppingCartIcon className="w-6 h-6" />
                {mounted && cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-accent-cyan text-black text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center shadow-sm ring-2 ring-background">
                    {cartCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-gray-400 hover:text-white transition-colors"
                aria-label="Toggle menu"
              >
                {mobileMenuOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-card-border pt-4">
            <nav className="flex flex-col gap-2">
              {mounted && user ? (
                <>
                  <Link
                    href="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors"
                  >
                    <Squares2X2Icon className="w-5 h-5" />
                    Browse Store
                  </Link>
                  <Link
                    href="/dashboard"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors"
                  >
                    <Squares2X2Icon className="w-5 h-5" />
                    Dashboard
                  </Link>

                  {user.isAdmin && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMenuOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors border-l-2 border-accent-cyan/30"
                    >
                      <ShieldCheckIcon className="w-5 h-5 text-accent-cyan" />
                      Admin Panel
                    </Link>
                  )}

                  {isDashboardArea && (
                    <>
                      {user.isSeller && (
                        <Link
                          href="/seller"
                          onClick={() => setMobileMenuOpen(false)}
                          className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors"
                        >
                          <BuildingStorefrontIcon className="w-5 h-5" />
                          Seller Dashboard
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          setMobileMenuOpen(false)
                          openDrawer()
                        }}
                        className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors w-full text-left"
                      >
                        <ShoppingCartIcon className="w-5 h-5" />
                        Cart
                        {cartCount > 0 && (
                          <span className="ml-auto bg-accent-cyan text-black text-xs font-bold rounded-full px-2 py-0.5">
                            {cartCount}
                          </span>
                        )}
                      </button>
                      {!isInDashboard && (
                        <div className="mt-4 pt-4 border-t border-card-border">
                          <p className="text-sm text-gray-500 px-4 mb-3 truncate">{user?.email}</p>
                          <button
                            onClick={() => {
                              clearAuth()
                              setMobileMenuOpen(false)
                            }}
                            className="w-full text-left px-4 py-3 text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-900/10 rounded-lg transition-colors"
                          >
                            Sign out
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : mounted ? (
                <>
                  <Link
                    href="/"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors"
                  >
                    <Squares2X2Icon className="w-5 h-5" />
                    Browse Store
                  </Link>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false)
                      openLogin()
                    }}
                    className="flex items-center gap-3 px-4 py-3 text-gray-300 hover:text-white hover:bg-card rounded-lg transition-colors w-full text-left"
                  >
                    Login
                  </button>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false)
                      openRegister()
                    }}
                    className="flex items-center justify-center gap-3 px-4 py-3 bg-accent-cyan text-black rounded-lg font-semibold transition-all mt-2 w-full"
                  >
                    Create Account
                  </button>
                </>
              ) : null}
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
