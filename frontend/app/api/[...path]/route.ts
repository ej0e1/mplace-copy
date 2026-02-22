import { NextResponse } from 'next/server'

export async function GET(request: Request, { params }: { params: { path: string[] } }) {
    return proxyRequest(request, params.path.join('/'))
}

export async function POST(request: Request, { params }: { params: { path: string[] } }) {
    return proxyRequest(request, params.path.join('/'))
}

export async function PUT(request: Request, { params }: { params: { path: string[] } }) {
    return proxyRequest(request, params.path.join('/'))
}

export async function DELETE(request: Request, { params }: { params: { path: string[] } }) {
    return proxyRequest(request, params.path.join('/'))
}

export async function PATCH(request: Request, { params }: { params: { path: string[] } }) {
    return proxyRequest(request, params.path.join('/'))
}

async function proxyRequest(request: Request, path: string) {
    try {
        const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
        const url = new URL(request.url)
        const searchParams = url.searchParams.toString()

        // Construct target URL
        const targetUrl = `${backendUrl}/api/${path}${searchParams ? `?${searchParams}` : ''}`

        // Copy headers
        const headers = new Headers()
        request.headers.forEach((value, key) => {
            // Don't copy host header as it will be wrong for the backend
            if (key.toLowerCase() !== 'host') {
                headers.set(key, value)
            }
        })

        // Get body if applicable
        let body: any = undefined
        if (['POST', 'PUT', 'PATCH'].includes(request.method)) {
            const contentType = request.headers.get('content-type')
            if (contentType?.includes('application/json')) {
                body = JSON.stringify(await request.json())
            } else if (contentType?.includes('multipart/form-data') || contentType?.includes('application/x-www-form-urlencoded')) {
                // For form-data, we need to handle it carefully or just pass the raw body
                // But for simplicity in this proxy, we'll convert to JSON if it's from a form
                const formData = await request.formData()
                const obj = Object.fromEntries(formData.entries())
                body = JSON.stringify(obj)
                headers.set('content-type', 'application/json')
            } else {
                body = await request.arrayBuffer()
            }
        }

        console.log(`[API Proxy] ${request.method} ${targetUrl}`)

        const response = await fetch(targetUrl, {
            method: request.method,
            headers,
            body,
            cache: 'no-store',
        })

        const text = await response.text()
        const responseHeaders = new Headers()
        const passthroughHeaders = [
            'cache-control',
            'etag',
            'last-modified',
            'expires',
            'vary',
            'content-type',
        ]

        for (const headerName of passthroughHeaders) {
            const value = response.headers.get(headerName)
            if (value) {
                responseHeaders.set(headerName, value)
            }
        }
        if (!responseHeaders.get('content-type')) {
            responseHeaders.set('content-type', 'application/json')
        }

        return new NextResponse(text || JSON.stringify({ message: response.statusText }), {
            status: response.status,
            headers: responseHeaders,
        })
    } catch (error: any) {
        console.error(`[API Proxy Error] ${path}:`, error)
        return NextResponse.json(
            { error: 'Backend proxy error', details: error.message },
            { status: 502 }
        )
    }
}
