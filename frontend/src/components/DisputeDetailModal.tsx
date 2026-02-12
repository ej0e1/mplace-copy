import { useState, useEffect, useRef } from 'react'
import { XMarkIcon, PaperAirplaneIcon, UserIcon, ShieldCheckIcon, BuildingStorefrontIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useAuthStore } from '@/src/store/auth'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'

interface DisputeDetailModalProps {
    disputeId: string
    onClose: () => void
}

export default function DisputeDetailModal({ disputeId, onClose }: DisputeDetailModalProps) {
    const { user } = useAuthStore()
    const snackbar = useSnackbar()
    const { confirmAction } = useConfirm()
    const [dispute, setDispute] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [newMessage, setNewMessage] = useState('')
    const [sending, setSending] = useState(false)
    const [escalating, setEscalating] = useState(false)
    const [sellerResolving, setSellerResolving] = useState(false)
    const [confirming, setConfirming] = useState(false)
    const [closing, setClosing] = useState(false)

    // Admin Resolution State
    const [resolutionText, setResolutionText] = useState('')
    const [resolutionAction, setResolutionAction] = useState<'refund' | 'reject' | 'close' | null>(null)
    const [resolving, setResolving] = useState(false)

    const messagesEndRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        fetchDispute()
    }, [disputeId])

    useEffect(() => {
        scrollToBottom()
    }, [dispute?.messages])

    const fetchDispute = async () => {
        try {
            const res = await api.get(`/disputes/${disputeId}`)
            setDispute(res.data)
        } catch (error) {
            console.error('Failed to fetch dispute:', error)
            snackbar.error('Failed to load dispute details')
        } finally {
            setLoading(false)
        }
    }

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }

    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newMessage.trim()) return

        setSending(true)
        try {
            await api.post(`/disputes/${disputeId}/message`, {
                content: newMessage
            })
            setNewMessage('')
            fetchDispute()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to send message')
        } finally {
            setSending(false)
        }
    }

    const handleResolve = async () => {
        if (!resolutionAction || !resolutionText.trim()) return

        const result = await confirmAction({
            title: 'Confirm Resolution',
            description: `Are you sure you want to ${resolutionAction} this dispute? This action cannot be undone.`,
            confirmText: 'Confirm Decision',
            variant: resolutionAction === 'reject' ? 'danger' : 'success'
        })

        if (!result.confirmed) return

        setResolving(true)
        try {
            await api.post(`/disputes/${disputeId}/resolve`, {
                action: resolutionAction,
                resolution: resolutionText
            })
            snackbar.success('Dispute resolved successfully')
            fetchDispute()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to resolve dispute')
        } finally {
            setResolving(false)
        }
    }

    const handleEscalate = async () => {
        const result = await confirmAction({
            title: 'Escalate to Admin',
            description: 'Are you sure you want to escalate this dispute to admin? This action cannot be undone.',
            confirmText: 'Escalate',
            variant: 'warning'
        })

        if (!result.confirmed) return

        setEscalating(true)
        try {
            await api.post(`/disputes/${disputeId}/escalate`)
            snackbar.success('Dispute escalated to admin')
            fetchDispute()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to escalate dispute')
        } finally {
            setEscalating(false)
        }
    }

    const handleResolveBySeller = async () => {
        const result = await confirmAction({
            title: 'Resolve Dispute',
            description: 'Provide a resolution to close this dispute.',
            confirmText: 'Resolve',
            variant: 'success',
            requireInput: true,
            inputLabel: 'Resolution',
            inputPlaceholder: 'Describe the resolution...',
            inputType: 'textarea'
        })

        if (!result.confirmed || !result.inputValue) return

        setSellerResolving(true)
        try {
            await api.post(`/disputes/${disputeId}/resolve-by-seller`, {
                resolution: result.inputValue
            })
            snackbar.success('Dispute resolved')
            fetchDispute()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to resolve dispute')
        } finally {
            setSellerResolving(false)
        }
    }

    const handleConfirmResolved = async () => {
        const result = await confirmAction({
            title: 'Confirm Resolution',
            description: 'Confirm that this dispute has been resolved to your satisfaction.',
            confirmText: 'Confirm Resolved',
            variant: 'success'
        })

        if (!result.confirmed) return

        setConfirming(true)
        try {
            await api.post(`/disputes/${disputeId}/confirm-resolved`)
            snackbar.success('Dispute resolved')
            fetchDispute()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to confirm resolution')
        } finally {
            setConfirming(false)
        }
    }

    const handleCloseDispute = async () => {
        const result = await confirmAction({
            title: 'Close Dispute',
            description: 'Are you sure you want to close this dispute? This action cannot be undone.',
            confirmText: 'Close Dispute',
            variant: 'warning'
        })

        if (!result.confirmed) return

        setClosing(true)
        try {
            await api.post(`/disputes/${disputeId}/close-by-buyer`)
            snackbar.success('Dispute closed')
            onClose()
        } catch (error: any) {
            snackbar.error(error.response?.data?.error || 'Failed to close dispute')
        } finally {
            setClosing(false)
        }
    }

    if (loading) {
        return (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-2 sm:p-4">
                <div className="animate-pulse text-white">Loading...</div>
            </div>
        )
    }

    if (!dispute) return null

    const isResolved = ['resolved_by_seller', 'resolved_by_admin', 'resolved', 'closed'].includes(dispute.status)
    const canReply = ['open', 'seller_responded'].includes(dispute.status)
    const canEscalate = dispute.buyerId === user?.id && ['open', 'seller_responded', 'awaiting_buyer_confirmation'].includes(dispute.status)
    const canSellerResolve = dispute.sellerId === user?.id && dispute.status === 'seller_responded'
    const canBuyerConfirm = dispute.buyerId === user?.id && dispute.status === 'awaiting_buyer_confirmation'
    const canBuyerClose = dispute.buyerId === user?.id && ['open', 'seller_responded', 'awaiting_buyer_confirmation'].includes(dispute.status)
    const isAwaitingBuyer = dispute.status === 'awaiting_buyer_confirmation'
    const showAdminControls = user?.isAdmin && dispute.status === 'escalated'

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-center justify-center p-2 sm:p-4">
            <div className="glass rounded-2xl w-full max-w-4xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col border border-card-border overflow-hidden">
                {/* Header */}
                <div className="p-3 sm:p-6 border-b border-card-border flex items-center justify-between bg-black/20 flex-shrink-0">
                    <div>
                        <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
                            Dispute #{dispute.id.slice(0, 8)}
                            <span className={`text-xs px-2 py-1 rounded-full border ${isResolved ? 'bg-green-500/20 text-green-400 border-green-500/30' :
                                'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
                                }`}>
                                {dispute.status.replace('_', ' ').toUpperCase()}
                            </span>
                        </h2>
                        <p className="text-xs sm:text-sm text-gray-400 mt-1">
                            Order #{dispute.orderId.slice(0, 8)} • {dispute.order.items[0]?.product.title}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
                        <XMarkIcon className="w-6 h-6" />
                    </button>
                </div>

                <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
                    {/* Info Sidebar */}
                    <div className="w-full sm:w-1/3 bg-black/20 border-r border-card-border p-3 sm:p-6 overflow-y-auto flex-shrink-0 sm:flex-shrink">
                        <div className="aspect-video rounded-lg bg-gray-800 mb-3 sm:mb-4 overflow-hidden">
                            {dispute.order.items[0]?.product.imageUrl ? (
                                <img src={dispute.order.items[0].product.imageUrl} alt="Product" className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-500">No Image</div>
                            )}
                        </div>

                        <div className="space-y-3 sm:space-y-4">
                            <div>
                                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Reason</h3>
                                <p className="text-sm bg-white/5 p-3 rounded-lg border border-card-border">
                                    {dispute.reason}
                                </p>
                            </div>

                            <div>
                                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Participants</h3>
                                <div className="flex items-center gap-2 mb-2">
                                    <UserIcon className="w-4 h-4 text-purple-400" />
                                    <span className="text-sm">Buyer: {dispute.buyer.firstName}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <BuildingStorefrontIcon className="w-4 h-4 text-cyan-400" />
                                    <span className="text-sm">Seller: {dispute.seller.firstName}</span>
                                </div>
                            </div>

                            {isResolved && (
                                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-3">
                                    <h3 className="text-xs font-semibold text-green-400 uppercase tracking-wider mb-1">Resolved</h3>
                                    <p className="text-sm text-green-300">{dispute.resolution}</p>
                                    <p className="text-xs text-green-500/50 mt-2">
                                        {new Date(dispute.resolvedAt).toLocaleString()}
                                    </p>
                                </div>
                            )}

                            {isAwaitingBuyer && (
                                <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                                    <p className="text-xs text-yellow-300">
                                        This dispute will be automatically resolved in 24 hours if no action is taken.
                                    </p>
                                </div>
                            )}

                            {(canEscalate || canSellerResolve || canBuyerConfirm || canBuyerClose) && (
                                <div className="mt-4 sm:mt-8 pt-4 sm:pt-6 border-t border-card-border">
                                    <h3 className="text-xs sm:text-sm font-bold text-white mb-2 sm:mb-3">Actions</h3>
                                    <div className="space-y-2 sm:space-y-3">
                                        {canEscalate && (
                                            <button
                                                type="button"
                                                onClick={handleEscalate}
                                                disabled={escalating}
                                                className="w-full py-2 text-sm sm:text-base bg-white text-black font-bold rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                {escalating ? 'Escalating...' : 'Escalate to Admin'}
                                            </button>
                                        )}
                                        {canBuyerConfirm && (
                                            <button
                                                type="button"
                                                onClick={handleConfirmResolved}
                                                disabled={confirming}
                                                className="w-full py-2 text-sm sm:text-base bg-white text-black font-bold rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                {confirming ? 'Confirming...' : 'Confirm Resolved'}
                                            </button>
                                        )}
                                        {canBuyerClose && (
                                            <button
                                                type="button"
                                                onClick={handleCloseDispute}
                                                disabled={closing}
                                                className="w-full py-2 text-sm sm:text-base bg-gray-600 text-white font-bold rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                {closing ? 'Closing...' : 'Close Dispute'}
                                            </button>
                                        )}
                                        {canSellerResolve && (
                                            <button
                                                type="button"
                                                onClick={handleResolveBySeller}
                                                disabled={sellerResolving}
                                                className="w-full py-2 text-sm sm:text-base bg-white text-black font-bold rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                            >
                                                {sellerResolving ? 'Resolving...' : 'Resolve Dispute'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}

                            {dispute.sellerId === user?.id && isAwaitingBuyer && (
                                <div className="mt-6 text-xs text-gray-400">
                                    Waiting for buyer confirmation
                                </div>
                            )}

                            {/* Admin Controls */}
                            {showAdminControls && (
                                <div className="mt-4 sm:mt-8 pt-4 sm:pt-6 border-t border-card-border">
                                    <h3 className="text-xs sm:text-sm font-bold text-white mb-2 sm:mb-3">Admin Actions</h3>
                                    <div className="space-y-2 sm:space-y-3">
                                        <textarea
                                            value={resolutionText}
                                            onChange={(e) => setResolutionText(e.target.value)}
                                            placeholder="Resolution details / decision..."
                                            className="w-full bg-black/20 border border-gray-700 rounded-lg p-2 text-xs sm:text-sm focus:border-purple-500 outline-none resize-none h-20 sm:h-24"
                                        />
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setResolutionAction('refund')}
                                                className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${resolutionAction === 'refund' ? 'bg-green-600 border-green-500 text-white' : 'bg-green-500/10 border-green-500/30 text-green-400 hover:bg-green-500/20'}`}
                                            >
                                                Refund Buyer
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setResolutionAction('reject')}
                                                className={`px-3 py-2 rounded text-xs font-medium border transition-colors ${resolutionAction === 'reject' ? 'bg-red-600 border-red-500 text-white' : 'bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20'}`}
                                            >
                                                Reject Dispute
                                            </button>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleResolve()}
                                            disabled={!resolutionAction || !resolutionText.trim() || resolving}
                                            className="w-full py-2 text-sm sm:text-base bg-white text-black font-bold rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            {resolving ? 'Processing...' : 'Confirm Decision'}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Chat Area */}
                    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-6 space-y-3 sm:space-y-4">
                            {dispute.messages.map((msg: any) => {
                                const isMe = msg.user.id === user?.id
                                const isAdminMsg = msg.user.isAdmin

                                return (
                                    <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] sm:max-w-[70%] rounded-2xl p-3 sm:p-4 ${isMe ? 'bg-purple-600 text-white rounded-br-none' :
                                            isAdminMsg ? 'bg-red-900/40 border border-red-500/30 text-red-100 rounded-bl-none' :
                                                'bg-white/10 text-gray-200 rounded-bl-none'
                                            }`}>
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`text-xs font-bold ${isMe ? 'text-purple-200' :
                                                    isAdminMsg ? 'text-red-400' :
                                                        'text-gray-400'
                                                    }`}>
                                                    {isAdminMsg ? 'Administrator' :
                                                        msg.user.isSeller ? 'Seller' :
                                                            msg.user.firstName}
                                                </span>
                                                <span className="text-[10px] opacity-50">
                                                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            </div>
                                            <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                                        </div>
                                    </div>
                                )
                            })}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* Message Input */}
                        {canReply && (
                            <div className="p-2 sm:p-4 bg-black/20 border-t border-card-border flex-shrink-0">
                                <form
                                    onSubmit={handleSendMessage}
                                    className="flex gap-2"
                                >
                                    <input
                                        type="text"
                                        value={newMessage}
                                        onChange={(e) => setNewMessage(e.target.value)}
                                        placeholder="Type your message..."
                                        className="flex-1 bg-white/5 border border-card-border rounded-lg px-3 sm:px-4 py-2 sm:py-3 text-sm sm:text-base focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder-gray-500"
                                        disabled={sending}
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newMessage.trim() || sending}
                                        className="px-3 sm:px-4 py-2 bg-gradient-to-r from-purple-600 to-purple-800 rounded-lg text-white hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center min-w-[44px] sm:min-w-[50px]"
                                    >
                                        {sending ? (
                                            <div className="animate-spin rounded-full h-4 w-4 sm:h-5 sm:w-5 border-b-2 border-white"></div>
                                        ) : (
                                            <PaperAirplaneIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                                        )}
                                    </button>
                                </form>
                            </div>
                        )}
                    </div>
                </div>
            </div>

        </div>
    )
}
