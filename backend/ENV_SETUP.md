# Environment Variables Setup

## Step 1: Create .env file

In the `backend/` directory, create a file named `.env` (not `.env.example`):

```bash
cd backend
nano .env
# or use your preferred editor
```

## Step 2: Copy this template and fill in your values

```env
# Database Connection
# Format: mysql://username:password@host:port/database_name
DATABASE_URL="mysql://marketplace_user:your_password@localhost:3306/marketplace"

# JWT Authentication (use a long random string)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-min-32-chars
JWT_EXPIRES_IN=7d

# Encryption Key (used for payment gateway credentials)
GATEWAY_ENCRYPTION_KEY=your-random-32-char-encryption-key-here

# Server Configuration
PORT=5000
NODE_ENV=development

# Stripe Configuration (get from https://dashboard.stripe.com/apikeys)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key_here
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret_here
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key_here

# Platform Settings
PLATFORM_FEE=5

# Frontend URL (for CORS and redirects)
FRONTEND_URL=http://localhost:3000
```

## Step 3: Replace these values:

1. **DATABASE_URL**: Replace with your MySQL credentials
   - `marketplace_user` = the MySQL username you created
   - `your_password` = the MySQL password you set
   - `marketplace` = your database name

3. **GATEWAY_ENCRYPTION_KEY**: Generate a random string (at least 32 characters)
   ```bash
   # You can generate one with:
   openssl rand -base64 32
   ```

4. **Stripe Keys**: Get from your Stripe Dashboard
   - Go to https://dashboard.stripe.com/apikeys
   - Copy your test keys

## Example .env file:

```env
DATABASE_URL="mysql://marketplace_user:MySecurePass123@localhost:3306/marketplace"
JWT_SECRET=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5z6
JWT_EXPIRES_IN=7d
GATEWAY_ENCRYPTION_KEY=x1y2z3a4b5c6d7e8f9g0h1i2j3k4l5m6n7o8p9q0
PORT=5000
NODE_ENV=development
STRIPE_SECRET_KEY=sk_test_51AbCdEfGhIjKlMnOpQrStUvWxYz1234567890
STRIPE_WEBHOOK_SECRET=whsec_1234567890abcdefghijklmnopqrstuvwxyz
STRIPE_PUBLISHABLE_KEY=pk_test_51AbCdEfGhIjKlMnOpQrStUvWxYz1234567890
PLATFORM_FEE=5
FRONTEND_URL=http://localhost:3000
```

## Important Notes:

- The `.env` file should be in the `backend/` directory
- Never commit `.env` to git (it's in .gitignore)
- Make sure there are no spaces around the `=` sign
- Keep quotes around values that contain special characters
- After creating/updating `.env`, restart your backend server
