# MCP Tool Schema Design: eSewa & Khalti Payment Gateways

## Overview

This document defines the complete MCP (Model Context Protocol) tool schema for integrating eSewa and Khalti payment gateways. The design prioritizes security, clarity, and proper error handling.

### Key Design Principles

- **eSewa initiation is form-based**, not API-based: Tools generate signed payloads for HTML form submission, not direct API responses
- **Khalti amounts are always in paisa** (1 NPR = 100 paisa)
- **Signature field order is critical** for eSewa (total_amount, transaction_uuid, product_code)
- **Environment configuration** (sandbox vs production) is managed via environment variables, not tool parameters
- All tools return structured responses with clear error handling

---

## Environment Configuration

Both payment gateways must be configured via environment variables to prevent exposure of sensitive keys:

```bash
# eSewa Configuration
ESEWA_ENVIRONMENT=sandbox  # or 'production'
ESEWA_SECRET_KEY=8gBm/:&EnhH.1/q  # sandbox key
ESEWA_PRODUCT_CODE=EPAYTEST         # sandbox code

# Khalti Configuration
KHALTI_ENVIRONMENT=sandbox  # or 'production'
KHALTI_SECRET_KEY=<your-khalti-secret-key>
```

Endpoints are determined by the `*_ENVIRONMENT` setting:
- **eSewa Sandbox**: `https://rc-epay.esewa.com.np/` (forms), `https://rc.esewa.com.np/` (status)
- **eSewa Production**: `https://epay.esewa.com.np/`, `https://esewa.com.np/`
- **Khalti Sandbox**: `https://dev.khalti.com/`
- **Khalti Production**: `https://khalti.com/`

---

## eSewa Tools

### 1. `esewa_initiate_payment`

**Purpose**: Generate a cryptographically signed payment initiation payload for eSewa ePay v2. Returns form data (including HMAC-SHA256 signature) that the caller must POST to eSewa as an HTML form. Does NOT make an API call itself; the tool is purely generative.

**Description**: Generate a signed eSewa ePay v2 form payload with HMAC-SHA256 signature for redirect-based payment initiation

**Input Schema**:

```typescript
z.object({
  amount: z.number()
    .positive()
    .describe("Payment amount in NPR (integer or decimal, e.g., 100.50)"),

  tax_amount: z.number()
    .nonnegative()
    .optional()
    .describe("Tax portion of the amount in NPR (optional, defaults to 0)"),

  product_service_charge: z.number()
    .nonnegative()
    .optional()
    .describe("Service charge in NPR (optional, defaults to 0)"),

  product_delivery_charge: z.number()
    .nonnegative()
    .optional()
    .describe("Delivery charge in NPR (optional, defaults to 0)"),

  transaction_uuid: z.string()
    .min(1)
    .describe("Unique transaction identifier (e.g., UUID, order ID, or timestamp-based string). Must be unique per transaction."),

  success_url: z.string()
    .url()
    .describe("Full URL to redirect to on successful payment (must be publicly accessible)"),

  failure_url: z.string()
    .url()
    .describe("Full URL to redirect to on failed payment (must be publicly accessible)"),
})
```

**Output**:

Returns a JSON object containing all form parameters required for eSewa submission:

```json
{
  "amount": "100.50",
  "tax_amount": "10",
  "product_service_charge": "5",
  "product_delivery_charge": "2",
  "total_amount": "117.50",
  "transaction_uuid": "order-12345-xyz",
  "product_code": "EPAYTEST",
  "signed_field_names": "total_amount,transaction_uuid,product_code",
  "signature": "base64-encoded-hmac-sha256",
  "success_url": "https://yourapp.com/payment/success",
  "failure_url": "https://yourapp.com/payment/failure"
}
```

**API Endpoint**: No API call made. This is a local cryptographic operation.

**Implementation Notes**:

- Calculate `total_amount = amount + tax_amount + product_service_charge + product_delivery_charge`
- HMAC-SHA256 signature:
  1. Message: `"{total_amount},{transaction_uuid},{product_code}"` (comma-separated, exact order, values only)
  2. Secret: Environment variable `ESEWA_SECRET_KEY`
  3. Output: Base64-encoded result
