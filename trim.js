const fs = require('fs')

const file = fs.readFileSync('c:/project/mplace/frontend/app/seller/page.tsx', 'utf-8')
const lines = file.split('\n')
const trimmedLines = lines.slice(0, 277)

const importsStr = `
import { DashboardTab } from './_tabs/DashboardTab'
import { ListingsTab } from './_tabs/ListingsTab'
import { OrdersTab } from './_tabs/OrdersTab'
import { ManualOrdersTab } from './_tabs/ManualOrdersTab'
import { DisputesTab } from './_tabs/DisputesTab'
import { WithdrawalsTab } from './_tabs/WithdrawalsTab'
import { SettingsTab } from './_tabs/SettingsTab'
import { SellerStatCard } from './_components/SellerStatCard'
`

trimmedLines.splice(41, 0, importsStr.trim())

fs.writeFileSync('c:/project/mplace/frontend/app/seller/page.tsx', trimmedLines.join('\n'))
