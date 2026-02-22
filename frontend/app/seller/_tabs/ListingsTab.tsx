'use client'

import React, { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import { PlusIcon, PencilIcon, TrashIcon, XMarkIcon, CheckCircleIcon, InformationCircleIcon, BuildingStorefrontIcon, ArrowPathIcon, CloudArrowUpIcon, DocumentDuplicateIcon, ClipboardDocumentListIcon, Squares2X2Icon, NoSymbolIcon, CurrencyDollarIcon, TruckIcon, Cog6ToothIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import { useCategoryStore } from '@/src/store/category'
import { ManageKeysModal } from '../_components/ManageKeysModal'

export function ListingsTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const { user } = useAuthStore()
  const { convertPrice, getAdminSymbol, getConvertedAmount } = useCurrencyStore()
  const { categories, fetchCategories } = useCategoryStore()
  const [listings, setListings] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [showFormModal, setShowFormModal] = useState(false)
  const [editing, setEditing] = useState<any>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'draft' | 'disabled'>('all')

  // Enhanced Key Upload State
  const [showKeyUpload, setShowKeyUpload] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<any>(null)
  const [uploadVariantId, setUploadVariantId] = useState<string>('')
  const [manageKeysProduct, setManageKeysProduct] = useState<any>(null)

  const [keyText, setKeyText] = useState('')
  const [uploadingKeys, setUploadingKeys] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [autoFormat, setAutoFormat] = useState(false)
  const [previewStats, setPreviewStats] = useState({
    total: 0,
    valid: 0,
    duplicates: 0,
    lines: [] as string[]
  })

  const [formSaving, setFormSaving] = useState(false)
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    price: '',
    categoryId: '',
    imageUrl: '',
    region: 'Global',
    deliveryText: '',
    regionText: '',
    deliveryType: 'AUTO' as 'AUTO' | 'MANUAL',
    manualStock: 0,
    warrantyDays: 1,
    requireEmail: false,
    requireWhatsapp: false,
    requireContactAfterPayment: false,
    contactInstruction: '',
    variants: [] as any[],
  })


  useEffect(() => {
    const controller = new AbortController()
    fetchListings(controller.signal)
    fetchCategories()
    return () => controller.abort()
  }, [fetchCategories])


  // Process keys whenever text or auto-format changes
  useEffect(() => {
    if (!showKeyUpload) return

    let lines = keyText.split(/\r?\n/)

    if (autoFormat) {
      lines = lines.map(l => l.trim()).filter(l => l)
    }

    // Identify duplicates within current input (client-side only)
    const seen = new Set()
    const duplicates = new Set()
    const validLines = []

    // We only count duplicates for non-empty lines
    const contentLines = lines.filter(l => l.trim().length > 0)

    for (const line of contentLines) {
      const normalized = line.trim()
      if (seen.has(normalized)) {
        duplicates.add(normalized)
      } else {
        seen.add(normalized)
        validLines.push(normalized)
      }
    }

    setPreviewStats({
      total: contentLines.length,
      valid: validLines.length,
      duplicates: contentLines.length - validLines.length,
      lines: contentLines
    })
  }, [keyText, autoFormat, showKeyUpload])

  const fetchListings = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/listings', { signal })
      if (!signal?.aborted) {
        setListings(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch listings:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }




  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormSaving(true)
    try {
      const variantStockTotal = formData.variants.reduce((sum: number, v: any) => sum + (parseInt(v.stock) || 0), 0)
      const effectiveManualStock = formData.deliveryType === 'MANUAL'
        ? (formData.variants.length > 0 ? variantStockTotal : formData.manualStock)
        : 0
      const payload: any = {
        title: formData.title,
        price: parseFloat(formData.price), // Raw display-currency amount; backend normalizes to USD
        categoryId: formData.categoryId,
        description: formData.description || null,
        imageUrl: formData.imageUrl || null, // Allow clearing image by sending null
        region: formData.region || 'Global',
        deliveryText: formData.deliveryText || null,
        regionText: formData.regionText || null,
        deliveryType: formData.deliveryType,
        manualStock: effectiveManualStock,
        warrantyHours: (formData.warrantyDays || 0) * 24,
        requireEmail: formData.requireEmail,
        requireWhatsapp: formData.requireWhatsapp,
        requireContactAfterPayment: formData.requireContactAfterPayment,
        contactInstruction: formData.contactInstruction || null,
        variants: formData.variants?.length ? formData.variants.map((v: any) => ({
          id: v.id,
          variantName: v.variantName,
          price: parseFloat(v.price),
          stock: parseInt(v.stock) || 0,
          warrantyHours: (v.warrantyDays !== undefined && v.warrantyDays !== null) ? (parseInt(v.warrantyDays) * 24) : null,
        })) : [],
      }

      if (editing) {
        const res = await api.put(`/products/${editing.id}`, payload)
        // Immediately update local state so the stock column reflects the change
        setListings(prev => prev.map(l => l.id === editing.id ? { ...l, ...res.data } : l))
        snackbar.success('Product updated successfully')
      } else {
        await api.post('/products', payload)
        snackbar.success('Product created successfully')
      }
      setShowFormModal(false)
      setEditing(null)
      resetForm()
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to save product')
    } finally {
      setFormSaving(false)
    }
  }

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      price: '',
      categoryId: '',
      imageUrl: '',
      region: 'Global',
      deliveryText: '',
      regionText: '',
      deliveryType: 'AUTO',
      manualStock: 0,
      warrantyDays: 1,
      requireEmail: false,
      requireWhatsapp: false,
      requireContactAfterPayment: false,
      contactInstruction: '',
      variants: [],
    })
  }

  const handleError = (error: any, defaultMsg: string) => {
    const errorMsg = error.response?.data?.error ||
      error.response?.data?.errors?.[0]?.msg ||
      error.message ||
      defaultMsg
    snackbar.error(errorMsg)
  }

  const handleEdit = (product: any) => {
    setEditing(product)
    setFormData({
      title: product.title,
      description: product.description || '',
      price: getConvertedAmount(Number(product.price)).toFixed(2),
      categoryId: product.categoryId,
      imageUrl: product.imageUrl || '',
      region: product.region || 'Global',
      deliveryText: product.deliveryText || '',
      regionText: product.regionText || '',
      deliveryType: product.deliveryType || 'AUTO',
      manualStock: product.manualStock || 0,
      warrantyDays: Math.floor((product.warrantyHours || 0) / 24),
      requireEmail: !!product.requireEmail,
      requireWhatsapp: !!product.requireWhatsapp,
      requireContactAfterPayment: !!product.requireContactAfterPayment,
      contactInstruction: product.contactInstruction || '',
      variants: Array.isArray(product.variants) ? product.variants.map((v: any) => ({
        ...v,
        price: getConvertedAmount(Number(v.price)).toFixed(2),
        warrantyDays: v.warrantyHours !== null ? Math.floor(v.warrantyHours / 24) : product.warrantyHours ? Math.floor(product.warrantyHours / 24) : 1
      })) : [],
    })
    setShowFormModal(true)
  }

  const handleUploadKeys = (product: any) => {
    setSelectedProduct(product)
    if (product.deliveryType === 'AUTO' && Array.isArray(product.variants) && product.variants.length > 0) {
      setUploadVariantId(product.variants[0].id)
    } else {
      setUploadVariantId('')
    }
    setKeyText('')
    setAutoFormat(false)
    setShowKeyUpload(true)
  }

  const handleManageKeys = (product: any) => {
    setManageKeysProduct(product)
  }

  // Drag and Drop Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        const text = await file.text()
        setKeyText(prev => {
          const separator = prev && !prev.endsWith('\n') ? '\n' : ''
          return prev + separator + text
        })
        snackbar.success('File loaded successfully')
      } else {
        snackbar.error('Only .txt files are supported')
      }
    }
  }

  const handleKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct || !keyText.trim()) return
    const requiresVariantSelection =
      selectedProduct.deliveryType === 'AUTO' &&
      Array.isArray(selectedProduct.variants) &&
      selectedProduct.variants.length > 0
    if (requiresVariantSelection && !uploadVariantId) {
      snackbar.error('Please select a variant before uploading keys for this AUTO product.')
      return
    }

    const keysToUpload = autoFormat
      ? previewStats.lines.join('\n')
      : keyText

    setUploadingKeys(true)
    try {
      const res = await api.post(`/products/${selectedProduct.id}/keys`, {
        keys: keysToUpload,
        variantId: uploadVariantId || null,
      })

      const inserted = new Set(res.data.insertedKeys || [])
      const currentLines = keyText.split(/\r?\n/)
      const remainingLines = currentLines.filter(line => {
        const trimmed = line.trim()
        return trimmed.length > 0 && !inserted.has(trimmed)
      })

      const newText = remainingLines.join('\n')
      setKeyText(newText)

      if (newText.length === 0) {
        snackbar.success(res.data.message || 'All keys uploaded!')
        setShowKeyUpload(false)
        setSelectedProduct(null)
      } else {
        snackbar.success(`Uploaded ${res.data.inserted}. ${res.data.skipped} duplicates skipped. Check remaining items.`)
      }

      fetchListings() // Refresh to update stock
    } catch (error: any) {
      handleError(error, 'Failed to upload keys')
    } finally {
      setUploadingKeys(false)
    }
  }

  const handleArchive = async (product: any) => {
    const result = await confirmAction({
      title: 'Archive Listing',
      description: 'The listing will be hidden from the store but kept in your history for existing orders.',
      confirmText: 'Archive Listing',
      variant: 'info'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=archive`)
      snackbar.success(res.data.message || 'Listing archived')
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to archive listing')
    }
  }

  const handlePermanentDelete = async (product: any) => {
    const result = await confirmAction({
      title: 'Permanently Delete',
      description: 'This will completely wipe the listing and its keys. This action cannot be undone!',
      confirmText: 'Delete Forever',
      variant: 'danger'
    })

    if (!result.confirmed) return

    try {
      const res = await api.delete(`/products/${product.id}?mode=permanent`)
      snackbar.success(res.data.message || 'Listing deleted permanently')
      setListings(prev => prev.filter(l => l.id !== product.id))
    } catch (error: any) {
      handleError(error, 'Failed to delete listing')
    }
  }

  const handleToggleActive = async (product: any) => {
    const willEnable = !product.isActive
    if (!willEnable) {
      const result = await confirmAction({
        title: 'Disable Listing',
        description: 'This listing will be hidden from buyers until you enable it again.',
        confirmText: 'Disable Listing',
        cancelText: 'Cancel',
        variant: 'warning',
      })

      if (!result.confirmed) return
    }

    try {
      await api.put(`/products/${product.id}`, { isActive: willEnable })
      snackbar.success(willEnable ? 'Listing enabled' : 'Listing disabled')
      setListings(prev => prev.map(l => l.id === product.id ? { ...l, isActive: willEnable } : l))
    } catch (error: any) {
      handleError(error, 'Failed to update listing')
    }
  }

  const getListingStatus = (listing: any) => {
    if (listing.isDeleted) return { label: 'Draft', className: 'bg-slate-500/20 text-slate-300 border-slate-500/30' }
    if (!listing.isActive) return { label: 'Disabled', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' }
    return { label: 'Active', className: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' }
  }

  const filteredListings = listings.filter((l) => {
    if (statusFilter === 'active') return l.isActive && !l.isDeleted
    if (statusFilter === 'disabled') return !l.isActive && !l.isDeleted
    if (statusFilter === 'draft') return l.isDeleted
    return true
  })

  return (
    <div className="animate-slide-up">
      {/* Section header + Create button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <h2 className="text-xl sm:text-2xl font-bold text-white">My Listings</h2>
        <button
          onClick={() => { setShowFormModal(true); setEditing(null); resetForm() }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-purple-600 hover:bg-purple-700 text-white transition-colors"
        >
          <PlusIcon className="w-4 h-4" />
          Create Listing
        </button>
      </div>

      {/* Filter + Table - full width (form in modal) */}
      <div className="glass rounded-xl border border-card-border overflow-hidden">
        <div className="px-6 py-4 border-b border-card-border flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            {(['all', 'active', 'draft', 'disabled'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${statusFilter === f
                  ? 'bg-purple-600 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                  }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          <div className="p-8 space-y-4 animate-pulse">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-12 bg-white/5 rounded-lg" />
            ))}
          </div>
        ) : filteredListings.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-white/5">
                <tr>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Product</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Stock</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Price</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">Sales</th>
                  <th className="px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-card-border">
                {filteredListings.map((listing) => {
                  const status = getListingStatus(listing)
                  return (
                    <tr key={listing.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {listing.imageUrl ? (
                            <img src={listing.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center flex-shrink-0">
                              <ClipboardDocumentListIcon className="w-5 h-5 text-gray-500" />
                            </div>
                          )}
                          <span className="font-medium text-white truncate max-w-[140px] sm:max-w-[200px]">{listing.title}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-medium border ${status.className}`}>
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-300">{listing.stock ?? 0}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-purple-400">{convertPrice(Number(listing.price))}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400">{listing._count?.orderItems ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleEdit(listing)}
                            disabled={listing.isDeleted}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${listing.isDeleted
                              ? 'text-gray-600 border-gray-700 cursor-not-allowed'
                              : 'text-cyan-300 border-cyan-500/30 hover:bg-cyan-500/20'
                              }`}
                            title="Edit listing"
                          >
                            Edit
                          </button>
                          {!listing.isDeleted && (
                            <button
                              onClick={() => handleToggleActive(listing)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${listing.isActive
                                ? 'text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                                : 'text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                                }`}
                              title={listing.isActive ? 'Disable listing' : 'Enable listing'}
                            >
                              {listing.isActive ? 'Disable' : 'Enable'}
                            </button>
                          )}
                          <button
                            onClick={() => handleUploadKeys(listing)}
                            disabled={listing.isDeleted || listing.deliveryType === 'MANUAL'}
                            title={listing.deliveryType === 'MANUAL' ? 'Manual delivery - no keys' : 'Upload keys'}
                            className={`p-2 rounded-lg transition-colors ${listing.isDeleted || listing.deliveryType === 'MANUAL'
                              ? 'text-gray-600 cursor-not-allowed'
                              : 'text-cyan-400 hover:bg-cyan-500/20'
                              }`}
                          >
                            <PlusIcon className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleManageKeys(listing)}
                            className="p-2 rounded-lg text-blue-400 hover:bg-blue-500/20 transition-colors"
                            title="Manage keys"
                          >
                            <Squares2X2Icon className="w-4 h-4" />
                          </button>
                          {listing.isDeleted ? (
                            <button
                              onClick={() => handlePermanentDelete(listing)}
                              className="p-2 rounded-lg text-red-400 hover:bg-red-500/20 transition-colors"
                              title="Delete forever"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleArchive(listing)}
                              className="p-2 rounded-lg text-gray-400 hover:bg-gray-500/20 transition-colors"
                              title="Archive"
                            >
                              <NoSymbolIcon className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-16 px-4">
            <ClipboardDocumentListIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
            <p className="text-gray-400 mb-2">
              {listings.length === 0 ? 'No listings yet' : 'No listings match this filter'}
            </p>
            {listings.length === 0 && (
              <button
                onClick={() => { setShowFormModal(true); setEditing(null); resetForm() }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg font-medium text-purple-400 hover:text-purple-300 border border-purple-500/30 hover:border-purple-500/50 transition-colors"
              >
                <PlusIcon className="w-4 h-4" />
                Create your first listing
              </button>
            )}
          </div>
        )}
      </div>

      {/* Create/Edit Form Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 sm:p-6"
          onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
        >
          <div
            className="bg-[#0f0f13] rounded-2xl border border-white/10 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl ring-1 ring-white/5 animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-white/[0.05] to-transparent shrink-0">
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">
                  {editing ? 'Edit Product' : 'Create New Product'}
                </h3>
                <p className="text-sm text-gray-400 mt-1">Fill in the details below to list your item on the marketplace.</p>
              </div>
              <button
                type="button"
                onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
                className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all bg-white/5"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body - scrollable */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar">
              <div className="p-6 space-y-8">
                {/* Basic Info */}
                <section className="space-y-5">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                      <InformationCircleIcon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <h4 className="text-base font-semibold text-white tracking-wide">Basic Details</h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="md:col-span-2 group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-cyan-400 transition-colors">Product Title</label>
                      <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        required
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 text-white placeholder-gray-600 transition-all"
                        placeholder="e.g. Netflix Premium 1 Month"
                      />
                    </div>

                    <div className="md:col-span-2 group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-cyan-400 transition-colors">Description</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 text-white placeholder-gray-600 resize-y min-h-[100px] transition-all custom-scrollbar"
                        placeholder="Detailed description of your product, features, terms..."
                      />
                    </div>

                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-cyan-400 transition-colors">Category</label>
                      <select
                        value={formData.categoryId}
                        onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                        required
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 text-white transition-all appearance-none [&>option]:bg-gray-900"
                      >
                        <option value="" disabled>Select category</option>
                        {categories.map((cat: any) => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-cyan-400 transition-colors">Image URL</label>
                      <input
                        type="url"
                        value={formData.imageUrl}
                        onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-cyan-500 text-white placeholder-gray-600 transition-all"
                        placeholder="https://example.com/image.jpg"
                      />
                    </div>
                  </div>
                </section>

                {/* Pricing & Warranty */}
                <section className="space-y-5 pt-2">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                        <CurrencyDollarIcon className="w-5 h-5 text-emerald-400" />
                      </div>
                      <h4 className="text-base font-semibold text-white tracking-wide">Pricing, Warranty & Variants</h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFormData({
                        ...formData,
                        variants: [...formData.variants, { id: undefined, variantName: '', price: formData.price || '0', stock: 0, warrantyDays: formData.warrantyDays || 1 }]
                      })}
                      className="text-sm font-medium text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition-colors"
                    >
                      <PlusIcon className="w-4 h-4" />
                      Add Variant
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-emerald-400 transition-colors">Price ({getAdminSymbol()})</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                          <span className="text-gray-500 font-medium">{getAdminSymbol()}</span>
                        </div>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={formData.price}
                          onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                          required
                          className="w-full pl-11 pr-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 text-white placeholder-gray-600 transition-all font-medium"
                          placeholder="0.00"
                        />
                      </div>
                    </div>

                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-emerald-400 transition-colors">Warranty Duration</label>
                      <div className="relative">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={formData.warrantyDays}
                          onChange={(e) => {
                            const val = parseInt(e.target.value)
                            setFormData({ ...formData, warrantyDays: isNaN(val) ? 0 : val })
                          }}
                          className="w-full px-4 pr-16 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 text-white transition-all font-medium"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 text-sm font-medium border-l border-white/10 pl-3">days</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-2 ml-1">Set 0 for no warranty. Default: 1 day.</p>
                    </div>
                  </div>

                  <div className="rounded-xl p-4 bg-gradient-to-br from-white/[0.03] to-transparent border border-white/5 flex items-start gap-4">
                    <div className="w-10 h-10 rounded-full bg-cyan-500/10 flex items-center justify-center flex-shrink-0 border border-cyan-500/20">
                      <InformationCircleIcon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div>
                      <h5 className="text-sm font-medium text-white mb-1">Stock Management</h5>
                      <p className="text-sm text-gray-400 leading-relaxed">
                        {formData.deliveryType === 'AUTO'
                          ? 'For automatic delivery, stock is calculated automatically from the valid keys you upload after creating this product.'
                          : 'For manual delivery, stock is managed by the manual value you set below.'}
                      </p>
                    </div>
                  </div>

                  {formData.variants.length > 0 && (
                    <div className="space-y-3">
                      {formData.variants.map((variant: any, idx: number) => (
                        <div key={idx} className="flex flex-col sm:flex-row items-end gap-3 p-4 rounded-xl border border-white/10 bg-white/[0.02] animate-in slide-in-from-top-2">
                          <div className="w-full sm:flex-1 group">
                            <label className="block text-xs font-medium mb-1.5 text-gray-400 group-focus-within:text-indigo-400 transition-colors">Variant Name</label>
                            <input
                              type="text"
                              value={variant.variantName}
                              onChange={(e) => {
                                const newVariants = [...formData.variants]
                                newVariants[idx].variantName = e.target.value
                                setFormData({ ...formData, variants: newVariants })
                              }}
                              required
                              placeholder="e.g. 1 Month"
                              className="w-full px-3 py-2.5 text-sm bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-white transition-all"
                            />
                          </div>
                          <div className="w-full sm:w-32 group">
                            <label className="block text-xs font-medium mb-1.5 text-gray-400 group-focus-within:text-indigo-400 transition-colors">Price ({getAdminSymbol()})</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={variant.price}
                              onChange={(e) => {
                                const newVariants = [...formData.variants]
                                newVariants[idx].price = e.target.value
                                setFormData({ ...formData, variants: newVariants })
                              }}
                              required
                              className="w-full px-3 py-2.5 text-sm bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-white transition-all"
                            />
                          </div>
                          {formData.deliveryType === 'MANUAL' && (
                            <div className="w-full sm:w-28 group animate-in fade-in zoom-in-95 duration-200">
                              <label className="block text-xs font-medium mb-1.5 text-gray-400 group-focus-within:text-indigo-400 transition-colors">Manual Stock</label>
                              <input
                                type="number"
                                min="0"
                                value={variant.stock}
                                onChange={(e) => {
                                  const newVariants = [...formData.variants]
                                  newVariants[idx].stock = parseInt(e.target.value) || 0
                                  setFormData({ ...formData, variants: newVariants })
                                }}
                                required
                                className="w-full px-3 py-2.5 text-sm bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-white transition-all"
                              />
                            </div>
                          )}
                          <div className="w-full sm:w-28 group">
                            <label className="block text-xs font-medium mb-1.5 text-gray-400 group-focus-within:text-indigo-400 transition-colors">Warranty (Days)</label>
                            <input
                              type="number"
                              min="0"
                              value={variant.warrantyDays}
                              onChange={(e) => {
                                const newVariants = [...formData.variants]
                                newVariants[idx].warrantyDays = parseInt(e.target.value) || 0
                                setFormData({ ...formData, variants: newVariants })
                              }}
                              className="w-full px-3 py-2.5 text-sm bg-black/20 border border-white/10 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-white transition-all"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const newVariants = formData.variants.filter((_, i) => i !== idx)
                              setFormData({ ...formData, variants: newVariants })
                            }}
                            className="p-2.5 rounded-lg text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-all flex-shrink-0"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <div className="rounded-xl p-3 bg-indigo-500/5 border border-indigo-500/10 flex items-start gap-3 mt-4">
                        <InformationCircleIcon className="w-5 h-5 text-indigo-400 flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-gray-400 leading-relaxed">
                          Optional variants live inside Pricing & Warranty. Buyers must choose one variant when variants exist.
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* Delivery Settings */}
                <section className="space-y-5 pt-2">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-500/20 flex items-center justify-center">
                      <TruckIcon className="w-5 h-5 text-orange-400" />
                    </div>
                    <h4 className="text-base font-semibold text-white tracking-wide">Delivery Methods</h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-orange-400 transition-colors">Delivery Type</label>
                      <select
                        value={formData.deliveryType}
                        onChange={(e) => setFormData({ ...formData, deliveryType: e.target.value as 'AUTO' | 'MANUAL' })}
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 text-white transition-all appearance-none [&>option]:bg-gray-900"
                      >
                        <option value="AUTO">⚡ Auto (Digital Keys)</option>
                        <option value="MANUAL">📦 Manual Delivery</option>
                      </select>
                    </div>

                    {formData.deliveryType === 'MANUAL' && formData.variants.length === 0 && (
                      <div className="animate-in fade-in slide-in-from-top-2 duration-300 group">
                        <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-orange-400 transition-colors">Manual Stock Limit</label>
                        <input
                          type="number"
                          min="0"
                          value={formData.manualStock}
                          onChange={(e) => setFormData({ ...formData, manualStock: parseInt(e.target.value) || 0 })}
                          required
                          className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 text-white transition-all"
                        />
                      </div>
                    )}

                    {formData.deliveryType === 'MANUAL' && formData.variants.length > 0 && (
                      <div className="md:col-span-2 rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
                        <p className="text-xs text-blue-200">
                          Manual stock limit is managed automatically from variant stocks.
                        </p>
                      </div>
                    )}

                    <div className={`group ${formData.deliveryType === 'MANUAL' && formData.variants.length === 0 ? 'md:col-span-2' : ''}`}>
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-orange-400 transition-colors">Delivery Instruction (Optional)</label>
                      <input
                        type="text"
                        value={formData.deliveryText}
                        onChange={(e) => setFormData({ ...formData, deliveryText: e.target.value })}
                        placeholder="e.g. Delivered within 5-10 minutes via email"
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 text-white placeholder-gray-600 transition-all"
                      />
                    </div>
                  </div>
                </section>

                {/* Requirements & Customizations */}
                <section className="space-y-5 pt-2">
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                    <div className="w-8 h-8 rounded-lg bg-pink-500/20 flex items-center justify-center">
                      <Cog6ToothIcon className="w-5 h-5 text-pink-400" />
                    </div>
                    <h4 className="text-base font-semibold text-white tracking-wide">Buyer Requirements</h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="flex items-start gap-4 p-4 rounded-xl border border-white/10 bg-white/[0.02] cursor-pointer hover:border-pink-500/40 hover:bg-white/[0.04] transition-all group">
                      <div className="relative flex items-center pt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={formData.requireEmail}
                          onChange={(e) => setFormData({ ...formData, requireEmail: e.target.checked })}
                          className="peer sr-only"
                        />
                        <div className="w-5 h-5 rounded border border-gray-500 bg-black/20 peer-checked:bg-pink-500 peer-checked:border-pink-500 flex items-center justify-center transition-all">
                          <svg className="w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white group-hover:text-pink-100 transition-colors">Require Email</p>
                        <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">Ensure buyers input an email address to receive order updates.</p>
                      </div>
                    </label>

                    <label className="flex items-start gap-4 p-4 rounded-xl border border-white/10 bg-white/[0.02] cursor-pointer hover:border-pink-500/40 hover:bg-white/[0.04] transition-all group">
                      <div className="relative flex items-center pt-0.5 shrink-0">
                        <input
                          type="checkbox"
                          checked={formData.requireWhatsapp}
                          onChange={(e) => setFormData({ ...formData, requireWhatsapp: e.target.checked })}
                          className="peer sr-only"
                        />
                        <div className="w-5 h-5 rounded border border-gray-500 bg-black/20 peer-checked:bg-pink-500 peer-checked:border-pink-500 flex items-center justify-center transition-all">
                          <svg className="w-3 h-3 text-white opacity-0 peer-checked:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                        </div>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white group-hover:text-pink-100 transition-colors">Require WhatsApp</p>
                        <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">Buyers must provide a valid WhatsApp number for manual contact.</p>
                      </div>
                    </label>
                  </div>

                  {(formData.requireEmail || formData.requireWhatsapp) && (
                    <div className="p-5 rounded-xl border border-pink-500/20 bg-pink-500/5 animate-in fade-in zoom-in-95 duration-200">
                      <p className="text-sm font-semibold text-pink-200 mb-4">When should we collect these details?</p>
                      <div className="flex flex-col sm:flex-row gap-5">
                        <label className="flex items-center gap-3 text-sm text-gray-300 cursor-pointer hover:text-white transition-colors">
                          <input
                            type="radio"
                            name="requireContactTiming"
                            checked={!formData.requireContactAfterPayment}
                            onChange={() => setFormData({ ...formData, requireContactAfterPayment: false })}
                            className="w-4 h-4 text-pink-500 border-gray-600 focus:ring-pink-500 focus:ring-offset-gray-900 bg-black/30"
                          />
                          Before payment
                        </label>
                        <label className="flex items-center gap-3 text-sm text-gray-300 cursor-pointer hover:text-white transition-colors">
                          <input
                            type="radio"
                            name="requireContactTiming"
                            checked={formData.requireContactAfterPayment}
                            onChange={() => setFormData({ ...formData, requireContactAfterPayment: true })}
                            className="w-4 h-4 text-pink-500 border-gray-600 focus:ring-pink-500 focus:ring-offset-gray-900 bg-black/30"
                          />
                          After payment
                        </label>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-pink-400 transition-colors">Post-Purchase Message (Optional)</label>
                      <textarea
                        value={formData.contactInstruction}
                        onChange={(e) => setFormData({ ...formData, contactInstruction: e.target.value })}
                        placeholder="e.g. Please join our Discord and open a ticket with your order ID."
                        rows={2}
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-500/50 focus:border-pink-500 text-white placeholder-gray-600 resize-y min-h-[50px] transition-all custom-scrollbar"
                      />
                    </div>
                    <div className="group">
                      <label className="block text-sm font-medium mb-2 text-gray-300 group-focus-within:text-pink-400 transition-colors">Target Region (Optional)</label>
                      <input
                        type="text"
                        value={formData.regionText}
                        onChange={(e) => setFormData({ ...formData, regionText: e.target.value })}
                        placeholder="e.g. Global, or EU Server"
                        className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-500/50 focus:border-pink-500 text-white placeholder-gray-600 transition-all"
                      />
                    </div>
                  </div>
                </section>
              </div>

              {/* Form actions - sticky at bottom */}
              <div className="px-6 py-4 border-t border-white/10 flex-shrink-0 flex items-center justify-end gap-3 bg-gradient-to-r from-white/[0.02] to-transparent">
                <button
                  type="button"
                  onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
                  className="px-5 py-2.5 rounded-xl font-medium text-gray-300 hover:text-white hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-semibold text-black bg-white hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(255,255,255,0.1)] hover:shadow-[0_0_25px_rgba(255,255,255,0.2)]"
                >
                  {formSaving ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-black" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Saving...
                    </>
                  ) : (
                    editing ? 'Save Changes' : 'Create Product'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Enhanced Key Upload Modal */}
      {showKeyUpload && selectedProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-card-border max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">Upload Keys / Accounts</h3>
              <button
                onClick={() => {
                  setShowKeyUpload(false)
                  setSelectedProduct(null)
                  setKeyText('')
                }}
                className="text-gray-400 hover:text-white"
              >
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>

            <div className="mb-6 space-y-4">
              <div>
                <p className="text-sm text-gray-400 mb-2">
                  Product: <span className="text-white font-semibold">{selectedProduct.title}</span>
                </p>
                <p className="text-xs text-gray-500">
                  Enter one key or account per line. Use the tools below to format or clean your list.
                  <br />
                  <span className="text-purple-400 font-semibold">Account format:</span> user:password or email:password
                </p>
              </div>

              {selectedProduct.variants && selectedProduct.variants.length > 0 && (
                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
                  <label className="block text-sm font-medium text-gray-300">
                    Associate with Variant {selectedProduct.deliveryType === 'AUTO' ? '(Required for AUTO)' : '(Optional)'}
                  </label>
                  <select
                    value={uploadVariantId}
                    onChange={(e) => setUploadVariantId(e.target.value)}
                    className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500/50 text-white transition-all appearance-none [&>option]:bg-gray-900"
                  >
                    {selectedProduct.deliveryType !== 'AUTO' && (
                      <option value="">Base Product / No Variant</option>
                    )}
                    {selectedProduct.variants.map((v: any) => (
                      <option key={v.id} value={v.id}>
                        {v.variantName} (Stock: {v.stock})
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-gray-500 italic">
                    {selectedProduct.deliveryType === 'AUTO'
                      ? 'AUTO product with variants: keys must be uploaded to a specific variant.'
                      : 'Select a variant if these keys only apply to a specific option. Otherwise, they will be added to the general pool.'}
                  </p>
                </div>
              )}
            </div>

            <form
              onSubmit={handleKeySubmit}
              className="space-y-4"
            >
              <div
                className={`relative rounded-lg transition-all ${dragActive ? 'ring-2 ring-purple-500 scale-[1.01]' : ''}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                {/* Tools Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 p-2 bg-white/5 rounded-t-lg border border-card-border border-b-0">
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoFormat}
                        onChange={(e) => setAutoFormat(e.target.checked)}
                        className="rounded border-gray-600 bg-gray-700 text-purple-600 focus:ring-purple-500"
                      />
                      <span>Auto-format (Trim & Skip Empty)</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setKeyText('')}
                      className="text-xs px-2 py-1 bg-white/5 hover:bg-white/10 rounded text-gray-400 hover:text-white transition-colors"
                    >
                      Clear All
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea
                    value={keyText}
                    onChange={(e) => setKeyText(e.target.value)}
                    placeholder={dragActive ? "Drop .txt file here..." : "Paste keys here or drag and drop a .txt file...\n\nKEY-12345-ABCDE\nuser@example.com:password123"}
                    className={`w-full px-4 py-3 bg-white/5 border border-card-border rounded-b-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white font-mono text-sm min-h-[200px] ${dragActive ? 'bg-purple-500/10' : ''}`}
                    required
                  />
                  {dragActive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 rounded-b-lg backdrop-blur-sm pointer-events-none">
                      <p className="text-white font-bold text-lg">Drop .txt file to load</p>
                    </div>
                  )}
                </div>

                {/* Footer Stats */}
                <div className="mt-2 flex flex-wrap gap-4 text-xs">
                  <span className="text-gray-400">
                    Total: <span className="text-white">{previewStats.total}</span>
                  </span>
                  <span className="text-green-400">
                    Valid: {previewStats.valid}
                  </span>
                  {previewStats.duplicates > 0 && (
                    <span className="text-orange-400 flex items-center gap-1">
                      <InformationCircleIcon className="w-3 h-3" />
                      Duplicates: {previewStats.duplicates}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={uploadingKeys || !keyText.trim()}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {uploadingKeys ? 'Uploading...' : `Upload ${previewStats.valid} Keys / Accounts`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowKeyUpload(false)
                    setSelectedProduct(null)
                    setKeyText('')
                  }}
                  className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg font-medium transition-all"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Keys Modal */}
      {manageKeysProduct && (
        <ManageKeysModal
          product={manageKeysProduct}
          onClose={() => {
            setManageKeysProduct(null)
            fetchListings() // Refresh stock when closing management modal
          }}
          isAdmin={user?.isAdmin}
        />
      )}
    </div>
  )
}
