import crypto from 'crypto'

const ALGORITHM = 'aes-256-cbc'
const IV_LENGTH = 16

function getKey(): Buffer {
    const key = process.env.GATEWAY_ENCRYPTION_KEY
    if (!key) {
        // Fallback key for development only — in production, GATEWAY_ENCRYPTION_KEY must be set
        console.warn('WARNING: GATEWAY_ENCRYPTION_KEY not set. Using fallback key. Set this in production!')
        return crypto.scryptSync('default-dev-key-do-not-use-in-prod', 'salt', 32)
    }
    // Accept hex-encoded 32-byte key or derive from passphrase
    if (key.length === 64 && /^[0-9a-fA-F]+$/.test(key)) {
        return Buffer.from(key, 'hex')
    }
    return crypto.scryptSync(key, 'salt', 32)
}

export function encrypt(plaintext: string): string {
    const key = getKey()
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv)
    let encrypted = cipher.update(plaintext, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    return iv.toString('hex') + ':' + encrypted
}

export function decrypt(ciphertext: string): string {
    const key = getKey()
    const [ivHex, encryptedHex] = ciphertext.split(':')
    if (!ivHex || !encryptedHex) {
        throw new Error('Invalid ciphertext format')
    }
    const iv = Buffer.from(ivHex, 'hex')
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv)
    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
}

export function maskSecret(value: string): string {
    if (!value || value.length <= 4) return '****'
    return '****' + value.slice(-4)
}
