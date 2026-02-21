const fs = require('fs');
const path = 'c:/project/mplace/frontend/app/seller/_tabs/ListingsTab.tsx';
let txt = fs.readFileSync(path, 'utf8');

txt = txt.replace(
    "DocumentDuplicateIcon , ClipboardDocumentListIcon, Squares2X2Icon, NoSymbolIcon } from '@heroicons/react/24/outline'",
    "DocumentDuplicateIcon , ClipboardDocumentListIcon, Squares2X2Icon, NoSymbolIcon, CurrencyDollarIcon, TruckIcon, Cog6ToothIcon } from '@heroicons/react/24/outline'"
);

const startIdx = txt.indexOf('{/* Create/Edit Form Modal */}');
const endIdx = txt.indexOf('{/* Enhanced Key Upload Modal */}');

if (startIdx === -1 || endIdx === -1) {
    console.log('Could not find boundaries');
    process.exit(1);
}

const replacement = `{/* Create/Edit Form Modal */}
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
                  <div className="flex items-center gap-3 border-b border-white/10 pb-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                      <CurrencyDollarIcon className="w-5 h-5 text-emerald-400" />
                    </div>
                    <h4 className="text-base font-semibold text-white tracking-wide">Pricing & Warranty</h4>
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

                    {formData.deliveryType === 'MANUAL' && (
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

                    <div className={\`group \${formData.deliveryType === 'MANUAL' ? 'md:col-span-2' : ''}\`}>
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
`;

txt = txt.slice(0, startIdx) + replacement + txt.slice(endIdx);
fs.writeFileSync(path, txt);
console.log('Patched modal successfully!');
