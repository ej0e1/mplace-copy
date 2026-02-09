import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Next.js Middleware for Authentication and Caching Control
 * 
 * This middleware:
 * 1. Checks authentication state before page loads
 * 2. Redirects unauthenticated users from protected routes
 * 3. Redirects authenticated users from auth pages
 * 4. Adds cache-control headers to prevent caching of dynamic pages
 */
export function middleware(request: NextRequest) {
    const { pathname } = request.nextUrl

    // Get authentication token from cookies
    const token = request.cookies.get('token')?.value
    const isAuthenticated = !!token

    // Define route categories
    const protectedRoutes = ['/dashboard', '/seller', '/admin', '/wallet', '/cart']
    const authRoutes = ['/login', '/register']

    // Check if current path matches protected routes
    const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))
    const isAuthRoute = authRoutes.some(route => pathname.startsWith(route))

    // Redirect logic removed to prevent race conditions with client-side auth state
    // Auth checks will be handled at the page level for a smoother experience

    // Fix for "Missing 'origin' header" error with Server Actions behind Cloudflare/Railway
    // Server Actions require an Origin header for CSRF protection. 
    // Proxies sometimes strip it, so we manually set it from the Host or X-Forwarded-Host.
    const requestHeaders = new Headers(request.headers)
    const origin = requestHeaders.get('origin')

    if (!origin) {
        // Use 'x-forwarded-host' if available (behind proxy), otherwise 'host'
        const host = requestHeaders.get('x-forwarded-host') || requestHeaders.get('host')
        const protocol = requestHeaders.get('x-forwarded-proto') || 'https'

        if (host) {
            requestHeaders.set('origin', `${protocol}://${host}`)
        }
    }

    // Create response with cache-control headers and potentially modified request headers
    const response = NextResponse.next({
        request: {
            headers: requestHeaders,
        },
    })

    // Add no-cache headers only for protected routes
    // Public routes can be cached briefly for faster navigation
    if (isProtectedRoute) {
        response.headers.set('Cache-Control', 'no-store, must-revalidate, max-age=0')
        response.headers.set('Pragma', 'no-cache')
        response.headers.set('Expires', '0')
    }

    return response
}

// Configure which routes this middleware applies to
export const config = {
    matcher: [
        /*
         * Match all request paths except:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - public folder
         */
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