- Always set `signed_field_names` to `"total_amount,transaction_uuid,product_code"`
- Product code comes from `ESEWA_PRODUCT_CODE` env var

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| Missing env vars | `ESEWA_SECRET_KEY`, `ESEWA_PRODUCT_CODE` not set | Return error with clear message: "eSewa not configured. Set ESEWA_SECRET_KEY and ESEWA_PRODUCT_CODE environment variables." |
| Invalid amount | Amount <= 0 | Return error: "Amount must be positive." |
| Invalid URL | success_url or failure_url not valid URLs | Return error: "Success and failure URLs must be valid, publicly accessible URLs." |
| Missing transaction_uuid | Empty or undefined | Return error: "transaction_uuid is required and must be unique." |
| Charge calculations overflow | Calculated total_amount becomes invalid | Return error: "Charge amounts exceed valid range." |

---

### 2. `esewa_verify_payment`

**Purpose**: Verify that a payment was successfully completed by checking eSewa's transaction status API. Used after a user returns from eSewa redirect.

**Description**: Verify a completed eSewa payment and confirm successful transaction by querying the status API

**Input Schema**:

```typescript
z.object({
  transaction_uuid: z.string()
    .min(1)
    .describe("The transaction_uuid that was sent to eSewa during initiation"),

  amount: z.number()
    .positive()
    .describe("The total_amount (final amount) that was paid, for verification purposes"),
})
```

**Output**:

Returns a boolean success flag and detailed status object:

```json
{
  "verified": true,
  "status": "COMPLETE",
  "transaction_code": "0123ABC",
  "total_amount": 117.50,
  "transaction_uuid": "order-12345-xyz",
  "product_code": "EPAYTEST",
  "message": "Payment successfully verified as complete."
}
```

If verification fails:

```json
{
  "verified": false,
  "status": "PENDING",
  "message": "Payment is still pending. Transaction not yet completed."
}
```

**API Endpoint**:
- Sandbox: `GET https://rc.esewa.com.np/api/epay/transaction/status/?product_code=EPAYTEST&total_amount=117.50&transaction_uuid=order-12345-xyz`
- Production: `GET https://esewa.com.np/api/epay/transaction/status/?product_code=...&total_amount=...&transaction_uuid=...`

**Implementation Notes**:

- Always verify returned signature against the response to ensure authenticity (HMAC-SHA256 with same secret)
- Message for verification: `"{total_amount},{transaction_uuid},{product_code}"`
- Treat status values:
  - `COMPLETE` → verified: true
  - `PENDING`, `AMBIGUOUS`, `NOT_FOUND` → verified: false (but not an error; may retry)
  - `FULL_REFUND`, `PARTIAL_REFUND`, `CANCELED` → verified: false (payment not successful)
- Compare returned amount with input amount (must match, accounting for floating-point precision)

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| API unreachable | Cannot reach eSewa API | Return error: "Unable to reach eSewa. Try again later." Include retry guidance. |
| Invalid response | Response is not JSON or missing required fields | Return error: "Invalid response from eSewa API." |
| Signature mismatch | Response signature doesn't validate | Return error: "Response signature verification failed. Possible tampering detected." |
| Amount mismatch | Returned amount != input amount | Return error: "Returned amount does not match expected amount. Possible discrepancy." |
| Missing env vars | `ESEWA_SECRET_KEY`, `ESEWA_PRODUCT_CODE` not set | Return error: "eSewa not configured." |

---

### 3. `esewa_get_transaction_status`

**Purpose**: Retrieve the full transaction status and details from eSewa without requiring a pre-verified amount. Useful for status queries and reconciliation.

**Description**: Retrieve full transaction status details from eSewa by transaction UUID

**Input Schema**:

```typescript
z.object({
  transaction_uuid: z.string()
    .min(1)
    .describe("The transaction_uuid to look up"),

  total_amount: z.number()
    .positive()
    .describe("The total_amount (final amount) for API query parameters"),
})
```

