
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  email: 'email',
  password: 'password',
  firstName: 'firstName',
  lastName: 'lastName',
  isSeller: 'isSeller',
  isAdmin: 'isAdmin',
  isBanned: 'isBanned',
  banReason: 'banReason',
  isReviewed: 'isReviewed',
  referralCode: 'referralCode',
  referredBy: 'referredBy',
  businessName: 'businessName',
  businessDescription: 'businessDescription',
  contactEmail: 'contactEmail',
  preferredCurrency: 'preferredCurrency',
  bankName: 'bankName',
  accountHolderName: 'accountHolderName',
  accountNumber: 'accountNumber',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  resetPasswordToken: 'resetPasswordToken',
  resetPasswordExpires: 'resetPasswordExpires',
  acceptedTermsVersion: 'acceptedTermsVersion',
  acceptedPrivacyVersion: 'acceptedPrivacyVersion',
  acceptedTermsAt: 'acceptedTermsAt',
  acceptedPrivacyAt: 'acceptedPrivacyAt',
  acceptedMarketingEmails: 'acceptedMarketingEmails'
};

exports.Prisma.CartScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CartItemScalarFieldEnum = {
  id: 'id',
  cartId: 'cartId',
  productId: 'productId',
  quantity: 'quantity',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WalletScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  balance: 'balance',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CategoryScalarFieldEnum = {
  id: 'id',
  name: 'name',
  slug: 'slug',
  description: 'description',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductScalarFieldEnum = {
  id: 'id',
  title: 'title',
  description: 'description',
  price: 'price',
  stock: 'stock',
  warrantyHours: 'warrantyHours',
  imageUrl: 'imageUrl',
  region: 'region',
  deliveryText: 'deliveryText',
  regionText: 'regionText',
  deliveryType: 'deliveryType',
  manualStock: 'manualStock',
  categoryId: 'categoryId',
  sellerId: 'sellerId',
  isActive: 'isActive',
  isDeleted: 'isDeleted',
  deletedAt: 'deletedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductKeyScalarFieldEnum = {
  id: 'id',
  productId: 'productId',
  keyValue: 'keyValue',
  status: 'status',
  soldAt: 'soldAt',
  orderItemId: 'orderItemId',
  createdAt: 'createdAt'
};

exports.Prisma.OrderScalarFieldEnum = {
  id: 'id',
  buyerId: 'buyerId',
  sellerId: 'sellerId',
  status: 'status',
  isViewedByAdmin: 'isViewedByAdmin',
  totalAmount: 'totalAmount',
  platformFee: 'platformFee',
  sellerAmount: 'sellerAmount',
  paymentMethod: 'paymentMethod',
  stripePaymentId: 'stripePaymentId',
  toyyibpayBillCode: 'toyyibpayBillCode',
  toyyibpayRefNo: 'toyyibpayRefNo',
  fiuuRefNo: 'fiuuRefNo',
  fiuuTransactionId: 'fiuuTransactionId',
  deliveredAt: 'deliveredAt',
  deliveryContent: 'deliveryContent',
  cancelReason: 'cancelReason',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.OrderItemScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  productId: 'productId',
  quantity: 'quantity',
  price: 'price',
  warrantyHours: 'warrantyHours',
  deliveryContent: 'deliveryContent',
  createdAt: 'createdAt'
};

exports.Prisma.TransactionScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  walletId: 'walletId',
  orderId: 'orderId',
  type: 'type',
  amount: 'amount',
  description: 'description',
  stripePaymentId: 'stripePaymentId',
  toyyibpayBillCode: 'toyyibpayBillCode',
  fiuuRefNo: 'fiuuRefNo',
  fiuuTransactionId: 'fiuuTransactionId',
  createdAt: 'createdAt'
};

exports.Prisma.PayoutScalarFieldEnum = {
  id: 'id',
  sellerId: 'sellerId',
  amount: 'amount',
  status: 'status',
  stripePayoutId: 'stripePayoutId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.WithdrawalScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  amount: 'amount',
  status: 'status',
  stripePayoutId: 'stripePayoutId',
  bankSnapshot: 'bankSnapshot',
  reason: 'reason',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DisputeScalarFieldEnum = {
  id: 'id',
  orderId: 'orderId',
  orderItemId: 'orderItemId',
  buyerId: 'buyerId',
  sellerId: 'sellerId',
  reason: 'reason',
  status: 'status',
  resolution: 'resolution',
  sellerResolvedAt: 'sellerResolvedAt',
  resolvedBy: 'resolvedBy',
  resolvedAt: 'resolvedAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DisputeMessageScalarFieldEnum = {
  id: 'id',
  disputeId: 'disputeId',
  userId: 'userId',
  content: 'content',
  isInternal: 'isInternal',
  createdAt: 'createdAt'
};

exports.Prisma.PlatformConfigScalarFieldEnum = {
  id: 'id',
  platformFee: 'platformFee',
  referralBonus: 'referralBonus',
  defaultCurrency: 'defaultCurrency',
  termsContent: 'termsContent',
  privacyContent: 'privacyContent',
  termsVersion: 'termsVersion',
  privacyVersion: 'privacyVersion',
  termsUpdatedAt: 'termsUpdatedAt',
  privacyUpdatedAt: 'privacyUpdatedAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SellerApplicationScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  status: 'status',
  businessName: 'businessName',
  businessDescription: 'businessDescription',
  reason: 'reason',
  submittedAt: 'submittedAt',
  reviewedAt: 'reviewedAt',
  reviewedBy: 'reviewedBy',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};
exports.DeliveryType = exports.$Enums.DeliveryType = {
  AUTO: 'AUTO',
  MANUAL: 'MANUAL'
};

exports.OrderStatus = exports.$Enums.OrderStatus = {
  pending: 'pending',
  processing: 'processing',
  pending_delivery: 'pending_delivery',
  completed: 'completed',
  cancelled: 'cancelled',
  refunded: 'refunded',
  cancelled_refunded: 'cancelled_refunded'
};

exports.TransactionType = exports.$Enums.TransactionType = {
  deposit: 'deposit',
  withdrawal: 'withdrawal',
  purchase: 'purchase',
  sale: 'sale',
  refund: 'refund',
  payout: 'payout',
  fee: 'fee',
  referral_bonus: 'referral_bonus'
};

exports.WithdrawalStatus = exports.$Enums.WithdrawalStatus = {
  pending: 'pending',
  processing: 'processing',
  completed: 'completed',
  rejected: 'rejected'
};

exports.DisputeStatus = exports.$Enums.DisputeStatus = {
  open: 'open',
  seller_responded: 'seller_responded',
  awaiting_buyer_confirmation: 'awaiting_buyer_confirmation',
  escalated: 'escalated',
  resolved_by_seller: 'resolved_by_seller',
  resolved_by_admin: 'resolved_by_admin'
};

exports.SellerApplicationStatus = exports.$Enums.SellerApplicationStatus = {
  pending: 'pending',
  approved: 'approved',
  rejected: 'rejected'
};

exports.Prisma.ModelName = {
  User: 'User',
  Cart: 'Cart',
  CartItem: 'CartItem',
  Wallet: 'Wallet',
  Category: 'Category',
  Product: 'Product',
  ProductKey: 'ProductKey',
  Order: 'Order',
  OrderItem: 'OrderItem',
  Transaction: 'Transaction',
  Payout: 'Payout',
  Withdrawal: 'Withdrawal',
  Dispute: 'Dispute',
  DisputeMessage: 'DisputeMessage',
  PlatformConfig: 'PlatformConfig',
  SellerApplication: 'SellerApplication'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
