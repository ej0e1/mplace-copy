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

    // Redirect logic
    if (isProtectedRoute && !isAuthenticated) {
        // Redirect to homepage if trying to access protected route without auth
        const url = request.nextUrl.clone()
        url.pathname = '/'
        return NextResponse.redirect(url)
    }

    if (isAuthRoute && isAuthenticated) {
        // Redirect to dashboard if trying to access login/register while authenticated
        const url = request.nextUrl.clone()
        url.pathname = '/dashboard'
        return NextResponse.redirect(url)
    }

    // Create response with cache-control headers
    const response = NextResponse.next()

    // Add no-cache headers for all dynamic pages
    // This prevents browser/CDN from caching pages with user-specific content
    if (isProtectedRoute || pathname === '/' || pathname.startsWith('/products/')) {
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
