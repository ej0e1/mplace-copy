'use client'

import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { TruckIcon, XMarkIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'
import { useCurrencyStore } from '@/src/store/currency'

export function ManualOrdersTab() {
  const snackbar = useSnackbar()
  const { confirmAction } = useConfirm()
  const [orders, setOrders] = useState<any[]>([])
  const { convertPrice } = useCurrencyStore()
  const [loading, setLoading] = useState(true)
  const [deliveringId, setDeliveringId] = useState<string | null>(null)

  // Modal State
  const [showDeliverModal, setShowDeliverModal] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<any>(null)
  const [selectedItem, setSelectedItem] = useState<any>(null)
  const [deliveryContent, setDeliveryContent] = useState('')
  const [cancelReason, setCancelReason] = useState('')
  const [cancellingId, setCancellingId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchManualOrders(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchManualOrders = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/manual-orders', { signal })
      if (!signal?.aborted) {
        setOrders(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch manual orders:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  const openDeliverModal = (item: any) => {
    setSelectedItem(item)
    setDeliveryContent('')
    setShowDeliverModal(true)
  }

  const openCancelModal = (order: any) => {
    setSelectedOrder(order)
    setCancelReason('')
    setShowCancelModal(true)
  }

  const submitDelivery = async () => {
    if (!selectedItem || !deliveryContent.trim()) return

    try {
      setDeliveringId(selectedItem.id)
      await api.post(`/seller/order-items/${selectedItem.id}/deliver`, {
        content: deliveryContent
      })
      snackbar.success('Item delivered successfully!')
      setShowDeliverModal(false)
      setSelectedItem(null)
      fetchManualOrders()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to deliver item')
    } finally {
      setDeliveringId(null)
    }
  }

  const submitCancellation = async () => {
    if (!selectedOrder || !cancelReason.trim()) return

    const confirmation = await confirmAction({
      title: 'Cancel Order & Refund Buyer?',
      description: 'This will cancel the order and refund the buyer 100%. This action cannot be undone.',
      variant: 'danger',
      confirmText: 'Yes, Cancel & Refund',
      cancelText: 'Keep Order',
    })
    if (!confirmation.confirmed) return

    try {
      setCancellingId(selectedOrder.id)
      await api.post(`/orders/${selectedOrder.id}/cancel-manual`, {
        reason: cancelReason
      })
      snackbar.success('Order cancelled and refunded successfully')
      setShowCancelModal(false)
      setSelectedOrder(null)
      fetchManualOrders()
    } catch (error: any) {
      snackbar.error(error.response?.data?.error || 'Failed to cancel order')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Manual Orders</h2>
      <p className="text-gray-400 mb-6">
        Orders from products set to "Manual Delivery". Click "Deliver to Buyer" to send the item details.
      </p>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((item) => (
            <div key={item.id} className="glass rounded-2xl p-6 border border-card-border hover:border-purple-800/50 transition-all">
              <div className="flex flex-col lg:flex-row justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="px-3 py-1 bg-yellow-500/20 text-yellow-400 border border-yellow-500/30 rounded-lg text-sm font-medium">
                      Pending Delivery
                    </span>
                    <span className="text-sm text-gray-500">Item #{item.id.slice(-6)}</span>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xl font-bold text-purple-300">
                      {item.product?.title}
                    </p>
                    <p className="text-gray-300">
                      <span className="text-gray-500">Buyer:</span>{' '}
                      {item.order?.buyer?.firstName} {item.order?.buyer?.lastName} ({item.order?.buyer?.email})
                    </p>
                    {item.order?.buyerContactEmail && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Buyer Email:</span> {item.order.buyerContactEmail}
                      </p>
                    )}
                    {item.order?.buyerWhatsapp && (
                      <p className="text-gray-300">
                        <span className="text-gray-500">Buyer WhatsApp:</span> {item.order.buyerWhatsapp}
                      </p>
                    )}
                    <p className="text-gray-300">
                      <span className="text-gray-500">Quantity:</span> {item.quantity}
                    </p>
                    <p className="text-gray-300">
                      <span className="text-gray-500">Price:</span>{' '}
                      {convertPrice(Number(item.price))}
                    </p>
                    <p className="text-gray-500 text-sm">
                      Ordered: {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                  <button
                    onClick={() => openCancelModal(item.order)}
                    disabled={deliveringId === item.id || cancellingId === item.orderId}
                    className="w-full sm:w-auto px-4 py-3 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <XMarkIcon className="w-5 h-5" />
                    Cancel Order
                  </button>
                  <button
                    onClick={() => openDeliverModal(item)}
                    disabled={deliveringId === item.id || cancellingId === item.orderId}
                    className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-700 hover:from-green-700 hover:to-emerald-800 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    <TruckIcon className="w-5 h-5" />
                    Deliver Item
                  </button>

                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <TruckIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No pending manual orders</p>
        </div>
      )}

      {/* Delivery Content Modal */}
      {showDeliverModal && selectedItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-card-border max-w-lg w-full">
            <h3 className="text-xl font-bold mb-4">Deliver: {selectedItem.product?.title}</h3>
            <p className="text-sm text-gray-400 mb-2">Order #{selectedItem.orderId.slice(0, 8)}</p>
            <p className="text-gray-300 mb-4 text-sm">
              Enter the content you want to send to the buyer (e.g. download links, account credentials, codes).
            </p>
            <div className="mb-6">
              <textarea
                value={deliveryContent}
                onChange={(e) => setDeliveryContent(e.target.value)}
                placeholder="Enter delivery content here..."
                className="w-full h-48 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500 resize-none font-mono text-sm"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeliverModal(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={submitDelivery}
                disabled={!deliveryContent.trim() || deliveringId === selectedItem.id}
                className="px-6 py-2 bg-gradient-to-r from-purple-600 to-purple-800 hover:from-purple-700 hover:to-purple-900 rounded-lg font-medium disabled:opacity-50"
              >
                {deliveringId === selectedItem.id ? 'Sending...' : 'Send DeliveryContent'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Modal */}
      {showCancelModal && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass rounded-2xl p-6 border border-red-500/30 max-w-lg w-full">
            <h3 className="text-xl font-bold mb-4 text-red-400">Cancel Order #{selectedOrder.id.slice(0, 8)}</h3>
            <p className="text-gray-300 mb-4 text-sm">
              Are you sure you want to cancel this order? <br />
              The buyer will be <span className="text-white font-bold">refunded 100%</span> of their payment. This action cannot be undone.
            </p>
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2 text-gray-400">Reason for Cancellation</label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="e.g. Out of stock, pricing error..."
                className="w-full h-32 px-4 py-3 bg-white/5 border border-card-border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 text-white placeholder-gray-500 resize-none"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowCancelModal(false)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 border border-card-border rounded-lg"
              >
                Back
              </button>
              <button
                onClick={submitCancellation}
                disabled={!cancelReason.trim() || cancellingId === selectedOrder.id}
                className="px-6 py-2 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 rounded-lg font-medium disabled:opacity-50 flex items-center gap-2"
              >
                {cancellingId === selectedOrder.id ? (
                  <>Processing...</>
                ) : (
                  <>
                    <XMarkIcon className="w-5 h-5" />
                    Confirm Cancel & Refund
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