**Output**:

Returns the complete transaction status object from eSewa:

```json
{
  "transaction_code": "0123ABC",
  "status": "COMPLETE",
  "total_amount": 117.50,
  "transaction_uuid": "order-12345-xyz",
  "product_code": "EPAYTEST",
  "signed_field_names": "total_amount,transaction_uuid,product_code",
  "signature": "base64-encoded-hmac",
  "verified": true,
  "message": "Transaction status retrieved and signature verified."
}
```

If status check fails:

```json
{
  "status": "NOT_FOUND",
  "transaction_uuid": "order-12345-xyz",
  "verified": false,
  "message": "Transaction not found on eSewa."
}
```

**API Endpoint**:
- Sandbox: `GET https://rc.esewa.com.np/api/epay/transaction/status/?product_code=EPAYTEST&total_amount=117.50&transaction_uuid=order-12345-xyz`
- Production: `GET https://esewa.com.np/api/epay/transaction/status/?product_code=...&total_amount=...&transaction_uuid=...`

**Implementation Notes**:

- Always validate response signature using HMAC-SHA256
- Return the complete response object for transparency
- Include a `verified` field indicating whether signature validation passed
- Do not assume any status implies payment success; return raw status value

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| API unreachable | Cannot reach eSewa | Return error with retry guidance |
| Invalid response | Non-JSON or missing fields | Return error: "Invalid response from eSewa API." |
| Signature mismatch | Response tampered | Return error: "Signature verification failed." |
| Missing env vars | Environment not configured | Return error: "eSewa not configured." |

---

## Khalti Tools

### 1. `khalti_initiate_payment`

**Purpose**: Initiate a payment session with Khalti and get a redirect URL for the user. Amounts must be in paisa (1 NPR = 100 paisa).

**Description**: Initiate a Khalti payment and retrieve the redirect URL for customer checkout

**Input Schema**:

```typescript
z.object({
  purchase_order_id: z.string()
    .min(1)
    .describe("Unique order ID (must be unique across all transactions; can be order ID, UUID, etc.)"),

  purchase_order_name: z.string()
    .min(1)
    .describe("Human-readable description of the purchase (e.g., 'Order #12345', 'Product Bundle')"),

  amount: z.number()
    .int()
    .min(1000)
    .describe("Amount in PAISA (NOT rupees). Minimum 1000 paisa (~10 NPR). Convert from rupees: amount_rupees * 100"),

  return_url: z.string()
    .url()
    .describe("Full URL to redirect to after payment completion (success or failure). Must be publicly accessible."),

  website_url: z.string()
    .url()
    .describe("Your website URL (used for verification and branding)"),

  customer_info: z.object({
    name: z.string().optional().describe("Customer name"),
    email: z.string().email().optional().describe("Customer email"),
    phone: z.string().optional().describe("Customer phone number"),
  })
    .optional()
    .describe("Optional customer information"),

  amount_breakdown: z.array(z.object({
    label: z.string().describe("e.g., 'Product', 'Shipping', 'Tax'"),
    amount: z.number().int().describe("Amount in paisa for this line item"),
  }))
    .optional()
    .describe("Optional breakdown of the total amount into line items"),

  product_details: z.array(z.object({
    identity: z.string().describe("Product ID or SKU"),
    name: z.string().describe("Product name"),
    quantity: z.number().int().describe("Quantity"),
    unit_price: z.number().int().describe("Unit price in paisa"),
  }))
    .optional()
    .describe("Optional list of products being purchased"),
})
```

**Output**:

Returns payment initiation response with redirect URL:

```json
{
  "pidx": "1234567890abcdef",
  "payment_url": "https://dev.khalti.com/checkout/pay/?pidx=1234567890abcdef",
  "expires_at": "2026-04-05T12:30:45Z",
  "expires_in": 3600,
  "purchase_order_id": "order-xyz-123",
  "purchase_order_name": "Order #12345",
  "amount_paisa": 250000,
  "amount_rupees": 2500,
  "message": "Payment initiated successfully. Redirect user to payment_url."
}
```

