import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
    console.log('Cleaning up Fiuu from payment_gateway_configs...')

    try {
        const result = await prisma.paymentGatewayConfig.deleteMany({
            where: {
                gatewayName: 'fiuu'
            }
        })

        console.log(`Successfully deleted ${result.count} Fiuu records.`)
    } catch (error) {
        console.error('Error during cleanup:', error)
    } finally {
        await prisma.$disconnect()
    }
}

main()
