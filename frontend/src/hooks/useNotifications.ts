import useSWR from 'swr'
import api from '@/src/lib/api'

// Fetcher function for SWR
const fetcher = (url: string) => api.get(url).then((res) => res.data)

export function useAdminNotifications() {
  const { data, error, mutate } = useSWR('/admin/notifications/counts', fetcher, {
    refreshInterval: 30000, // Poll every 30 seconds
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 20000,
  })

  // Function to mark notifications as viewed
  const markAsViewed = async (type: 'users' | 'orders') => {
    try {
      await api.post('/admin/notifications/mark-viewed', { type })
      // Optimistically update the local cache
      mutate((currentData: any) => {
        if (!currentData) return currentData
        return {
          ...currentData,
          [type]: 0 // Reset count to 0
        }
      }, false) // false = don't revalidate immediately
    } catch (err) {
      console.error('Failed to mark as viewed', err)
    }
  }

  return {
    counts: data || { users: 0, sellerApps: 0, orders: 0, withdrawals: 0, disputes: 0 },
    isLoading: !error && !data,
    isError: error,
    markAsViewed,
    mutate
  }
}

export function useSellerNotifications() {
  const { data, error, mutate } = useSWR('/seller/notifications/counts', fetcher, {
    refreshInterval: 30000, // Poll every 30 seconds
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 20000,
  })

  return {
    counts: data || { manualOrders: 0, disputes: 0 },
    isLoading: !error && !data,
    isError: error,
    mutate
  }
}