**API Endpoint**:
- Sandbox: `POST https://dev.khalti.com/api/v2/epayment/initiate/`
- Production: `POST https://khalti.com/api/v2/epayment/initiate/`

**Request Headers**:
```
Authorization: Key <KHALTI_SECRET_KEY>
Content-Type: application/json
```

**Implementation Notes**:

- **Critical**: Always convert amounts from rupees to paisa by multiplying by 100
- Minimum amount is 1000 paisa (~10 NPR)
- Store the `pidx` and `purchase_order_id` together for later verification
- `expires_in` is in seconds; calculate absolute expiry from `expires_at`
- All optional fields (customer_info, amount_breakdown, product_details) are metadata for Khalti's records
- Signature verification is NOT required for the initiate response (it's from our API call, not user-provided)

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| Missing env var | `KHALTI_SECRET_KEY` not set | Return error: "Khalti not configured. Set KHALTI_SECRET_KEY environment variable." |
| Invalid amount | Amount < 1000 paisa or not integer | Return error: "Amount must be at least 1000 paisa (10 NPR) and must be an integer." |
| Invalid URLs | return_url or website_url not valid | Return error: "return_url and website_url must be valid, publicly accessible URLs." |
| API unreachable | Cannot reach Khalti API | Return error: "Unable to reach Khalti. Try again later." Include retry guidance. |
| Invalid response | Non-JSON response or missing pidx | Return error: "Invalid response from Khalti API." |
| API error | Khalti returns 4xx/5xx error | Return error with Khalti's error message, e.g., "Khalti API error: Duplicate order ID. Use a unique purchase_order_id." |
| Authentication failed | 401 Unauthorized | Return error: "Khalti authentication failed. Check KHALTI_SECRET_KEY." |

---

### 2. `khalti_lookup_payment`

**Purpose**: Look up the current status of a payment by pidx (payment ID). Returns full details including transaction ID, amount, and status.

**Description**: Look up the current status and details of a Khalti payment by payment ID (pidx)

**Input Schema**:

```typescript
z.object({
  pidx: z.string()
    .min(1)
    .describe("Payment ID returned from khalti_initiate_payment. Used to look up payment status."),
})
```

**Output**:

Returns the full payment details:

```json
{
  "pidx": "1234567890abcdef",
  "status": "Completed",
  "total_amount": 250000,
  "amount_rupees": 2500,
  "transaction_id": "XYZ123ABC",
  "fee": 1000,
  "refunded": false,
  "completed": true,
  "message": "Payment completed successfully."
}
```

For pending payments:

```json
{
  "pidx": "1234567890abcdef",
  "status": "Pending",
  "total_amount": 250000,
  "amount_rupees": 2500,
  "transaction_id": null,
  "fee": 0,
  "refunded": false,
  "completed": false,
  "message": "Payment is still pending. Check again later."
}
```

**API Endpoint**:
- Sandbox: `POST https://dev.khalti.com/api/v2/epayment/lookup/`
- Production: `POST https://khalti.com/api/v2/epayment/lookup/`

**Request Body**:
```json
{
  "pidx": "1234567890abcdef"
}
```

**Request Headers**:
```
Authorization: Key <KHALTI_SECRET_KEY>
Content-Type: application/json
```

**Implementation Notes**:

- Status field maps to Khalti's status string (see status mapping below)
- Include a `completed` boolean for convenience (true if status is "Completed")
- Transaction ID is `null` if payment hasn't completed yet
- Fee is in paisa; include both paisa and rupees in output
- This endpoint does NOT return a signature; trust the HTTPS connection

**Khalti Status Mapping**:

| Khalti Status | Meaning | Completed | Safe to Fulfill |
|---------------|---------|-----------|-----------------|
| `Completed` | Payment successful | ✓ Yes | ✓ Yes |
| `Pending` | Payment in progress | ✗ No | ✗ No |
| `Initiated` | Payment not yet started | ✗ No | ✗ No |
| `User canceled` | User cancelled payment | ✗ No | ✗ No |
| `Failed` | Payment failed | ✗ No | ✗ No |
| `Refunded` | Payment refunded | ✗ No | ✗ No |
| `Partially Refunded` | Partial refund issued | ✗ No | ✗ No |
| `Expired` | Payment session expired | ✗ No | ✗ No |

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| Missing env var | `KHALTI_SECRET_KEY` not set | Return error: "Khalti not configured." |
| Invalid pidx | Empty or malformed | Return error: "pidx must be a valid, non-empty string." |
| API unreachable | Cannot reach Khalti | Return error: "Unable to reach Khalti. Try again later." |
| Not found | pidx doesn't exist or has expired | Return error: "Payment not found or has expired. Verify pidx is correct." |
| Invalid response | Non-JSON or missing fields | Return error: "Invalid response from Khalti API." |
| Authentication failed | 401 Unauthorized | Return error: "Khalti authentication failed. Check KHALTI_SECRET_KEY." |

---

### 3. `khalti_verify_payment`

**Purpose**: Verify that a payment is Completed and safe to fulfill the order. Wraps `khalti_lookup_payment` with a clear boolean result for convenience.

**Description**: Verify a Khalti payment is completed and safe to fulfill the order

**Input Schema**:

```typescript
z.object({
  pidx: z.string()
    .min(1)
    .describe("Payment ID to verify"),

  expected_amount: z.number()
    .int()
    .positive()
    .optional()
    .describe("Optional expected amount in paisa for verification. If provided, returned amount must match."),
})
```

**Output**:

Returns a clear boolean result:

```json
{
  "verified": true,
  "safe_to_fulfill": true,
  "status": "Completed",
  "transaction_id": "XYZ123ABC",
  "total_amount": 250000,
  "amount_rupees": 2500,
  "message": "Payment verified as completed. Safe to fulfill order."
}
```

If verification fails:

```json
{
  "verified": false,
  "safe_to_fulfill": false,
  "status": "Pending",
  "transaction_id": null,
  "total_amount": 250000,
  "amount_rupees": 2500,
  "message": "Payment is still pending. Cannot fulfill order yet."
}
```

If amount mismatch:

```json
{
  "verified": false,
  "safe_to_fulfill": false,
  "status": "Completed",
  "transaction_id": "XYZ123ABC",
  "total_amount": 250000,
  "amount_rupees": 2500,
  "expected_amount": 300000,
  "message": "Amount mismatch: received 250000 paisa, expected 300000 paisa."
}
```

**API Endpoint**:
Calls `khalti_lookup_payment` internally, then adds verification logic.

**Implementation Notes**:

- Always set `verified = true` only if status is "Completed"
- Set `safe_to_fulfill = true` only if `verified = true` AND (if `expected_amount` provided) amount matches
- Include both `verified` and `safe_to_fulfill` for clarity
- Allow integer paisa comparison with no floating-point issues (amounts are always integers in paisa)
- If `expected_amount` not provided, skip amount check and set `safe_to_fulfill = verified`

**Error Cases**:

| Error | Description | Action |
|-------|-------------|--------|
| Missing env var | `KHALTI_SECRET_KEY` not set | Return error: "Khalti not configured." |
| Invalid pidx | Empty or malformed | Return error: "pidx must be a valid, non-empty string." |
| API error | Lookup fails | Propagate error from `khalti_lookup_payment` |
| Amount mismatch | Returned amount != expected_amount | Set verified/safe_to_fulfill to false, include mismatch details in message |

---

## Implementation Guidelines

### Security Best Practices

1. **Never log or expose sensitive data**:
   - Never log full signatures, secret keys, or full payment details
   - Log only transaction UUIDs/pidxs and outcome (success/failure)

2. **Signature verification**:
   - eSewa: Always verify response signatures before trusting the response
   - Khalti: Trust HTTPS connection; Khalti responses don't include signatures

3. **Amount validation**:
   - Always compare returned amounts with expected amounts
   - Be aware of floating-point precision (eSewa may use decimals; Khalti uses integers in paisa)

4. **Idempotency**:
   - Ensure `purchase_order_id` / `transaction_uuid` are truly unique
   - Gracefully handle duplicate initiation attempts (return existing pidx/payload if possible)

5. **Timeout handling**:
   - Khalti has a 60-minute default expiry; eSewa may have its own expiry
   - Always check `expires_at` for Khalti; don't assume fixed expiry

### Error Response Format

All tools should return errors in this format for consistency:

```json
{
  "error": true,
  "error_code": "ESEWA_NOT_CONFIGURED" | "KHALTI_API_UNREACHABLE" | etc.,
  "message": "Human-readable error message",
  "details": "Optional additional context or suggestion"
}
```

Regular (non-error) responses should have `error: false` or omit the `error` field entirely.

### Zod Schema Export

Export all schemas as separate constants for reusability:

```typescript
export const esewaInitiateSchema = z.object({ /* ... */ });
export const esewaVerifySchema = z.object({ /* ... */ });
export const esewaStatusSchema = z.object({ /* ... */ });

export const khaltiInitiateSchema = z.object({ /* ... */ });
export const khaltiLookupSchema = z.object({ /* ... */ });
export const khaltiVerifySchema = z.object({ /* ... */ });
```

### Environment Variable Validation

On server startup, validate all required environment variables:

```typescript
const requiredEnvVars = [
  'ESEWA_ENVIRONMENT',
  'ESEWA_SECRET_KEY',
  'ESEWA_PRODUCT_CODE',
  'KHALTI_ENVIRONMENT',
  'KHALTI_SECRET_KEY',
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(`Missing required environment variable: ${envVar}`);
    process.exit(1);
  }
}
```

### Logging Recommendations

- Log tool invocations with tool name, input UUIDs/pidxs, environment (sandbox/production)
- Log API call results with status code, response time
- Log errors with error code, timestamp, retriable status
- Never log full payloads, signatures, or secret keys
- Example: `[ESEWA] verify_payment: txn=order-123, status=COMPLETE, verified=true`

---

## Summary Table

| Tool | Gateway | Purpose | Auth | Returns | Idempotent |
|------|---------|---------|------|---------|-----------|
| `esewa_initiate_payment` | eSewa | Generate signed form payload | Env var | Form params + signature | No |
| `esewa_verify_payment` | eSewa | Check if payment completed | Env var | Verified boolean + status | Yes |
| `esewa_get_transaction_status` | eSewa | Get full transaction details | Env var | Status object | Yes |
| `khalti_initiate_payment` | Khalti | Start payment session | Env var + Key header | pidx + redirect URL | No |
| `khalti_lookup_payment` | Khalti | Check payment status | Env var + Key header | Full status object | Yes |
| `khalti_verify_payment` | Khalti | Verify payment is safe to fulfill | Env var + Key header | Verified boolean | Yes |

---

## Example MCP Tool Registration (TypeScript)

```typescript
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const server = new McpServer({
  name: 'payment-gateways',
  version: '1.0.0',
});

// eSewa: Initiate Payment
server.registerTool(
  'esewa_initiate_payment',
  {
    description: 'Generate a signed eSewa ePay v2 form payload with HMAC-SHA256 signature for redirect-based payment initiation',
    inputSchema: esewaInitiateSchema,
  },
  async (args) => {
    // Implementation: generate signed payload
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            amount: args.amount.toString(),
            // ... other fields
            signature: computedSignature,
          }),
        },
      ],
    };
  }
);

// Khalti: Initiate Payment
server.registerTool(
  'khalti_initiate_payment',
  {
    description: 'Initiate a Khalti payment and retrieve the redirect URL for customer checkout',
    inputSchema: khaltiInitiateSchema,
  },
  async (args) => {
    // Implementation: POST to Khalti API, return pidx + URL
    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            pidx: response.pidx,
            payment_url: response.payment_url,
            expires_at: response.expires_at,
          }),
        },
      ],
    };
  }
);

// ... additional tool registrations
```
