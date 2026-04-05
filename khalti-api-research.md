# Khalti Payment Gateway API - Complete Research & Documentation

**Date of Research:** April 5, 2026
**Source:** Official Khalti Payment Gateway Documentation
**Documentation URLs:** https://docs.khalti.com/

---

## Table of Contents

1. [Overview & System Description](#overview--system-description)
2. [Authentication & Authorization](#authentication--authorization)
3. [API Endpoints - Complete List](#api-endpoints---complete-list)
4. [Payment Initiation (`/epayment/initiate/`)](#payment-initiation-epayment-initiate)
5. [Payment Lookup/Verification (`/epayment/lookup/`)](#payment-lookupverification-epayment-lookup)
6. [Transaction Status (`/payment/status/`)](#transaction-status-payment-status)
7. [Transaction Details (`/merchant-transaction/<idx>/`)](#transaction-details-merchant-transaction-idx)
8. [Refund API (`/merchant-transaction/<transaction_id>/refund/`)](#refund-api-merchant-transactiontransaction_idrefund)
9. [Payment Flow & Callback](#payment-flow--callback)
10. [Transaction Status Reference](#transaction-status-reference)
11. [PIDX Explanation](#pidx-explanation)
12. [Sandbox & Production Environments](#sandbox--production-environments)
13. [What the API Can & Cannot Do](#what-the-api-can--cannot-do)
14. [Important Warnings & Critical Notes](#important-warnings--critical-notes)
15. [Error Handling & Response Codes](#error-handling--response-codes)
16. [Request & Response Field Definitions](#request--response-field-definitions)

---

## Overview & System Description

**System Name:** Khalti Payment Gateway (KPG)

**Official Definition:** "A comprehensive payment solution, digital wallet, and API provider designed specifically for online services in Nepal."

**Supported Payment Sources:**
- Khalti wallet users
- eBanking customers of partner banks
- Mobile banking users from affiliated institutions
- SCT/VISA cardholders
- connectIPS users

**Consumer Security:**
- 2-step authentication using Khalti PIN and Khalti Password for enhanced security

**Merchant Features:**
- Integration with Web, Flutter, and Android SDKs
- Merchant Dashboard for transaction viewing and refund processing
- Multi-user account support with role management
- Real-time balance updates following successful transactions
- Flexible fund transfer capabilities to bank accounts
- Transaction filtering and report downloads

---

## Authentication & Authorization

### Authorization Header Format

```
Authorization: Key <SECRET_KEY>
```

**Types of Keys:**
- **Live Secret Key**: Used for both sandbox and production API calls (server-to-server)
- **Public Key**: Used for client-side mobile SDK integration
- **Webhook Token**: For webhook authentications (if applicable)

### Key Management

- Secret keys are generated within the merchant dashboard upon account creation
- Both sandbox and production have separate secret keys
- Secret keys must NEVER be shared or exposed in client-side code
- Keys should be stored securely in server environment variables
- Regenerate keys immediately if compromised

### Header Requirements

All API requests (except webhooks) require the `Authorization` header with format:
```
Authorization: Key <YOUR_LIVE_SECRET_KEY>
```

---

## API Endpoints - Complete List

### Base URLs

| Environment | Base URL |
|-------------|----------|
| **Sandbox (Test)** | `https://dev.khalti.com/api/v2/` |
| **Production (Live)** | `https://khalti.com/api/v2/` |

### All Available Endpoints

| Endpoint | HTTP Method | Purpose | Environment |
|----------|-----------|---------|-------------|
| `/epayment/initiate/` | POST | Initiate payment request | Both |
| `/epayment/lookup/` | POST | Verify payment status | Both |
| `/payment/status/` | GET | Check transaction status (legacy) | Both |
| `/merchant-transaction/<idx>/` | GET | Get detailed transaction information | Both |
| `/merchant-transaction/<transaction_id>/refund/` | POST | Process refunds (full or partial) | Both |

### Full Endpoint URLs

**Sandbox:**
- `https://dev.khalti.com/api/v2/epayment/initiate/`
- `https://dev.khalti.com/api/v2/epayment/lookup/`
- `https://dev.khalti.com/api/v2/payment/status/`
- `https://dev.khalti.com/api/v2/merchant-transaction/<idx>/`
- `https://dev.khalti.com/api/v2/merchant-transaction/<transaction_id>/refund/`

**Production:**
- `https://khalti.com/api/v2/epayment/initiate/`
- `https://khalti.com/api/v2/epayment/lookup/`
- `https://khalti.com/api/v2/payment/status/`
- `https://khalti.com/api/v2/merchant-transaction/<idx>/`
- `https://khalti.com/api/v2/merchant-transaction/<transaction_id>/refund/`

---

## Payment Initiation (`/epayment/initiate/`)

### Endpoint Details

**URL:** `/epayment/initiate/`
**HTTP Method:** POST
**Content-Type:** application/json
**Authorization:** Required (`Key <SECRET_KEY>`)
**Response Format:** JSON

### Request Fields - Complete Reference

#### Required Fields

| Field Name | Type | Description | Constraints |
|-----------|------|-------------|------------|
| `return_url` | string (URL) | Merchant landing page post-transaction; customer returns here after payment | Must be valid URL, HTTPS recommended |
| `website_url` | string (URL) | Merchant website URL | Must be valid URL, used for reference |
| `amount` | integer | Total payable amount in **paisa** (not rupees) | Minimum: 1000 paisa (NPR 10), no maximum documented |
| `purchase_order_id` | string | Unique merchant-generated transaction identifier | Must be unique per transaction, required for reconciliation |
| `purchase_order_name` | string | Product name or transaction description | Can be product name, subscription plan, or service description |

#### Optional Fields

| Field Name | Type | Description | Constraints |
|-----------|------|-------------|------------|
| `customer_info` | object | Customer billing/contact details | See sub-fields below |
| `customer_info.name` | string | Customer full name | Optional, passed to payment page |
| `customer_info.email` | string | Customer email address | Optional, for communication |
| `customer_info.phone` | string | Customer phone number | Optional, Khalti ID format preferred |
| `amount_breakdown` | array | Itemized cost breakdown | Array of objects, sum must equal total `amount` |
| `amount_breakdown[].label` | string | Item description | E.g., "Product", "Shipping", "Tax" |
| `amount_breakdown[].amount` | integer | Item amount in paisa | Must sum to total amount |
| `product_details` | array | Detailed product/service information | Unlimited entries allowed |
| `product_details[].identity` | string | Product unique identifier | SKU or product code |
| `product_details[].name` | string | Product display name | Full product name |
| `product_details[].total_price` | integer | Total price in paisa | Total for this product line |
| `product_details[].quantity` | integer | Quantity ordered | Positive integer |
| `product_details[].unit_price` | integer | Per-unit price in paisa | Unit cost |
| `merchant_*` | string | Custom merchant metadata fields | Any custom fields prefixed with `merchant_` are preserved and returned in callback |

### Request Example

```json
{
  "return_url": "https://example.com/payment-success",
  "website_url": "https://example.com",
  "amount": 100000,
  "purchase_order_id": "ORDER-2026-04-05-001",
  "purchase_order_name": "Premium Subscription - 1 Month",
  "customer_info": {
    "name": "John Doe",
    "email": "john@example.com",
    "phone": "9800000000"
  },
  "amount_breakdown": [
    {
      "label": "Subscription",
      "amount": 90000
    },
    {
      "label": "Tax",
      "amount": 10000
    }
  ],
  "product_details": [
    {
      "identity": "PREMIUM-001",
      "name": "Premium Plan",
      "total_price": 90000,
      "quantity": 1,
      "unit_price": 90000
    }
  ],
  "merchant_user_id": "USER-12345",
  "merchant_order_type": "subscription"
}
```

### Success Response

**HTTP Status Code:** 200 OK

```json
{
  "pidx": "bZQLD9wRVWo4CdESSfuSsB",
  "payment_url": "https://test-pay.khalti.com/?pidx=bZQLD9wRVWo4CdESSfuSsB",
  "expires_at": "2026-04-05T16:26:16.471649+05:45",
  "expires_in": 1800
}
```

#### Success Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `pidx` | string | **Payment IDentifier eXtended** - Unique identifier for this payment request. CRITICAL: Store this value for future lookups |
| `payment_url` | string | Complete URL to redirect user for payment. User should be redirected to this URL to complete payment |
| `expires_at` | string | ISO 8601 timestamp indicating when payment link expires |
| `expires_in` | integer | Seconds until payment link expires (typically 1800 seconds = 30 minutes in sandbox, 3600 seconds = 60 minutes in production) |

### Error Response

**HTTP Status Code:** 400 or 401

```json
{
  "field_name": ["error_message"],
  "error_key": "validation_error"
}
```

**Common Validation Errors:**
- `"amount": ["Amount must be less than 200"]` - Transaction limit exceeded (contact support for production)
- `"amount": ["Ensure this value is greater than or equal to 1000"]` - Amount below minimum
- `"return_url": ["Enter a valid URL."]` - Invalid return URL format
- `"purchase_order_id": ["Already exists."]` - Duplicate order ID in same merchant account

---

## Payment Lookup/Verification (`/epayment/lookup/`)

### Endpoint Details

**URL:** `/epayment/lookup/`
**HTTP Method:** POST
**Content-Type:** application/json
**Authorization:** Required (`Key <SECRET_KEY>`)
**Response Format:** JSON
**Purpose:** Verify the actual payment status of a transaction initiated via `/epayment/initiate/`

### Request Fields

| Field Name | Type | Required | Description |
|-----------|------|----------|-------------|
| `pidx` | string | Yes | Payment identifier returned from `/epayment/initiate/` response |

### Request Example

```json
{
  "pidx": "bZQLD9wRVWo4CdESSfuSsB"
}
```

### Success Response

**HTTP Status Code:** 200 OK

```json
{
  "pidx": "bZQLD9wRVWo4CdESSfuSsB",
  "total_amount": 100000,
  "status": "Completed",
  "transaction_id": "abc123def456",
  "fee": 2000,
  "refunded": false,
  "created_on": "2026-04-05T10:00:00+05:45",
  "user": {
    "name": "John Doe",
    "mobile": "9800000000",
    "idx": "user-idx-123"
  },
  "merchant": {
    "name": "Example Store",
    "mobile": "9801234567",
    "idx": "merchant-idx-456"
  }
}
```

#### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `pidx` | string | Payment identifier (same as request) |
| `total_amount` | integer | Total transaction amount in paisa |
| `status` | string | Current transaction status (see Status Reference section) |
| `transaction_id` | string | Khalti's unique transaction reference ID. Use this for refund operations |
| `fee` | integer | Khalti merchant service charge in paisa |
| `refunded` | boolean | Indicates whether transaction has been refunded |
| `created_on` | string | ISO 8601 timestamp of transaction creation |
| `user` | object | Payer information |
| `user.name` | string | Payer's name |
| `user.mobile` | string | Payer's Khalti ID/mobile number |
| `user.idx` | string | Payer's unique Khalti identifier |
| `merchant` | object | Merchant information |
| `merchant.name` | string | Merchant store name |
| `merchant.mobile` | string | Merchant contact number |
| `merchant.idx` | string | Merchant's unique Khalti identifier |

### Error Response

**HTTP Status Code:** 400 or 404

```json
{
  "pidx": ["Payment not found"]
}
```

OR

```json
{
  "detail": "Not found."
}
```

**Common Error Scenarios:**
- Invalid or non-existent `pidx`
- Payment link has expired
- Payment was never initiated

---

## Transaction Status (`/payment/status/`)

### Endpoint Details

**URL:** `/payment/status/`
**HTTP Method:** GET
**Authorization:** Required (`Key <SECRET_KEY>`)
**Note:** Legacy endpoint; prefer `/epayment/lookup/` for new integrations

### Request Parameters (Query String)

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `token` | string | Yes | Transaction token from Khalti payment confirmation |
| `amount` | integer | Yes | Payment amount in paisa (must match original transaction) |

### Success Response

```json
{
  "status": true,
  "state": "Complete",
  "detail": "Transaction complete."
}
```

### Error Response

```json
{
  "status": false,
  "detail": "Transaction not found"
}
```

---

## Transaction Details (`/merchant-transaction/<idx>/`)

### Endpoint Details

**URL:** `/merchant-transaction/<idx>/`
**HTTP Method:** GET
**Authorization:** Required (`Key <SECRET_KEY>`)
**Parameters:** `<idx>` = transaction identifier (from lookup response's `transaction_id`)

### Response Fields

**HTTP Status Code:** 200 OK

```json
{
  "idx": "transaction-idx-123",
  "type": {
    "name": "Wallet payment",
    "display_name": "Khalti"
  },
  "state": {
    "name": "Complete",
    "display_name": "Complete"
  },
  "amount": 100000,
  "fee_amount": 2000,
  "refunded": false,
  "created_on": "2026-04-05T10:00:00+05:45",
  "user": {
    "idx": "user-idx-123",
    "name": "John Doe",
    "mobile": "9800000000"
  },
  "merchant": {
    "idx": "merchant-idx-456",
    "name": "Example Store",
    "mobile": "9801234567"
  },
  "can_refund": true,
  "can_complete": false,
  "ebanker": null,
  "child_transactions": [],
  "product_identity": "PROD-001",
  "product_name": "Premium Subscription",
  "product_url": "https://example.com/product/premium"
}
```

#### Response Field Definitions

| Field | Type | Description |
|-------|------|-------------|
| `idx` | string | Unique transaction identifier |
| `type.name` | string | Payment method type (e.g., "Wallet payment", "Bank payment") |
| `type.display_name` | string | Display name for payment method |
| `state.name` | string | Current transaction state |
| `state.display_name` | string | Human-readable state name |
| `amount` | integer | Transaction amount in paisa |
| `fee_amount` | integer | Khalti's service fee in paisa |
| `refunded` | boolean | Whether transaction is fully refunded |
| `created_on` | string | ISO 8601 creation timestamp |
| `user.idx` | string | Customer's unique identifier |
| `user.name` | string | Customer name |
| `user.mobile` | string | Customer Khalti ID |
| `merchant.idx` | string | Merchant's unique identifier |
| `merchant.name` | string | Merchant store name |
| `merchant.mobile` | string | Merchant contact |
| `can_refund` | boolean | Whether transaction can be refunded |
| `can_complete` | boolean | Whether transaction pending completion |
| `ebanker` | object/null | E-banking details (if applicable) |
| `child_transactions` | array | Related transactions (e.g., fee transactions) |
| `product_identity` | string | Product SKU or identifier |
| `product_name` | string | Product display name |
| `product_url` | string | Product detail page URL |

---

## Refund API (`/merchant-transaction/<transaction_id>/refund/`)

### Endpoint Details

**URL:** `/merchant-transaction/<transaction_id>/refund/`
**HTTP Method:** POST
**Content-Type:** application/json
**Authorization:** Required (`Key <SECRET_KEY>`)
**Parameters:** `<transaction_id>` = Khalti's transaction ID (from lookup response)

### Wallet Refunds

#### Full Refund Request

```json
{}
```

**No additional parameters required for full refunds from Khalti wallet payments.**

#### Partial Refund Request

```json
{
  "amount": 50000
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `amount` | integer | Yes (for partial) | Amount to refund in paisa |

### Bank Refunds

#### Full Refund Request

```json
{
  "mobile": "9800000000"
}
```

#### Partial Refund Request

```json
{
  "mobile": "9800000000",
  "amount": 75000
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `mobile` | string | Yes | Khalti ID/mobile number linked to recipient's Khalti account |
| `amount` | integer | Yes (for partial) | Amount to refund in paisa |

### Success Response

**HTTP Status Code:** 200 OK

```json
{
  "message": "Transaction refund successful."
}
```

### Error Response

**HTTP Status Code:** 400 or 404

```json
{
  "detail": "Transaction not found"
}
```

OR

```json
{
  "amount": ["Amount exceeds refundable amount"]
}
```

**Refund Constraints:**
- Can only refund within the original transaction amount
- Transaction must have `can_refund: true` status
- Wallet refunds return to Khalti wallet immediately
- Bank refunds transfer to linked Khalti account
- Refund processing may take 2-3 business days for bank transfers

---

## Payment Flow & Callback

### Complete Payment Flow Sequence

```
1. MERCHANT INITIATES PAYMENT
   └─ POST /epayment/initiate/
      └─ Receives: pidx, payment_url, expires_at, expires_in

2. MERCHANT REDIRECTS USER
   └─ Redirect user to received payment_url

3. USER COMPLETES PAYMENT ON KHALTI PORTAL
   └─ User logs in with Khalti ID
   └─ User provides 2-step authentication (PIN + Password)
   └─ User confirms payment amount

4. KHALTI REDIRECTS USER BACK TO MERCHANT
   └─ User redirected to return_url with GET parameters

5. MERCHANT VERIFIES PAYMENT (CRITICAL STEP)
   └─ POST /epayment/lookup/ with pidx
   └─ Validate status from response
   └─ ONLY provide service if status == "Completed"
```

### Callback/Return URL Parameters

After payment, user is redirected to the `return_url` with these GET parameters:

| Parameter | Type | Description |
|-----------|------|-------------|
| `pidx` | string | Payment identifier |
| `status` | string | Payment status: "Completed", "Pending", or "User canceled" |
| `transaction_id` | string | Khalti's transaction reference (nullable if canceled) |
| `tidx` | string | Alternative transaction identifier name |
| `amount` | integer | Amount paid in paisa (nullable if canceled) |
| `mobile` | string | Payer's Khalti ID (nullable if canceled) |
| `purchase_order_id` | string | Original merchant order ID |
| `purchase_order_name` | string | Original order description |
| `merchant_*` | string | Any custom merchant fields from initiation |

### Callback Example URL

```
https://example.com/payment-success?
  pidx=bZQLD9wRVWo4CdESSfuSsB&
  status=Completed&
  transaction_id=abc123def456&
  amount=100000&
  mobile=9800000000&
  purchase_order_id=ORDER-2026-04-05-001&
  purchase_order_name=Premium+Subscription
```

### Critical Integration Requirement

**From Official Documentation:**
> "Do NOT provide service based on callback parameters alone. Always verify via lookup API before granting access. Only the status with Completed must be treated as success."

The callback is informational only. Server-to-server verification via `/epayment/lookup/` is mandatory.

---

## Transaction Status Reference

### Status Values & Operational Meanings

| Status | HTTP Code | Type | Operational Handling | Service Grant? |
|--------|-----------|------|----------------------|-----------------|
| **Completed** | 200 | Success | Payment successful, funds received | YES - Grant service |
| **Pending** | 200 | Intermediate | Payment initiated but not confirmed | NO - Hold, contact Khalti |
| **Initiated** | 200 | Intermediate | Payment request created, user not yet engaged | NO - Wait for completion |
| **User canceled** | 400 | Failure | Customer abandoned payment | NO - Allow retry |
| **Refunded** | 200 | Failure | Full refund processed to customer | NO - Do not provide service |
| **Partially Refunded** | 200 | Intermediate | Partial refund processed | NO - Verify remaining balance |
| **Expired** | 400 | Failure | Payment link expired (60 min default) | NO - Request new initiation |
| **Failed** | 400 | Failure | Payment failed (possible fraud detection) | NO - Contact support |

### Status Handling Rules

- **Success statuses:** Only "Completed" grants service. No exceptions.
- **Intermediate statuses:** Hold service, wait for completion or failure.
- **Failure statuses:** Do not grant service. Inform user.
- **Refunded:** Already granted service; process refund if applicable.

---

## PIDX Explanation

### What is PIDX?

**PIDX** = **Payment IDentifier eXtended**

Unique identifier assigned to each payment request by Khalti. Returned immediately upon successful `/epayment/initiate/` call.

### PIDX Characteristics

- **Format:** Alphanumeric string (e.g., `bZQLD9wRVWo4CdESSfuSsB`)
- **Uniqueness:** Unique per payment request within merchant account
- **Lifetime:** Valid for 60 minutes in production (default), 30 minutes in sandbox
- **Usage:** Used in all subsequent lookups and payment verifications
- **Storage:** Critical to store immediately after initiation for reconciliation

### PIDX Lifecycle

```
1. INITIATION
   └─ POST /epayment/initiate/
   └─ Returns pidx: "bZQLD9wRVWo4CdESSfuSsB"

2. USER PAYMENT
   └─ User clicks payment_url containing pidx
   └─ User completes payment on Khalti portal

3. CALLBACK
   └─ Khalti redirects to return_url
   └─ Callback includes pidx in query parameters

4. VERIFICATION
   └─ POST /epayment/lookup/ with pidx
   └─ Retrieve final transaction status

5. EXPIRATION
   └─ After 60 minutes (production): pidx cannot be used
   └─ User must initiate new payment
```

### Why PIDX Matters

- **Reconciliation:** Maps callback to original payment request
- **Lookup:** Required for all verification queries
- **Audit Trail:** Enables transaction tracking and dispute resolution
- **Database Storage:** Should be stored with order record for future reference

### Important PIDX Notes

- Never reuse pidx for different transactions
- Store pidx immediately after receiving from `/epayment/initiate/`
- If payment link expires (pidx expires), generate new pidx
- Callback always includes pidx for correlation with initiation

---

## Sandbox & Production Environments

### Environment URLs

| Component | Sandbox (Test) | Production (Live) |
|-----------|-----------------|------------------|
| **Base API URL** | `https://dev.khalti.com/` | `https://khalti.com/` |
| **API Endpoints** | `https://dev.khalti.com/api/v2/` | `https://khalti.com/api/v2/` |
| **Payment Portal** | `https://test-pay.khalti.com` | `https://pay.khalti.com` |
| **Merchant Dashboard** | `https://test-admin.khalti.com/` | `https://admin.khalti.com/` |
| **Merchant Signup** | `https://test-admin.khalti.com/#/join/merchant` | `https://admin.khalti.com/` |
| **Main Website** | `https://dev.khalti.com/` | `https://khalti.com/` |

### Sandbox Credentials

**For Manual Testing in Sandbox:**

| Item | Value |
|------|-------|
| **Test Khalti IDs** | 9800000000, 9800000001, 9800000002, 9800000003, 9800000004, 9800000005 |
| **Test MPIN** | 1111 |
| **Test Login OTP** | 987654 |
| **Test Transaction Limit** | No documented limit |
| **Payment Methods Available** | Khalti Wallet only |

**Obtaining Sandbox Keys:**

1. Sign up at `https://test-admin.khalti.com/#/join/merchant`
2. Log in with test credentials
3. Navigate to API Keys section
4. Copy "Live Secret Key" (used for API calls)
5. Copy "Public Key" (used for client-side SDKs)

### Production Deployment

**Key Signup & Approval Steps:**

1. Create merchant account: `https://admin.khalti.com/`
2. Complete merchant profile information
3. Submit for verification (Khalti team reviews)
4. Upon approval, receive production secret keys
5. Initial transaction limit: NPR 200 per transaction
6. Contact support to increase limits after KYC completion

**Production Merchant Support:**
- **Phone:** 9801165557, 9801890085, 9801856440, 9801165558
- **Viber/WhatsApp/Skype:** Same numbers
- **Email:** merchant@khalti.com

**Production Limitations (Until KYC):**
- Maximum transaction: NPR 200
- Contact support to lift limits after KYC verification
- Error message: "Amount must be less than 200" indicates this restriction

### Sandbox Limitations

**Payment Methods NOT Available in Sandbox:**
- E-banking (eBanking)
- Debit/Credit cards (VISA, Mastercard)
- Mobile banking
- connectIPS

**These features activate post-integration approval:**
- Use wallet-only for sandbox testing
- Arrange live testing with Khalti for banking methods
- Integration approval required before production deployment

---

## What the API Can & Cannot Do

### Capabilities: What the API CAN Do

1. **Initiate Payments**
   - Create payment requests with customizable amounts
   - Support itemized billing (amount breakdown)
   - Accept detailed product information
   - Store custom merchant metadata

2. **Process Multiple Payment Methods**
   - Khalti wallet payments
   - eBanking (with partner banks)
   - Mobile banking (via partner institutions)
   - SCT/VISA/Mastercard payments (production)

3. **Verify Transactions**
   - Query payment status via pidx
   - Retrieve complete transaction details
   - Access customer and merchant information
   - Check refund eligibility

4. **Manage Refunds**
   - Issue full refunds (instant to wallet, 2-3 days to bank)
   - Issue partial refunds with custom amounts
   - Track refund status
   - Query original transaction details for refund processing

5. **Integration Flexibility**
   - Web checkout (redirect-based)
   - Mobile SDK integration (Android, Flutter, iOS)
   - Plugin integrations (WooCommerce, WHMCS)
   - Custom API integration

6. **Transaction Management**
   - View detailed transaction history (merchant dashboard)
   - Filter and export transaction reports
   - Access real-time balance updates
   - Download transaction statements

### Limitations: What the API CANNOT Do

1. **Does NOT Support:**
   - Direct credit card processing (gateway only)
   - Webhook notifications (must poll for updates)
   - Subscription/recurring billing (manual per-transaction)
   - Cryptocurrency payments
   - International payments or currency conversion

2. **Payment Restrictions:**
   - Cannot bypass 2-step customer authentication
   - Cannot process offline transactions
   - Cannot initiate customer-to-customer transfers
   - Cannot refund to arbitrary bank accounts (wallet only)

3. **Operational Constraints:**
   - Payment links expire after 60 minutes (default, production)
   - Cannot modify payment details after initiation
   - Cannot process payments < NPR 10 (1000 paisa)
   - Cannot extend payment link expiration

4. **API Features NOT Available:**
   - No bulk payment processing
   - No automatic invoice generation
   - No subscription management
   - No revenue forecasting tools

5. **Cannot Do Client-Side Only:**
   - Cannot verify transactions without server component
   - Cannot securely store secret keys in mobile/web frontend
   - Cannot bypass `/epayment/lookup/` verification

---

## Important Warnings & Critical Notes

### CRITICAL SECURITY WARNING #1: Verification is Mandatory

**Official Statement:**
> "Do NOT provide service based on callback parameters alone. The client side callback can be forged. Always verify via lookup API before granting access."

**Compliance Requirement:**
- EVERY payment must be verified via `/epayment/lookup/` from server-side code
- Only `status: "Completed"` grants service access
- Callback parameters are informational only; never use for authorization decisions
- Implement this check BEFORE granting digital products, services, or account access

**Code Pattern (Required):**
```pseudocode
RECEIVE callback with pidx and status
  ↓
Verify pidx and status exist
  ↓
POST /epayment/lookup/ with pidx from SERVER
  ↓
Check response.status == "Completed"
  ↓
ONLY IF COMPLETED: Grant service to customer
  ↓
IF NOT COMPLETED: Log error, deny access
```

### CRITICAL SECURITY WARNING #2: Secret Keys

**From Official Documentation:**
> "Secret keys must NEVER be shared. Store securely and regenerate immediately if compromised."

**Requirements:**
- Never expose secret keys in frontend code (JavaScript, mobile app)
- Never commit secret keys to version control
- Never log or print secret keys in debug output
- Store in secure environment variables (`.env` files with restricted access)
- Regenerate immediately if accidentally exposed
- Use different keys for sandbox vs. production
- Implement key rotation policy (annually minimum)

### CRITICAL SECURITY WARNING #3: CORS & iframe Restrictions

**Problem:** Khalti payment widget uses iframes, which are blocked by certain CORS/security headers

**Solution - Use BOTH headers together:**

**For Modern Browsers (Recommended):**
```
Content-Security-Policy: frame-ancestors 'self' khalti.com *.khalti.com
```

**For Legacy Browser Compatibility:**
```
X-Frame-Options: allow-from https://khalti.com
```

**Must implement both for maximum compatibility.**

### CRITICAL SECURITY WARNING #4: Fee Configuration for Testing

**Error:** "Fee not found" when testing

**Cause:** Merchant account not configured with transaction fees

**Resolution:**
- In sandbox: Set up transaction fees between Rs. 10-200
- In production: Khalti support configures this automatically
- Contact merchant support if error persists

### CRITICAL WARNING #5: Amount Verification

**Error:** "Amount must be less than 200"

**Causes:**
1. Transaction limit not lifted (production requires KYC to increase from NPR 200)
2. Sandbox testing with unverified merchant account

**Resolution:**
- Contact Khalti support: merchant@khalti.com
- Complete KYC verification for higher limits
- Production: Provide merchant account details for support team to adjust limits

### Important Note: Liability Disclaimer

**From Official Documentation:**
> "Khalti Payment Gateway Company (PLC) doesn't claim any responsibility for any negative consequences that might occur due to incomplete or improper API integration."

**Implication:**
- Complete and proper integration is merchant's responsibility
- Ensure lookup API verification is implemented
- Test thoroughly in sandbox before production
- Follow all security guidelines exactly as documented
- Contact support for integration issues during setup

### Important Note: Pre-Production Approval

**Required Before Going Live:**
- Contact Khalti team after successful sandbox testing
- Provide integration details and use case
- Obtain explicit approval for production deployment
- Khalti may request code review or testing
- Production keys only issued after approval

---

## Error Handling & Response Codes

### HTTP Status Codes

| Code | Meaning | Typical Cause |
|------|---------|---------------|
| 200 | OK | Successful request, transaction data returned |
| 400 | Bad Request | Invalid parameters, validation errors, payment expired |
| 401 | Unauthorized | Missing or invalid authorization header/key |
| 404 | Not Found | Resource not found (invalid pidx, transaction_id) |
| 500 | Internal Server Error | Server-side error, retry with exponential backoff |

### Common Error Responses

**Invalid Authorization:**
```json
{
  "detail": "Authentication credentials were not provided."
}
```
**Cause:** Missing `Authorization` header or invalid secret key

**Transaction Not Found:**
```json
{
  "pidx": ["Payment not found"]
}
```
**Cause:** Invalid pidx, payment expired, or never initiated

**Validation Errors:**
```json
{
  "amount": ["Ensure this value is greater than or equal to 1000"]
}
```
**Causes:**
- Amount below 1000 paisa (NPR 10)
- Invalid field format
- Duplicate purchase_order_id

**CORS/iframe Blocking:**
```
Refused to frame 'https://khalti.com' because an ancestor violates the following Content Security Policy directive...
```
**Solution:** Configure proper CSP headers (see Security Warning #3)

### Error Handling Best Practices

1. **Always check response status code first**
2. **Implement exponential backoff for 500 errors**
3. **Log all errors with pidx for debugging**
4. **Display user-friendly messages for payment failures**
5. **Retry on network timeouts (configurable limit)**
6. **Never expose internal error details to users**

---

## Request & Response Field Definitions

### Amount Field Specifications

**Unit:** Paisa (smallest currency unit)

**Conversion:**
```
1 Nepali Rupee (NPR) = 100 Paisa

Amount in Paisa = Amount in NPR × 100

Examples:
- NPR 10 = 1000 paisa
- NPR 100 = 10000 paisa
- NPR 500 = 50000 paisa
- NPR 999.99 = 99999 paisa
```

**Important:** All amount fields in API are in **paisa**, never in rupees.

### Data Types

| Type | Format | Example |
|------|--------|---------|
| string | UTF-8 text | "Premium Subscription" |
| integer | Whole number | 100000 (for amounts in paisa) |
| boolean | true/false | true |
| object | JSON object | `{"name": "John"}` |
| array | JSON array | `[{"label": "Tax", "amount": 100}]` |
| URL | HTTPS URL | "https://example.com/return" |
| timestamp | ISO 8601 | "2026-04-05T10:00:00+05:45" |

### Field Constraints

**URLs (return_url, website_url):**
- Must be valid HTTPS or HTTP URLs
- Must contain protocol (https:// or http://)
- Cannot be localhost in production
- Should use HTTPS in production

**Amounts:**
- Must be integer (no decimals)
- Must be in paisa (multiply NPR by 100)
- Minimum: 1000 paisa (NPR 10)
- No documented maximum

**purchase_order_id:**
- Must be unique per merchant per transaction
- Can contain alphanumeric characters
- Maximum length: Not specified (assume 255 chars)
- Used for idempotency in some implementations

**Mobile/Khalti ID:**
- Format: 10 digits (e.g., 9800000000)
- Used for wallet payments and refunds
- Should be validated before API call

---

## Additional Resources

**Official Documentation:** https://docs.khalti.com/

**Support Contacts:**
- Email: merchant@khalti.com
- Phone: 9801165557, 9801890085, 9801856440
- Viber/WhatsApp/Skype: Same numbers

**GitHub Documentation Repository:**
- https://github.com/khalti/docs.khalti.com

**Official SDKs:**
- Web (JavaScript): npm package
- Android: Available on GitHub
- Flutter: Available on pub.dev
- iOS: Available on GitHub
- PHP: https://packagist.org/packages/khalti/php-sdk

---

## Document Information

**Research Date:** April 5, 2026
**Documentation Version:** Based on latest Khalti Payment Gateway documentation
**Completeness:** All documented endpoints, fields, and requirements included
**Next Update:** Review quarterly for API changes and new features

---

**END OF RESEARCH DOCUMENT**

This document contains exhaustive details on the Khalti Payment Gateway API suitable for development, integration, and deployment. Use this as the authoritative reference for all API-related development work.
