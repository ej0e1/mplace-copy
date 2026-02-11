/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['sisko.replit.dev'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  experimental: {
    serverActions: {
      allowedOrigins: [
        'yonko.my',
        'www.yonko.my',
        'api.yonko.my',
        'localhost:3000',
        ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : [])
      ],
    },
  },
  async headers() {
    return [
      {
        // Avoid overriding Next.js default static asset handling.
        source: '/(dashboard|seller|admin|wallet|cart)(.*)',
        headers: [
          { key: 'Cache-Control', value: 'no-store, must-revalidate, max-age=0' },
        ],
      },
      {
        // Public routes can be cached briefly for faster navigation.
        source: '/((?!_next/|dashboard|seller|admin|wallet|cart).*)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=60, stale-while-revalidate=300' },
        ],
      },
    ];
  },

}

module.exports = nextConfig
