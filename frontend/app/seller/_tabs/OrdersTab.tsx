'use client'

import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { ShoppingBagIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCurrencyStore } from '@/src/store/currency'

export function OrdersTab() {
  const [orders, setOrders] = useState<any[]>([])
  const { convertPrice } = useCurrencyStore()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetchOrders(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchOrders = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/seller/orders', { signal })
      if (!signal?.aborted) {
        setOrders(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch orders:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Sales Orders</h2>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : orders.length > 0 ? (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex justify-between mb-4">
                <div>
                  <p className="font-semibold text-lg">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-sm text-gray-400">
                    Buyer: {order.buyer.firstName} {order.buyer.lastName}
                  </p>
                  {order.buyerContactEmail && (
                    <p className="text-sm text-gray-400">
                      Buyer Email: <span className="text-gray-200">{order.buyerContactEmail}</span>
                    </p>
                  )}
                  {order.buyerWhatsapp && (
                    <p className="text-sm text-gray-400">
                      Buyer WhatsApp: <span className="text-gray-200">{order.buyerWhatsapp}</span>
                    </p>
                  )}
                  <p className="text-sm text-gray-400">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-green-400">
                    {convertPrice(Number(order.sellerAmount))}
                  </p>
                  <p className="text-sm text-gray-400 capitalize">{order.status}</p>
                </div>
              </div>
              <div className="space-y-2">
                {order.items.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-sm p-2 glass rounded-lg">
                    <span>{item.product.title} x {item.quantity}</span>
                    <span className="font-semibold">{convertPrice(Number(item.price))}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <ShoppingBagIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No orders yet</p>
        </div>
      )}
    </div>
  )
}
