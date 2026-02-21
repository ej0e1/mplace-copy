const fs = require('fs')

const file = fs.readFileSync('c:/project/mplace/frontend/app/seller/page.tsx', 'utf-8')
const lines = file.split('\n')

function extract(startObj, endObj, outputPath, imports) {
    let content = lines.slice(startObj - 1, endObj).join('\n')
    if (content.startsWith('function ')) {
        content = 'export ' + content
    } else if (content.startsWith('const ') || content.startsWith('let ')) {
        // just in case
    }

    const finalContent = `'use client'\n\n${imports.trim()}\n\n${content}\n`
    fs.writeFileSync(outputPath, finalContent)
}

// 1. ListingsTab
extract(430, 1348, 'c:/project/mplace/frontend/app/seller/_tabs/ListingsTab.tsx', `
import React, { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import { PlusIcon, PencilIcon, TrashIcon, XMarkIcon, CheckCircleIcon, InformationCircleIcon, BuildingStorefrontIcon, ArrowPathIcon, CloudArrowUpIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'
import { useAuthStore } from '@/src/store/auth'
import { useCurrencyStore } from '@/src/store/currency'
import { useCategoryStore } from '@/src/store/category'
import { ManageKeysModal } from '../_components/ManageKeysModal'
`)

// 2. ManageKeysModal
extract(1350, 1684, 'c:/project/mplace/frontend/app/seller/_components/ManageKeysModal.tsx', `
import React, { useEffect, useState } from 'react'
import { XMarkIcon, TrashIcon, PencilIcon, CheckCircleIcon, DocumentDuplicateIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
`)

// 3. OrdersTab
extract(1686, 1774, 'c:/project/mplace/frontend/app/seller/_tabs/OrdersTab.tsx', `
import React, { useEffect, useState } from 'react'
import api from '@/src/lib/api'
import { useCurrencyStore } from '@/src/store/currency'
`)

// 4. ManualOrdersTab
extract(1776, 2041, 'c:/project/mplace/frontend/app/seller/_tabs/ManualOrdersTab.tsx', `
import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { TruckIcon, XMarkIcon, CheckCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useConfirm } from '@/src/hooks/useConfirm'
import { useCurrencyStore } from '@/src/store/currency'
`)

// 5. DisputesTab
extract(2043, 2127, 'c:/project/mplace/frontend/app/seller/_tabs/DisputesTab.tsx', `
import React, { useEffect, useState } from 'react'
import { InformationCircleIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useCurrencyStore } from '@/src/store/currency'
import DisputeDetailModal from '@/src/components/DisputeDetailModal'
`)

// 6. WithdrawalsTab
extract(2129, 2372, 'c:/project/mplace/frontend/app/seller/_tabs/WithdrawalsTab.tsx', `
import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { BanknotesIcon, ClockIcon, CheckCircleIcon, XMarkIcon } from '@heroicons/react/24/outline'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
import { useCurrencyStore } from '@/src/store/currency'
`)

// 7. SettingsTab
extract(2374, 2558, 'c:/project/mplace/frontend/app/seller/_tabs/SettingsTab.tsx', `
import React, { useEffect, useState } from 'react'
import axios from 'axios'
import api from '@/src/lib/api'
import { useSnackbar } from '@/src/components/Snackbar'
`)

console.log("Extraction complete!");
