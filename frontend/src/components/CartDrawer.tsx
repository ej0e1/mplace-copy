'use client'

import { Fragment, useEffect, useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  XMarkIcon,
  ShoppingCartIcon,
  TrashIcon,
  MinusIcon,
  PlusIcon,
} from '@heroicons/react/24/outline'
import { useCartStore } from '@/src/store/cart'
import { useCartDrawer } from '@/src/store/cartDrawer'
import { useCurrencyStore } from '@/src/store/currency'
import { useAuthStore } from '@/src/store/auth'

export default function CartDrawer() {
  const router = useRouter()
  const [mounted, setMounted] = useState(false)
  const { isOpen, closeDrawer } = useCartDrawer()
  const { items, removeItem, updateQuantity, getItemCount } = useCartStore()
  const { convertPrice } = useCurrencyStore()
  const { user } = useAuthStore()

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleEscKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      closeDrawer()
    }
  }, [closeDrawer])

  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleEscKey)
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.removeEventListener('keydown', handleEscKey)
      document.body.style.overflow = 'unset'
    }
  }, [isOpen, handleEscKey])

  const handleCheckout = () => {
    closeDrawer()
    router.push('/cart')
  }

  const itemCount = getItemCount()

  /* total replaced */
  const total = items.reduce((sum, item) => {
    return sum + (Number(item.product?.price || 0) * item.quantity)
  }, 0)

  if (!mounted) {
    return null
  }

  return (
    <Fragment>
      {/* Overlay */}
      <div
        className={`fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] transition-opacity duration-300 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        onClick={closeDrawer}
      />

      {/* Drawer Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full sm:w-[400px] bg-[#0d1117] border-l border-card-border z-[101] transform transition-transform duration-300 ease-out flex flex-col ${isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-card-border">
          <h2 className="text-xl font-bold text-white">Your Cart</h2>
          <button
            onClick={closeDrawer}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            aria-label="Close cart"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-400">
              <ShoppingCartIcon className="w-16 h-16 mb-4 opacity-50" />
              <p className="text-lg">Your cart is empty</p>
              <button
                onClick={closeDrawer}
                className="mt-4 text-accent-cyan hover:underline"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={`${item.productId}-${item.variantId || 'base'}`}
                className="flex gap-4 p-4 bg-white/5 rounded-xl border border-card-border"
              >
                {/* Product Image */}
                <div className="w-16 h-16 bg-white rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {item.product?.imageUrl ? (
                    <img
                      src={item.product.imageUrl}
                      alt={item.product?.title || 'Product'}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ShoppingCartIcon className="w-8 h-8 text-gray-400" />
                  )}
                </div>

                {/* Product Info */}
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-white text-sm line-clamp-2 mb-1">
                    {item.product?.title || 'Unknown Product'}
                  </h3>
                  {item.product?.variantName && (
                    <p className="text-xs text-gray-400 mb-1">Variant: {item.product.variantName}</p>
                  )}
                  <p className="text-accent-cyan font-semibold">
                    {convertPrice(Number(item.product?.price || 0))}
                    <span className="text-gray-500 text-xs ml-1">/each</span>
                  </p>
                </div>

                {/* Quantity & Remove */}
                <div className="flex flex-col items-end justify-between">
                  <button
                    onClick={() => removeItem(item.productId, item.variantId)}
                    className="p-1 text-gray-400 hover:text-red-400 transition-colors"
                    aria-label="Remove item"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                  <div className="flex items-center gap-2 bg-white/5 rounded-lg border border-card-border">
                    <button
                      onClick={() => updateQuantity(item.productId, item.quantity - 1, item.variantId)}
                      className="p-1.5 text-gray-400 hover:text-white transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <MinusIcon className="w-3 h-3" />
                    </button>
                    <span className="text-white text-sm min-w-[24px] text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() =>
                        updateQuantity(
                          item.productId,
                          Math.min(item.quantity + 1, item.product?.stock || 999),
                          item.variantId
                        )
                      }
                      className="p-1.5 text-gray-400 hover:text-white transition-colors"
                      aria-label="Increase quantity"
                    >
                      <PlusIcon className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="p-4 border-t border-card-border space-y-4 bg-[#0d1117]">
            <div className="flex items-center justify-between">
              <span className="text-gray-400">Subtotal</span>
              <span className="text-white font-medium">
                {convertPrice(total)}
              </span>
            </div>
            <div className="flex items-center justify-between text-lg font-bold">
              <span className="text-white">Total</span>
              <span className="text-accent-cyan">
                {convertPrice(total)}
              </span>
            </div>
            <button
              onClick={handleCheckout}
              className="w-full py-3 bg-accent-cyan hover:bg-accent-cyan/90 text-black font-semibold rounded-lg transition-all flex items-center justify-center gap-2"
            >
              <ShoppingCartIcon className="w-5 h-5" />
              Proceed to checkout
            </button>
            <p className="text-center text-xs text-gray-500">
              Secure payment processing
            </p>
          </div>
        )}
      </div>
    </Fragment>
  )
}
