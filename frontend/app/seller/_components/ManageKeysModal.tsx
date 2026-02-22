'use client'

import React, { useEffect, useState } from 'react'
import { XMarkIcon, TrashIcon, PencilIcon, CheckCircleIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import axios from 'axios'
import { useConfirm } from '@/src/hooks/useConfirm'

export function ManageKeysModal({ product, onClose, isAdmin }: { product: any, onClose: () => void, isAdmin?: boolean }) {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [keys, setKeys] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingKey, setEditingKey] = useState<any>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [filter, setFilter] = useState<'all' | 'available' | 'sold'>('all')
  const [bulkDeleting, setBulkDeleting] = useState(false)
  const [deletingSold, setDeletingSold] = useState(false)

  // Edit Form
  const [editValue, setEditValue] = useState('')
  const [editStatus, setEditStatus] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchKeys(controller.signal)
    return () => controller.abort()
  }, [product])

  const fetchKeys = async (signal?: AbortSignal) => {
    try {
      const res = await api.get(`/products/${product.id}/keys`, { signal })
      if (!signal?.aborted) {
        setKeys(res.data)
        setSelectedIds((prev) => prev.filter((id) => res.data.some((k: any) => k.id === id)))
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch keys', error)
        snackbar.error('Failed to load keys')
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }

  const filteredItems = keys.filter((item) => {
    if (filter === 'available') return item.status === 'available'
    if (filter === 'sold') return item.status === 'sold'
    return true
  })

  const allVisibleSelected = filteredItems.length > 0 && filteredItems.every((item) => selectedIds.includes(item.id))

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredItems.some((item) => item.id === id)))
      return
    }
    const visibleIds = filteredItems.map((item) => item.id)
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
  }

  const handleDeleteKey = async (keyId: string) => {
    const result = await confirmAction({
      title: 'Delete Key',
      description: 'Are you sure you want to delete this key? This cannot be undone.',
      confirmText: 'Delete Key',
      variant: 'danger'
    })

    if (!result.confirmed) return

    try {
      await api.delete(`/keys/${keyId}`)
      snackbar.success('Key deleted successfully')
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete key')
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return

    const result = await confirmAction({
      title: 'Delete Selected Keys',
      description: `Delete ${selectedIds.length} selected key(s)? This cannot be undone.`,
      confirmText: 'Delete Selected',
      variant: 'danger'
    })

    if (!result.confirmed) return

    setBulkDeleting(true)
    try {
      const res = await api.delete('/inventory/bulk-delete', {
        data: { ids: selectedIds }
      })
      snackbar.success(res.data?.message || `Deleted ${selectedIds.length} key(s)`)
      setSelectedIds([])
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete selected keys')
    } finally {
      setBulkDeleting(false)
    }
  }

  const handleDeleteAllSold = async () => {
    const soldCount = keys.filter((k) => k.status === 'sold').length
    if (soldCount === 0) {
      snackbar.warning('No sold keys to delete')
      return
    }

    const result = await confirmAction({
      title: 'Delete All Sold Keys',
      description: `Delete all sold keys (${soldCount}) for this product?`,
      confirmText: 'Delete Sold Keys',
      variant: 'danger'
    })

    if (!result.confirmed) return

    setDeletingSold(true)
    try {
      const res = await api.delete('/inventory/delete-sold', {
        data: { productId: product.id }
      })
      snackbar.success(res.data?.message || `Deleted ${res.data?.deleted || 0} sold key(s)`)
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to delete sold keys')
    } finally {
      setDeletingSold(false)
    }
  }

  const startEdit = (key: any) => {
    setEditingKey(key)
    setEditValue(key.keyValue)
    setEditStatus(key.status)
  }

  const saveEdit = async () => {
    try {
      await api.put(`/keys/${editingKey.id}`, {
        keyValue: editValue,
        status: editStatus
      })
      snackbar.success('Key updated successfully')
      setEditingKey(null)
      fetchKeys()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to update key')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="glass rounded-2xl p-6 border border-card-border max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between mb-6 flex-shrink-0">
          <div>
            <h3 className="text-xl font-semibold">Manage Inventory</h3>
            <p className="text-sm text-gray-400">{product.title}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {editingKey ? (
          <div className="flex-1 overflow-y-auto mb-4">
            <div className="bg-white/5 p-4 rounded-xl border border-card-border">
              <h4 className="font-semibold mb-4 text-purple-400">Edit Key (Admin)</h4>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Value</label>
                  <input
                    type="text"
                    value={editValue}
                    onChange={e => setEditValue(e.target.value)}
                    className="w-full px-3 py-2 bg-black/20 border border-gray-600 rounded text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Status</label>
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 bg-black/20 border border-gray-600 rounded text-white"
                  >
                    <option value="available">Available</option>
                    <option value="sold">Sold</option>
                    <option value="disabled">Disabled</option>
                  </select>
                </div>
                <div className="flex gap-2 justify-end mt-4">
                  <button onClick={() => setEditingKey(null)} className="px-4 py-2 hover:bg-white/10 rounded">Cancel</button>
                  <button onClick={saveEdit} className="px-4 py-2 bg-purple-600 rounded">Save Changes</button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto min-h-0">
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : keys.length === 0 ? (
              <div className="text-center py-8 text-gray-500">No keys uploaded yet.</div>
            ) : (
              <>
                <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="inline-flex rounded-lg border border-card-border overflow-hidden">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'available', label: 'Available' },
                      { id: 'sold', label: 'Sold' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilter(tab.id as 'all' | 'available' | 'sold')}
                        className={`px-3 py-2 text-sm transition-colors ${filter === tab.id
                          ? 'bg-purple-600/30 text-purple-300'
                          : 'bg-white/5 text-gray-400 hover:text-white'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      disabled={selectedIds.length === 0 || bulkDeleting}
                      className="px-3 py-2 rounded-lg bg-red-500/20 hover:bg-red-500/30 disabled:opacity-50 disabled:cursor-not-allowed text-red-400 border border-red-500/30 text-sm"
                    >
                      {bulkDeleting ? 'Deleting...' : `Delete Selected (${selectedIds.length})`}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteAllSold}
                      disabled={deletingSold}
                      className="px-3 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/30 disabled:opacity-50 disabled:cursor-not-allowed text-red-300 border border-red-600/40 text-sm"
                    >
                      {deletingSold ? 'Deleting...' : 'Delete All Sold'}
                    </button>
                  </div>
                </div>

                {filteredItems.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">No items found.</div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-white/5 sticky top-0 backdrop-blur-md">
                      <tr>
                        <th className="p-3 text-sm font-medium text-gray-400 w-12">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={handleSelectAllVisible}
                            className="w-4 h-4 rounded border-card-border bg-black/20"
                          />
                        </th>
                        <th className="p-3 text-sm font-medium text-gray-400">Value (Masked)</th>
                        <th className="p-3 text-sm font-medium text-gray-400">Variant</th>
                        <th className="p-3 text-sm font-medium text-gray-400">Status</th>
                        <th className="p-3 text-sm font-medium text-gray-400">Added</th>
                        <th className="p-3 text-sm font-medium text-gray-400 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-800">
                      {filteredItems.map((key) => (
                        <tr key={key.id} className="hover:bg-white/5 transition-colors">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(key.id)}
                              onChange={() => toggleSelect(key.id)}
                              className="w-4 h-4 rounded border-card-border bg-black/20"
                            />
                          </td>
                          <td className="p-3 font-mono text-sm max-w-xs truncate" title={isAdmin ? key.keyValue : 'Masked'}>
                            {key.keyValue}
                          </td>
                          <td className="p-3 text-sm">
                            {key.variant ? (
                              <span className="text-indigo-400 font-medium">{key.variant.variantName}</span>
                            ) : (
                              <span className="text-gray-500 italic">Base</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-1 rounded text-xs font-medium border ${key.status === 'available' ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                              key.status === 'sold' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                                'bg-gray-500/10 text-gray-400 border-gray-500/20'
                              }`}>
                              {key.status}
                            </span>
                          </td>
                          <td className="p-3 text-sm text-gray-500">
                            {new Date(key.createdAt).toLocaleDateString()}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex justify-end gap-2">
                              {isAdmin && (
                                <button
                                  onClick={() => startEdit(key)}
                                  className="p-1 text-blue-400 hover:bg-blue-400/10 rounded"
                                  title="Edit (Admin)"
                                >
                                  <PencilIcon className="w-4 h-4" />
                                </button>
                              )}
                              {/* Delete button: Visible if Admin OR (Seller & Available) */}
                              {(isAdmin || key.status === 'available') ? (
                                <button
                                  onClick={() => handleDeleteKey(key.id)}
                                  className="p-1 text-red-400 hover:bg-red-400/10 rounded"
                                  title="Delete"
                                >
                                  <TrashIcon className="w-4 h-4" />
                                </button>
                              ) : (
                                <span className="p-1 w-6 inline-block"></span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
