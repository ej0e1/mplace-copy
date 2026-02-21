import axios from 'axios'

// API URL - the backend runs on the same domain via Replit
const getApiUrl = () => {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL
  }
  // In Replit, both frontend and backend run on the same domain
  // Backend is proxied through Next.js API routes or accessed directly
  return ''
}

const API_URL = getApiUrl()
let unauthorizedDispatchInFlight = false

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (typeof window !== 'undefined' && !unauthorizedDispatchInFlight) {
        unauthorizedDispatchInFlight = true
        localStorage.removeItem('token')
        localStorage.removeItem('auth-storage') // Clear Zustand store
        window.dispatchEvent(new CustomEvent('auth:unauthorized'))
        setTimeout(() => {
          unauthorizedDispatchInFlight = false
        }, 1000)
      }
    }
    // Don't expose sensitive error information
    if (error.response?.status >= 500) {
      console.error('Server error:', error)
      // For debugging integration, let's pass the real error if provided
      if (error.response?.data?.error) {
        return Promise.reject(error)
      }
      return Promise.reject(new Error('Server error. Please try again later.'))
    }
    return Promise.reject(error)
  }
)

export default api
