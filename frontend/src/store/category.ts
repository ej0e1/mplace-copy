import { create } from 'zustand'
import api from '@/src/lib/api'

interface Category {
    id: string
    name: string
    slug: string
    description?: string
}

interface CategoryState {
    categories: Category[]
    loading: boolean
    isInitialized: boolean
    fetchCategories: (force?: boolean) => Promise<void>
}

export const useCategoryStore = create<CategoryState>()((set, get) => ({
    categories: [],
    loading: false,
    isInitialized: false,

    fetchCategories: async (force = false) => {
        const { isInitialized, loading } = get()

        // Don't fetch if already initializing or if already have data (unless forced)
        if (loading || (isInitialized && !force)) return

        set({ loading: true })
        try {
            const res = await api.get('/categories')
            set({
                categories: res.data,
                isInitialized: true,
                loading: false
            })
        } catch (error) {
            console.error('Failed to fetch categories:', error)
            set({ loading: false })
        }
    },
}))
