'use client'

import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { InformationCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCurrencyStore } from '@/src/store/currency'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'

export function DisputesTab() {
  const [disputes, setDisputes] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedDisputeId, setSelectedDisputeId] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetchDisputes(controller.signal)
    return () => controller.abort()
  }, [])

  const fetchDisputes = async (signal?: AbortSignal) => {
    try {
      const res = await api.get('/disputes?view=seller', { signal })
      if (!signal?.aborted) {
        setDisputes(res.data)
      }
    } catch (error) {
      if (!axios.isCancel(error)) {
        console.error('Failed to fetch disputes:', error)
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false)
      }
    }
  }


  return (
    <div className="animate-slide-up">
      <h2 className="text-3xl font-bold mb-6">Disputes</h2>
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 glass rounded-2xl border border-card-border"></div>
          ))}
        </div>
      ) : disputes.length > 0 ? (
        <div className="space-y-4">
          {disputes.map((dispute) => (
            <div key={dispute.id} className="glass rounded-2xl p-6 border border-card-border">
              <div className="flex justify-between mb-4">
                <p className="font-semibold text-lg">Order #{dispute.orderId.slice(0, 8)}</p>
                <span className={`px-4 py-2 rounded-lg text-sm font-medium ${dispute.status === 'resolved' ? 'bg-green-500/20 text-green-400 border border-green-500/30' :
                  dispute.status === 'open' ? 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30' :
                    'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                  }`}>
                  {dispute.status}
                </span>
              </div>
              <p className="text-gray-300 mb-2">{dispute.reason}</p>
              {dispute.resolution && (
                <div className="mt-4 p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg">
                  <p className="text-sm text-purple-300">
                    <strong>Resolution:</strong> {dispute.resolution}
                  </p>
                </div>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setSelectedDisputeId(dispute.id)}
                  className="px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
                >
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-12 glass rounded-2xl border border-card-border">
          <InformationCircleIcon className="w-16 h-16 mx-auto mb-4 text-gray-600" />
          <p className="text-gray-400">No disputes</p>
        </div>
      )}
      {selectedDisputeId && (
        <DisputeDetailModal
          disputeId={selectedDisputeId}
          onClose={() => setSelectedDisputeId(null)}
        />
      )}
    </div>
  )
}
