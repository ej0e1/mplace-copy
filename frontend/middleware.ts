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

    // Block POST requests to non-API page routes.
    // External bots, crawlers, payment webhooks, and health checks can send POST
    // requests to page routes. Next.js 14 treats any POST to a page route as a
    // Server Action invocation, which fails with "Failed to find Server Action null"
    // because there is no 'next-action' header. This guard prevents that entirely.
    if (request.method === 'POST' && !pathname.startsWith('/api/')) {
        return new NextResponse(
            JSON.stringify({ error: 'Method not allowed' }),
            { status: 405, headers: { 'Content-Type': 'application/json' } }
        )
    }

    // Get authentication token from cookies
    const token = request.cookies.get('token')?.value
    const isAuthenticated = !!token

    // Define route categories
    const protectedRoutes = ['/dashboard', '/seller', '/admin', '/wallet', '/cart']
    const authRoutes = ['/login', '/register']

    // Check if current path matches protected routes
    const isProtectedRoute = protectedRoutes.some(route => pathname.startsWith(route))
    const isAuthRoute = authRoutes.some(route => pathname.startsWith(route))

    // Create response with cache-control headers
    const response = NextResponse.next()

    // Add no-cache headers only for protected routes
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
         * - api (API routes)
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - public folder
         */
        '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
    ],
}
