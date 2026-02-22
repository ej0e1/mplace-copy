'use client'

import React, { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import { PlusIcon, PencilIcon, TrashIcon, XMarkIcon, CheckCircleIcon, InformationCircleIcon, BuildingStorefrontIcon, ArrowPathIcon, CloudArrowUpIcon, DocumentDuplicateIcon, ClipboardDocumentListIcon, Squares2X2Icon, NoSymbolIcon, CurrencyDollarIcon, TruckIcon, Cog6ToothIcon, ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline'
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
  const [currentStep, setCurrentStep] = useState(1)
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
    const seen = new Set()
    const validLines = []
    const contentLines = lines.filter(l => l.trim().length > 0)
    for (const line of contentLines) {
      const normalized = line.trim()
      if (!seen.has(normalized)) {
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
      if (!signal?.aborted) setListings(res.data)
    } catch (error) {
      if (!axios.isCancel(error)) console.error('Failed to fetch listings:', error)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setFormSaving(true)
    try {
      const variantStockTotal = formData.variants.reduce((sum: number, v: any) => sum + (parseInt(v.stock) || 0), 0)
      const effectiveManualStock = formData.deliveryType === 'MANUAL'
        ? (formData.variants.length > 0 ? variantStockTotal : formData.manualStock)
        : 0
      const hasVariants = formData.variants.length > 0
      const effectivePrice = hasVariants
        ? (() => {
            const prices = formData.variants.map((v: any) => parseFloat(v.price)).filter((n) => !isNaN(n) && n >= 0)
            return prices.length > 0 ? Math.min(...prices) : 0
          })()
        : parseFloat(formData.price) || 0
      const payload: any = {
        title: formData.title,
        price: effectivePrice,
        categoryId: formData.categoryId,
        description: formData.description || null,
        imageUrl: formData.imageUrl || null,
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
        setListings(prev => prev.map(l => l.id === editing.id ? { ...l, ...res.data } : l))
        snackbar.success('Product updated successfully')
      } else {
        await api.post('/products', payload)
        snackbar.success('Product created successfully')
      }
      setShowFormModal(false)
      setEditing(null)
      setCurrentStep(1)
      resetForm()
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to save product')
    } finally {
      setFormSaving(false)
    }
  }

  const resetForm = () => {
    setCurrentStep(1)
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
    const errorMsg = error.response?.data?.error || error.response?.data?.errors?.[0]?.msg || error.message || defaultMsg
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
    setCurrentStep(1)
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

  const handleManageKeys = (product: any) => setManageKeysProduct(product)

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true)
    else if (e.type === 'dragleave') setDragActive(false)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        const text = await file.text()
        setKeyText(prev => (prev && !prev.endsWith('\n') ? prev + '\n' + text : prev + text))
        snackbar.success('File loaded successfully')
      } else {
        snackbar.error('Only .txt files are supported')
      }
    }
  }

  const handleKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct || !keyText.trim()) return
    const requiresVariantSelection = selectedProduct.deliveryType === 'AUTO' && Array.isArray(selectedProduct.variants) && selectedProduct.variants.length > 0
    if (requiresVariantSelection && !uploadVariantId) {
      snackbar.error('Please select a variant before uploading keys for this AUTO product.')
      return
    }
    const keysToUpload = autoFormat ? previewStats.lines.join('\n') : keyText
    setUploadingKeys(true)
    try {
      const res = await api.post(`/products/${selectedProduct.id}/keys`, { keys: keysToUpload, variantId: uploadVariantId || null })
      const inserted = new Set(res.data.insertedKeys || [])
      const remainingLines = keyText.split(/\r?\n/).filter(line => {
        const trimmed = line.trim()
        return trimmed.length > 0 && !inserted.has(trimmed)
      })
      const newText = remainingLines.join('\n')
      setKeyText(newText)
      if (newText.length === 0) {
        snackbar.success(res.data.message || 'All keys uploaded!')
        setShowKeyUpload(false); setSelectedProduct(null)
      } else {
        snackbar.success(`Uploaded ${res.data.inserted}. ${res.data.skipped} duplicates skipped.`)
      }
      fetchListings()
    } catch (error: any) {
      handleError(error, 'Failed to upload keys')
    } finally {
      setUploadingKeys(false)
    }
  }

  const handleArchive = async (product: any) => {
    const result = await confirmAction({ title: 'Archive Listing', description: 'Hidden from store but kept for history.', confirmText: 'Archive Listing', variant: 'info' })
    if (!result.confirmed) return
    try {
      const res = await api.delete(`/products/${product.id}?mode=archive`)
      snackbar.success(res.data.message || 'Listing archived')
      fetchListings()
    } catch (error: any) { handleError(error, 'Failed to archive listing') }
  }

  const handlePermanentDelete = async (product: any) => {
    const result = await confirmAction({ title: 'Permanently Delete', description: 'Action cannot be undone!', confirmText: 'Delete Forever', variant: 'danger' })
    if (!result.confirmed) return
    try {
      const res = await api.delete(`/products/${product.id}?mode=permanent`)
      snackbar.success(res.data.message || 'Listing deleted permanently')
      setListings(prev => prev.filter(l => l.id !== product.id))
    } catch (error: any) { handleError(error, 'Failed to delete listing') }
  }

  const handleToggleActive = async (product: any) => {
    const willEnable = !product.isActive
    if (!willEnable) {
      const result = await confirmAction({ title: 'Disable Listing', description: 'Hidden from buyers.', confirmText: 'Disable Listing', variant: 'warning' })
      if (!result.confirmed) return
    }
    try {
      await api.put(`/products/${product.id}`, { isActive: willEnable })
      snackbar.success(willEnable ? 'Listing enabled' : 'Listing disabled')
      setListings(prev => prev.map(l => l.id === product.id ? { ...l, isActive: willEnable } : l))
    } catch (error: any) { handleError(error, 'Failed to update listing') }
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

  const nextStep = () => {
    if (currentStep === 1) {
      const hasVariants = formData.variants.length > 0
      const needsPrice = !hasVariants && (!formData.price || Number(formData.price) <= 0)
      if (!formData.title || !formData.categoryId || needsPrice) {
        snackbar.error(hasVariants ? 'Please fill in Title and Category' : 'Please fill in required basic details (Title, Category, Valid Price)')
        return
      }
    }
    setCurrentStep(prev => Math.min(prev + 1, 3))
  }

  const prevStep = () => setCurrentStep(prev => Math.max(prev - 1, 1))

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

      {/* Filter + Table */}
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
                      <td className="px-4 py-3 flex flex-col">
                        <span className="font-semibold text-purple-400">{convertPrice(Number(listing.price))}</span>
                        {listing.variants?.length > 0 && <span className="text-[10px] text-gray-500">+{listing.variants.length} variants</span>}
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
                            >
                              {listing.isActive ? 'Disable' : 'Enable'}
                            </button>
                          )}
                          <button
                            onClick={() => handleUploadKeys(listing)}
                            disabled={listing.isDeleted || listing.deliveryType === 'MANUAL'}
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
                          >
                            <Squares2X2Icon className="w-4 h-4" />
                          </button>
                          {listing.isDeleted ? (
                            <button
                              onClick={() => handlePermanentDelete(listing)}
                              className="p-2 rounded-lg text-red-400 hover:bg-red-500/20 transition-colors"
                            >
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleArchive(listing)}
                              className="p-2 rounded-lg text-gray-400 hover:bg-gray-500/20 transition-colors"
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
            <p className="text-gray-400 mb-2">No listings found</p>
          </div>
        )}
      </div>

      {/* Listing Builder Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-[60] flex items-center justify-center p-4 sm:p-6"
          onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
        >
          <div
            className="bg-[#0a0a0c] rounded-3xl border border-white/10 w-full max-w-2xl max-h-[95vh] overflow-hidden flex flex-col shadow-[0_0_50px_rgba(0,0,0,0.5)] animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header & Navigation */}
            <div className="px-8 py-6 border-b border-white/5 flex flex-col gap-6 bg-gradient-to-br from-white/[0.03] to-transparent">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {editing ? 'Edit Listing' : 'Listing Builder'}
                  </h3>
                  <p className="text-sm text-gray-400 mt-1">
                    Step {currentStep} of 3: {currentStep === 1 ? 'Basic Details' : currentStep === 2 ? 'Delivery Method' : 'Inventory & Finalize'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { setShowFormModal(false); setEditing(null); resetForm() }}
                  className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 transition-all bg-white/5"
                >
                  <XMarkIcon className="w-6 h-6" />
                </button>
              </div>

              {/* Progress Stepper */}
              <div className="flex items-center gap-2">
                {[1, 2, 3].map((s) => (
                  <React.Fragment key={s}>
                    <div className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${currentStep >= s ? 'bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.4)]' : 'bg-white/10'}`} />
                    {s < 3 && <div className="w-2" />}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Form Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
              <div className="p-8 space-y-10">
                {currentStep === 1 && (
                  <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                    <div className="space-y-6">
                      <div className="group">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Product Title</label>
                        <input
                          type="text"
                          value={formData.title}
                          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                          required
                          className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white placeholder-gray-600 transition-all text-lg font-medium"
                          placeholder="What are you selling?"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="group">
                          <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Category</label>
                          <select
                            value={formData.categoryId}
                            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                            required
                            className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all appearance-none [&>option]:bg-gray-900"
                          >
                            <option value="" disabled>Select category</option>
                            {categories.map((cat: any) => (
                              <option key={cat.id} value={cat.id}>{cat.name}</option>
                            ))}
                          </select>
                        </div>
                        {formData.variants.length === 0 && (
                          <div className="group">
                            <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Price ({getAdminSymbol()})</label>
                            <div className="relative">
                              <span className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-500 font-bold">{getAdminSymbol()}</span>
                              <input
                                type="number"
                                step="0.01"
                                value={formData.price}
                                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                                required
                                className="w-full pl-12 pr-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all font-bold"
                                placeholder="0.00"
                              />
                            </div>
                          </div>
                        )}
                        {formData.variants.length > 0 && (
                          <div className="group md:col-span-2">
                            <p className="text-sm text-gray-500 italic">Pricing is set per variant in Step 3.</p>
                          </div>
                        )}
                      </div>

                      <div className="group">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Warranty Duration (Days)</label>
                        <input
                          type="number"
                          value={formData.warrantyDays}
                          onChange={(e) => setFormData({ ...formData, warrantyDays: parseInt(e.target.value) || 0 })}
                          className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all"
                        />
                      </div>

                      <div className="group">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Image URL</label>
                        <input
                          type="url"
                          value={formData.imageUrl}
                          onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                          className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all"
                          placeholder="Direct link to image (optional)"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {currentStep === 2 && (
                  <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, deliveryType: 'AUTO' })}
                        className={`p-6 rounded-3xl border-2 transition-all text-left flex flex-col gap-4 ${formData.deliveryType === 'AUTO' ? 'border-purple-500 bg-purple-500/10' : 'border-white/5 bg-white/[0.02] hover:border-white/10'}`}
                      >
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${formData.deliveryType === 'AUTO' ? 'bg-purple-500 text-white' : 'bg-white/10 text-gray-400'}`}>
                          <CloudArrowUpIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="font-bold text-white">⚡ Auto Delivery</h4>
                          <p className="text-sm text-gray-400 mt-1">Instant delivery of keys/accounts after payment.</p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, deliveryType: 'MANUAL' })}
                        className={`p-6 rounded-3xl border-2 transition-all text-left flex flex-col gap-4 ${formData.deliveryType === 'MANUAL' ? 'border-orange-500 bg-orange-500/10' : 'border-white/5 bg-white/[0.02] hover:border-white/10'}`}
                      >
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${formData.deliveryType === 'MANUAL' ? 'bg-orange-500 text-white' : 'bg-white/10 text-gray-400'}`}>
                          <TruckIcon className="w-6 h-6" />
                        </div>
                        <div>
                          <h4 className="font-bold text-white">📦 Manual Delivery</h4>
                          <p className="text-sm text-gray-400 mt-1">You fulfill orders manually via chat/email.</p>
                        </div>
                      </button>
                    </div>

                    <div className="space-y-6">
                      <div className="group">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Target Region</label>
                        <input
                          type="text"
                          value={formData.regionText}
                          onChange={(e) => setFormData({ ...formData, regionText: e.target.value })}
                          placeholder="e.g. Global, USA, Asia..."
                          className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all font-medium"
                        />
                      </div>
                      <div className="group">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-purple-400 transition-colors uppercase tracking-wider text-[11px]">Delivery Instructions</label>
                        <textarea
                          value={formData.deliveryText}
                          onChange={(e) => setFormData({ ...formData, deliveryText: e.target.value })}
                          rows={3}
                          className="w-full px-5 py-4 bg-white/[0.03] border border-white/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500 text-white transition-all resize-none"
                          placeholder="Brief note about delivery time or process..."
                        />
                      </div>
                    </div>
                  </div>
                )}

                {currentStep === 3 && (
                  <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                    <div className="bg-white/[0.02] border border-white/10 rounded-3xl p-6">
                      <div className="flex items-center justify-between mb-6">
                        <h4 className="font-bold text-lg text-white">Product Variants ({formData.variants.length})</h4>
                        <button
                          type="button"
                          onClick={() => {
                            const defaultPrice = formData.price || (formData.variants[0]?.price ?? '0')
                            setFormData({ ...formData, variants: [...formData.variants, { id: undefined, variantName: '', price: defaultPrice, stock: 0, warrantyDays: formData.warrantyDays }] })
                          }}
                          className="px-4 py-2 rounded-xl bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 transition-all text-sm font-bold flex items-center gap-2"
                        >
                          <PlusIcon className="w-4 h-4" /> Add Variant
                        </button>
                      </div>

                      {formData.variants.length > 0 ? (
                        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                          {formData.variants.map((v, idx) => (
                            <div key={idx} className="p-5 rounded-2xl bg-white/[0.03] border border-white/5 flex flex-col sm:flex-row items-end gap-4 animate-in fade-in slide-in-from-top-2">
                              <div className="flex-1 w-full">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 mb-1">Name</label>
                                <input
                                  type="text"
                                  value={v.variantName}
                                  onChange={(e) => {
                                    const next = [...formData.variants]; next[idx].variantName = e.target.value; setFormData({ ...formData, variants: next })
                                  }}
                                  className="w-full px-4 py-2 bg-black/20 border border-white/5 rounded-xl focus:border-purple-500 text-white outline-none"
                                />
                              </div>
                              <div className="w-full sm:w-28">
                                <label className="block text-[10px] uppercase tracking-widest text-gray-500 mb-1">Price</label>
                                <input
                                  type="number"
                                  step="0.01"
                                  value={v.price}
                                  onChange={(e) => {
                                    const next = [...formData.variants]; next[idx].price = e.target.value; setFormData({ ...formData, variants: next })
                                  }}
                                  className="w-full px-4 py-2 bg-black/20 border border-white/5 rounded-xl focus:border-purple-500 text-white outline-none"
                                />
                              </div>
                              {formData.deliveryType === 'MANUAL' && (
                                <div className="w-full sm:w-24">
                                  <label className="block text-[10px] uppercase tracking-widest text-gray-500 mb-1">Stock</label>
                                  <input
                                    type="number"
                                    value={v.stock}
                                    onChange={(e) => {
                                      const next = [...formData.variants]; next[idx].stock = parseInt(e.target.value) || 0; setFormData({ ...formData, variants: next })
                                    }}
                                    className="w-full px-4 py-2 bg-black/20 border border-white/5 rounded-xl focus:border-purple-500 text-white outline-none"
                                  />
                                </div>
                              )}
                              <button
                                type="button"
                                onClick={() => setFormData({ ...formData, variants: formData.variants.filter((_, i) => i !== idx) })}
                                className="p-2 text-gray-500 hover:text-red-500 transition-colors"
                              >
                                <TrashIcon className="w-5 h-5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-6 border-2 border-dashed border-white/5 rounded-2xl">
                          <p className="text-sm text-gray-500 italic">No variants active. Using base price.</p>
                        </div>
                      )}
                    </div>

                    {formData.deliveryType === 'MANUAL' && formData.variants.length === 0 && (
                      <div className="group group-focus-within:animate-pulse">
                        <label className="block text-sm font-semibold mb-2 text-gray-400 group-focus-within:text-orange-400 transition-colors uppercase tracking-wider text-[11px]">Direct Stock Count</label>
                        <input
                          type="number"
                          value={formData.manualStock}
                          onChange={(e) => setFormData({ ...formData, manualStock: parseInt(e.target.value) || 0 })}
                          className="w-full px-5 py-4 bg-orange-500/5 border border-orange-500/20 rounded-2xl focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500 text-white transition-all font-bold"
                        />
                      </div>
                    )}

                    <div className="space-y-4">
                      <h4 className="font-bold text-gray-400 uppercase tracking-widest text-[11px]">Final Review</h4>
                      <div className="p-6 rounded-3xl bg-white/[0.02] border border-white/5 grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest">Type</p>
                          <p className="text-white font-medium">{formData.deliveryType === 'AUTO' ? 'Auto' : 'Manual'}</p>
                        </div>
                        <div>
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest">Pricing</p>
                          {formData.variants.length > 0 ? (
                            <div className="space-y-1">
                              <p className="text-purple-400 font-bold">
                                From {formData.variants.reduce((min, v) => {
                                  const p = parseFloat(v.price)
                                  return !isNaN(p) && p >= 0 && (min === null || p < min) ? p : min
                                }, null as number | null) ?? 0} {getAdminSymbol()}
                              </p>
                              <p className="text-xs text-gray-500 truncate" title={formData.variants.map((v: any) => `${v.variantName}: ${v.price}`).join(', ')}>
                                {formData.variants.map((v: any) => `${v.variantName}: ${v.price}`).join(' • ')}
                              </p>
                            </div>
                          ) : (
                            <p className="text-purple-400 font-bold">{formData.price} {getAdminSymbol()}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-8 py-6 border-t border-white/5 flex items-center justify-between bg-white/[0.02] shrink-0">
              <button
                type="button"
                onClick={currentStep === 1 ? () => setShowFormModal(false) : prevStep}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl font-bold text-gray-400 hover:text-white hover:bg-white/10 transition-all"
              >
                {currentStep === 1 ? 'Cancel' : <><ArrowLeftIcon className="w-4 h-4" /> Back</>}
              </button>

              <button
                type="button"
                onClick={currentStep === 3 ? () => handleSubmit() : nextStep}
                disabled={formSaving}
                className={`inline-flex items-center gap-2 px-8 py-3 rounded-2xl font-bold transition-all shadow-xl active:scale-95 ${currentStep === 3 ? 'bg-white text-black hover:bg-gray-200' : 'bg-purple-600 text-white hover:bg-purple-700 shadow-purple-500/20'}`}
              >
                {formSaving ? 'Saving...' : currentStep === 3 ? (editing ? 'Update Listing' : 'Confirm & List') : <>{editing ? 'Next' : 'Continue'} <ArrowRightIcon className="w-4 h-4" /></>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enhanced Key Upload Modal */}
      {showKeyUpload && selectedProduct && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-card-border max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold">Upload Keys / Accounts</h3>
              <button onClick={() => { setShowKeyUpload(false); setSelectedProduct(null); setKeyText('') }} className="text-gray-400 hover:text-white">
                <XMarkIcon className="w-6 h-6" />
              </button>
            </div>
            <div className="mb-6 space-y-4 text-sm text-gray-400">
              <p>Product: <span className="text-white font-semibold">{selectedProduct.title}</span></p>
              {selectedProduct.variants?.length > 0 && (
                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
                  <label className="block font-medium text-gray-300">Target Variant</label>
                  <select value={uploadVariantId} onChange={(e) => setUploadVariantId(e.target.value)} className="w-full px-4 py-2.5 bg-black/40 border border-white/10 rounded-lg text-white outline-none">
                    {selectedProduct.deliveryType !== 'AUTO' && <option value="">Base Product</option>}
                    {selectedProduct.variants.map((v: any) => <option key={v.id} value={v.id}>{v.variantName}</option>)}
                  </select>
                </div>
              )}
            </div>
            <form onSubmit={handleKeySubmit} className="space-y-4">
              <textarea value={keyText} onChange={(e) => setKeyText(e.target.value)} placeholder="Paste keys here (one per line)..." className="w-full px-4 py-3 bg-white/5 border border-card-border rounded-xl focus:ring-2 focus:ring-purple-500 text-white font-mono text-sm min-h-[200px]" required />
              <button type="submit" disabled={uploadingKeys || !keyText.trim()} className="w-full py-4 bg-purple-600 hover:bg-purple-700 rounded-xl font-bold transition-all disabled:opacity-50">
                {uploadingKeys ? 'Uploading...' : 'Upload Keys'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Manage Keys Modal */}
      {manageKeysProduct && (
        <ManageKeysModal
          product={manageKeysProduct}
          onClose={() => { setManageKeysProduct(null); fetchListings() }}
          isAdmin={user?.isAdmin}
        />
      )}
    </div>
  )
}
