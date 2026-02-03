# Marketplace - Complete Setup Guide

A full-stack digital marketplace application with buyer/seller functionality, wallet system, Stripe payments, and admin panel.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation](#installation)
3. [Environment Setup](#environment-setup)
4. [Database Setup](#database-setup)
5. [Seeding Data](#seeding-data)
6. [Running the Application](#running-the-application)
7. [Stripe Webhook Setup](#stripe-webhook-setup)
8. [Features Overview](#features-overview)
9. [Database Schema](#database-schema)
10. [Security Implementation](#security-implementation)
11. [Production Deployment](#production-deployment)
12. [Troubleshooting](#troubleshooting)

---

## Prerequisites

- **Node.js 18+**
- **MySQL 8+**
- **Stripe account** (for payments) - https://dashboard.stripe.com

---

## Installation

### Option 1: Install All Dependencies (Recommended)

From the root directory:
```bash
npm run install:all
```

This will install dependencies for both backend and frontend.

### Option 2: Install Separately

**Backend:**
```bash
cd backend
npm install
```

**Frontend:**
```bash
cd frontend
npm install
```

---

## Environment Setup

### Backend Environment

Create `backend/.env` file:

```bash
cd backend
# Create the file (use your preferred editor)
nano .env
```

Copy this template and fill in your values:

```env
# Database Connection
# Format: mysql://username:password@host:port/database_name
DATABASE_URL="mysql://marketplace_user:your_password@localhost:3306/marketplace"

# JWT Authentication (use a long random string, minimum 32 characters)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production-min-32-chars
JWT_EXPIRES_IN=7d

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

**To generate a secure JWT_SECRET:**
```bash
openssl rand -base64 32
```

### Frontend Environment

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
```

### Environment Variables Reference

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | MySQL connection string | `mysql://user:pass@localhost:3306/marketplace` |
| `JWT_SECRET` | Secret key for JWT tokens (min 32 chars) | Random string |
| `JWT_EXPIRES_IN` | Token expiration time | `7d` |
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Environment mode | `development` or `production` |
| `STRIPE_SECRET_KEY` | Stripe secret key | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook secret | `whsec_...` |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key | `pk_test_...` |
| `PLATFORM_FEE` | Platform fee percentage | `5` |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:3000` |

**Important Notes:**
- Never commit `.env` files to git (they're in .gitignore)
- No spaces around the `=` sign
- Keep quotes around values with special characters
- Restart servers after changing environment variables

---

## Database Setup

### Step 1: Create MySQL User and Database

1. **Login to MySQL as root:**
```bash
mysql -u root -p
```

2. **Create database:**
```sql
CREATE DATABASE marketplace;
```

3. **Create user and grant permissions:**
```sql
-- Create user (replace 'your_password' with a strong password)
CREATE USER 'marketplace_user'@'localhost' IDENTIFIED BY 'your_password';

-- Grant all privileges on the marketplace database
GRANT ALL PRIVILEGES ON marketplace.* TO 'marketplace_user'@'localhost';

-- Grant additional privileges needed for Prisma migrations
GRANT CREATE, DROP, ALTER, INDEX, REFERENCES, CREATE TEMPORARY TABLES, LOCK TABLES
ON *.* TO 'marketplace_user'@'localhost';

-- Apply changes
FLUSH PRIVILEGES;

-- Exit MySQL
EXIT;
```

**Alternative: Use root user (not recommended for production):**
```env
DATABASE_URL="mysql://root:your_root_password@localhost:3306/marketplace"
```

### Step 2: Update Environment Variables

Update `backend/.env` with your MySQL credentials:
```env
DATABASE_URL="mysql://marketplace_user:your_password@localhost:3306/marketplace"
```

### Step 3: Initialize Prisma and Run Migrations

```bash
cd backend
npx prisma migrate dev
npx prisma generate
```

This will:
- Create all database tables
- Add user ban fields (`is_banned`, `ban_reason`)
- Set up all relationships and constraints

**Note:** If you're updating an existing database, run `npx prisma migrate dev` to apply any pending migrations.

---

## Seeding Data

### Step 1: Seed Categories

Seed the default product categories:
```bash
cd backend
npm run seed:categories
```

This creates the following categories for sellers to use:
- Google
- Instagram
- Reddit
- YouTube
- Other

### Step 2: Create Initial Platform Config

**Option A: Via SQL**
```sql
INSERT INTO platform_config (id, platform_fee, referral_bonus, updated_at) 
VALUES ('1', 5.00, 5.00, NOW());
```

**Option B:** Skip this step and create it through the admin panel after the app is running.

### Step 3: Create Admin User

1. **Register a user account** through the registration page (`/register`)

2. **Make the user an admin** via MySQL:
```sql
-- Connect to MySQL
mysql -u marketplace_user -p marketplace

-- Update user to admin (replace with your email)
UPDATE users SET is_admin = true WHERE email = 'your-email@example.com';

-- Verify the update
SELECT email, is_admin FROM users WHERE email = 'your-email@example.com';

-- Exit MySQL
EXIT;
```

3. **Log in** with that account at `/login`

4. **Access admin panel** at `/admin` or click "Admin Panel" in the navigation

**Note:** Admin accounts cannot be banned or edited by other admins for security.

---

## Running the Application

### Development Mode

**Option 1: Run both together (from root):**
```bash
npm run dev
```

**Option 2: Run separately:**

Terminal 1 - Backend:
```bash
cd backend
npm run dev
```

Terminal 2 - Frontend:
```bash
cd frontend
npm run dev
```

### Access Points

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:5000 |
| Admin Panel | http://localhost:3000/admin |

---

## Stripe Webhook Setup

For local development, you need to forward Stripe webhooks to your local server.

1. **Install Stripe CLI:** https://stripe.com/docs/stripe-cli

2. **Login to Stripe:**
```bash
stripe login
```

3. **Forward webhooks to local server:**
```bash
stripe listen --forward-to localhost:5000/api/stripe/webhook
```

4. **Copy the webhook secret** (starts with `whsec_`) and add it to `backend/.env`:
```env
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
```

5. **Restart the backend server** to apply the new webhook secret.

---

## Features Overview

### Buyer Dashboard
- Account balance (from wallet)
- Total purchases (count of completed orders)
- Total spent (sum of order totals)
- Monthly spending (current month orders)
- Recent activity (last 10 orders)

### Buyer Tabs
| Tab | Description |
|-----|-------------|
| Dashboard | Metrics and quick actions |
| My Library | Purchased products from orders |
| Withdrawals | Request withdrawals from wallet |
| Referrals | Referral code, stats, and earnings |
| Disputes | Open and manage disputes |
| Settings | Update profile and password |

### Marketplace Features
- Browse products by category
- Search products
- Sort by popularity/price
- Add to cart
- Checkout with wallet or Stripe

### Seller Dashboard
- Total revenue
- Money on hold
- Active listings
- Total sales
- Available balance

### Seller Features
- Create/edit/delete products
- View sales orders
- Manage disputes
- Request withdrawals

### Admin Panel
| Section | Capabilities |
|---------|--------------|
| User Management | Ban/unban users with reason, edit email/password, promote to seller/admin |
| Categories | Create, edit, delete product categories |
| Orders | View all orders across the platform |
| Transactions | View all wallet transactions |
| Disputes | Resolve order disputes |
| Config | Configure platform fee and referral bonus percentages |

---

## Database Schema

All tables use proper foreign keys, indexes, and transactions for financial operations:

| Table | Description |
|-------|-------------|
| `users` | Single user model with `is_seller`, `is_admin`, `is_banned`, `ban_reason` fields |
| `wallets` | User wallet balances |
| `categories` | Product categories |
| `products` | Seller products |
| `orders` | Purchase orders |
| `order_items` | Order line items |
| `transactions` | Wallet transactions |
| `withdrawals` | Withdrawal requests |
| `payouts` | Seller payouts |
| `disputes` | Order disputes |
| `platform_config` | Platform settings |

---

## Security Implementation

### Backend Security

#### 1. Security Headers (Helmet.js)
- X-Frame-Options: DENY (prevents clickjacking)
- X-Content-Type-Options: nosniff (prevents MIME sniffing)
- X-XSS-Protection: 1; mode=block
- Strict-Transport-Security (HSTS) for HTTPS
- Content Security Policy (CSP) configured for Stripe integration
- Referrer-Policy: strict-origin-when-cross-origin

#### 2. Rate Limiting
| Endpoint Type | Limit |
|---------------|-------|
| Authentication | 5 requests per 15 minutes |
| General API | 100 requests per 15 minutes |
| Admin actions | 10 requests per hour |

#### 3. Input Validation & Sanitization
- All user inputs validated using `express-validator`
- Input sanitization removes XSS vectors (script tags, javascript: URLs, event handlers)
- String length limits on all inputs
- Type validation, UUID validation, email validation, currency code validation

#### 4. Password Security
- Minimum 8 characters
- Must contain uppercase, lowercase, and number
- Passwords hashed with bcrypt (10 rounds)
- Password never returned in API responses

#### 5. Authentication & Authorization
- JWT tokens with expiration (7 days default)
- Token stored in Authorization header
- Role-based access control (User, Seller, Admin)
- Banned users cannot login
- Protected routes with middleware (`requireAdmin`, `requireSeller`)

#### 6. SQL Injection Prevention
- Prisma ORM uses parameterized queries
- Raw SQL queries use Prisma's parameterized `$queryRaw`

#### 7. Request Size Limits
| Type | Limit |
|------|-------|
| JSON body | 10MB |
| URL-encoded body | 10MB |
| Stripe webhook | 1MB |

#### 8. Error Handling
- Generic error messages in production (no stack traces)
- Detailed errors only in development
- No sensitive information in error responses

#### 9. CORS Configuration
- Restricted to frontend URL only
- Credentials allowed for authenticated requests

### Frontend Security

- JWT tokens stored in localStorage
- Automatic token removal on 401 errors
- React automatically escapes content (XSS prevention)
- Client-side validation for all forms

### Payment Security
- Stripe handles all payment processing
- Webhook signature verification
- No credit card data stored locally
- Secure payment flow with Stripe Checkout

### Digital Key Delivery
- Atomic key assignment prevents duplicates
- Row-level locking for concurrency safety
- Keys only assigned after successful payment
- Stock automatically synced with available keys

### Security Checklist
- [x] Security headers (Helmet)
- [x] Rate limiting
- [x] Input validation & sanitization
- [x] Password hashing (bcrypt)
- [x] JWT authentication
- [x] SQL injection prevention (Prisma)
- [x] XSS prevention
- [x] CORS configuration
- [x] Error handling
- [x] Request size limits
- [x] Admin route protection
- [x] Password strength requirements
- [x] Environment variable security
- [x] Payment security (Stripe)
- [x] Atomic operations for critical data

### Known Limitations
1. **JWT Storage**: Tokens stored in localStorage (consider httpOnly cookies for production)
2. **Rate Limiting**: In-memory rate limiting (consider Redis for distributed systems)
3. **CSP**: Some 'unsafe-inline' and 'unsafe-eval' required for Stripe

---

## Production Deployment

### Pre-Deployment Checklist

1. **Set environment to production:**
```env
NODE_ENV=production
```

2. **Use strong secrets:**
   - Generate a new `JWT_SECRET` (minimum 32 characters)
   - Use production Stripe keys (not test keys)

3. **Configure production database:**
   - Use SSL connections
   - Set up connection pooling
   - Regular backups

4. **Update URLs:**
```env
FRONTEND_URL=https://yourdomain.com
```

5. **Set up Stripe webhooks in Stripe Dashboard:**
   - Go to https://dashboard.stripe.com/webhooks
   - Add endpoint: `https://yourdomain.com/api/stripe/webhook`
   - Select events to listen for

### Build Commands

**Frontend:**
```bash
cd frontend
npm run build
```

**Backend:**
```bash
cd backend
npm run build
```

### Database Migration (Production)

```bash
cd backend
npx prisma migrate deploy
```

### Production Recommendations

1. **HTTPS**: Required for Stripe and security
2. **Secret Management**: Use AWS Secrets Manager, HashiCorp Vault, etc.
3. **Database**: SSL connections, connection pooling
4. **Monitoring**: Implement logging (Sentry, Datadog, etc.)
5. **Backup**: Regular automated database backups
6. **Updates**: Keep all dependencies updated
7. **Security Audits**: Regular penetration testing
8. **Rate Limiting**: Consider Redis for distributed rate limiting
9. **Session Management**: Consider httpOnly cookies instead of localStorage
10. **CSP**: Tighten Content Security Policy if possible

---

## Troubleshooting

### Common Issues

**Database Connection Error:**
```
Error: Can't reach database server
```
- Check MySQL is running
- Verify DATABASE_URL credentials
- Ensure database exists

**Prisma Migration Issues:**
```bash
# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# Generate client
npx prisma generate
```

**JWT Errors:**
- Ensure JWT_SECRET is set
- Check token hasn't expired
- Verify token format in Authorization header

**Stripe Webhook Issues:**
- Ensure webhook secret is correct
- Check Stripe CLI is running for local development
- Verify endpoint URL is correct

**CORS Errors:**
- Check FRONTEND_URL matches your frontend origin
- Ensure credentials are included in requests

### Useful Commands

```bash
# View database in browser
cd backend && npx prisma studio

# Check Prisma schema
cd backend && npx prisma validate

# View pending migrations
cd backend && npx prisma migrate status

# Regenerate Prisma client
cd backend && npx prisma generate
```

---

## Quick Start Summary

```bash
# 1. Install dependencies
npm run install:all

# 2. Set up environment files
# Create backend/.env and frontend/.env.local (see Environment Setup section)

# 3. Set up database
mysql -u root -p
# CREATE DATABASE marketplace;
# CREATE USER 'marketplace_user'@'localhost' IDENTIFIED BY 'your_password';
# GRANT ALL PRIVILEGES ON marketplace.* TO 'marketplace_user'@'localhost';
# FLUSH PRIVILEGES;

# 4. Run migrations
cd backend
npx prisma migrate dev
npx prisma generate

# 5. Seed categories
npm run seed:categories

# 6. Start application
cd ..
npm run dev

# 7. Create admin user
# - Register at http://localhost:3000/register
# - Run SQL: UPDATE users SET is_admin = true WHERE email = 'your@email.com';
# - Access admin panel at http://localhost:3000/admin
```

---

## Support

If you discover a security vulnerability, please report it responsibly. Do not create public issues for security vulnerabilities.

For general questions, refer to the codebase documentation and inline comments.
