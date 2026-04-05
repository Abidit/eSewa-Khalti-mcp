# Test Plan: eSewa and Khalti MCP Servers

## Overview
This test plan verifies both MCP servers (eSewa and Khalti payment gateways) against their respective sandbox environments. Each test case includes input values, expected outputs, and verification methods.

---

## Test Environment Setup

### eSewa Sandbox Configuration
- **API Base URL**: https://rc-epay.esewa.com.np/api/epay/main/v2/form
- **Status Check URL**: https://rc.esewa.com.np/api/epay/transaction/status/
- **Product Code**: EPAYTEST
- **Secret Key**: `8gBm/:&EnhH.1/q`
- **Test eSewa IDs**: 9806800001, 9806800002, 9806800003, 9806800004, 9806800005
- **HMAC Algorithm**: SHA256 with Base64 encoding
- **Signature Message Format**: `total_amount,transaction_uuid,product_code`

### Khalti Sandbox Configuration
- **API Base URL**: https://dev.khalti.com/api/v2/
- **Merchant Signup**: https://test-admin.khalti.com/#/join/merchant
- **Test Khalti IDs**: 9800000000, 9800000001, 9800000002, 9800000003, 9800000004, 9800000005
- **Test MPIN**: 1111
- **Test OTP**: 987654
- **Amount Unit**: Paisa (1000 paisa = NPR 10)
- **Minimum Amount**: 1000 paisa (NPR 10)

---

## Khalti MCP Server Tests

### K-01: Successful Payment Initiation

**Test ID**: K-01
**Tool Being Tested**: `khalti_initiate_payment`
**Category**: Happy Path

**Input Values**:
```
{
  "return_url": "https://example.com/callback",
  "website_url": "https://example.com",
  "amount": 50000,
  "purchase_order_id": "order-2026-04-05-001",
  "purchase_order_name": "Test Purchase Order",
  "customer_email": "test@example.com",
  "customer_phone": "9800000000"
}
```

**Expected Output**:
- HTTP Status: 200
- Response contains:
  - `pidx`: string (payment identifier, unique transaction ID)
  - `payment_url`: string (URL starting with https://dev.khalti.com/pay/)
  - `expires_at`: timestamp
  - `expires_in`: integer (seconds until expiration)
  - `merchant_name`: string
  - Other transaction metadata

**How to Verify**:
1. Check response contains all required fields
2. Verify `pidx` is a non-empty string and unique across calls
3. Verify `payment_url` is a valid HTTPS URL pointing to khalti.com
4. Verify `expires_at` is a valid future timestamp
5. Verify `expires_in` is positive integer representing seconds

**Failure Indicators**:
- Missing `pidx` or `payment_url` fields
- `pidx` is null, empty, or malformed
- `payment_url` does not start with https://dev.khalti.com
- Status code other than 200
- Error message in response

---

### K-02: Invalid Secret Key

**Test ID**: K-02
**Tool Being Tested**: `khalti_initiate_payment`
**Category**: Error Handling - Authentication

**Input Values**:
```
{
  "return_url": "https://example.com/callback",
  "website_url": "https://example.com",
  "amount": 25000,
  "purchase_order_id": "order-2026-04-05-002",
  "purchase_order_name": "Invalid Key Test",
  "customer_email": "test@example.com",
  "customer_phone": "9800000000"
}
```
**Note**: Simulate using wrong secret key in MCP server configuration

**Expected Output**:
- HTTP Status: 401 or 403
- Error response with:
  - `error` or `detail` field describing authentication failure
  - Message similar to "Invalid credentials" or "Unauthorized"

**How to Verify**:
1. Check HTTP status is 401 (Unauthorized) or 403 (Forbidden)
2. Response contains error message referencing authentication
3. No `pidx` or `payment_url` in response
4. Logs show authentication failure

**Failure Indicators**:
- Status 200 (should fail but succeeds)
- Missing error message
- Generic error unrelated to authentication

---

### K-03: Amount Zero

**Test ID**: K-03
**Tool Being Tested**: `khalti_initiate_payment`
**Category**: Input Validation

**Input Values**:
```
{
  "return_url": "https://example.com/callback",
  "website_url": "https://example.com",
  "amount": 0,
  "purchase_order_id": "order-2026-04-05-003",
  "purchase_order_name": "Zero Amount Test",
  "customer_email": "test@example.com",
  "customer_phone": "9800000000"
}
```

**Expected Output**:
- HTTP Status: 400 (Bad Request)
- Error response with validation message
- Example: "Amount must be greater than 0" or "Minimum amount is 1000 paisa"

**How to Verify**:
1. Check HTTP status is 400
2. Error message references amount validation
3. No `pidx` returned
4. Clear indication of validation failure

**Failure Indicators**:
- Status 200 (accepts zero amount)
- Status 500 (server error instead of validation error)
- No error message provided

---

### K-04: Missing Required Field (purchase_order_id)

**Test ID**: K-04
**Tool Being Tested**: `khalti_initiate_payment`
**Category**: Input Validation

**Input Values**:
```
{
  "return_url": "https://example.com/callback",
  "website_url": "https://example.com",
  "amount": 30000,
  "purchase_order_name": "Missing Order ID Test",
  "customer_email": "test@example.com",
  "customer_phone": "9800000000"
}
```
**Note**: Omit `purchase_order_id` field entirely

**Expected Output**:
- HTTP Status: 400 (Bad Request)
- Error response with field validation message
- Example: "purchase_order_id is required" or similar

**How to Verify**:
1. Check HTTP status is 400
2. Error message references missing field name
3. No `pidx` returned
4. Error clearly identifies which field is missing

**Failure Indicators**:
- Status 200 (accepts incomplete payload)
- Vague error message not identifying the field
- Status 500

---

### K-05: Lookup Transaction with Valid PIDX

**Test ID**: K-05
**Tool Being Tested**: `khalti_lookup_transaction`
**Category**: Happy Path

**Prerequisites**:
- Complete test K-01 first to obtain a valid PIDX
- Or use a PIDX from a previously initiated payment

**Input Values**:
```
{
  "pidx": "<pidx_from_K-01>"
}
```
**Example PIDX**: "TransaxId1234567890ABC" (use actual PIDX from K-01)

**Expected Output**:
- HTTP Status: 200
- Response contains:
  - `pidx`: string (matches input)
  - `status`: string (one of: "Completed", "Pending", "Initiated", "User canceled", "Refunded", "Partially Refunded", "Expired", "Failed")
  - `total_amount`: integer
  - `transaction_id`: string (Khalti's transaction ID if completed)
  - `created_on`: timestamp
  - `merchant_name`: string

**How to Verify**:
1. Response status is 200
2. `pidx` in response matches input PIDX
3. `status` field is present and valid (one of expected statuses)
4. `total_amount` matches what was initiated
5. Response structure is consistent

**Failure Indicators**:
- Status code not 200
- Missing `status` field
- Invalid status value not in expected list
- `pidx` mismatch with input

---

### K-06: Lookup Transaction with Invalid PIDX

**Test ID**: K-06
**Tool Being Tested**: `khalti_lookup_transaction`
**Category**: Error Handling - Not Found

**Input Values**:
```
{
  "pidx": "invalid-pidx-9999999999"
}
```

**Expected Output**:
- HTTP Status: 404 (Not Found) or 400 (Bad Request)
- Error response with message similar to:
  - "Transaction not found"
  - "Invalid PIDX"
  - "No payment found for this PIDX"

**How to Verify**:
1. Check HTTP status is 404 or 400
2. Response contains error message
3. No valid transaction data returned
4. Error clearly indicates lookup failure

**Failure Indicators**:
- Status 200 (should not find transaction)
- Returns valid transaction data for fake PIDX
- Status 500 instead of client error

---

### K-07: Verify Payment with Completed Status

**Test ID**: K-07
**Tool Being Tested**: `khalti_verify_payment`
**Category**: Happy Path - Payment Verification

**Input Values**:
```
{
  "pidx": "<pidx_from_successful_transaction>",
  "transaction_id": "<khalti_transaction_id>"
}
```

**Setup**:
- Use PIDX from a transaction that completed payment in sandbox
- Transaction status should be "Completed"

**Expected Output**:
- HTTP Status: 200
- Response contains:
  - `verified`: true (boolean)
  - `pidx`: string
  - `transaction_id`: string
  - `status`: "Completed"
  - `amount`: integer
  - Message: "Payment verified successfully"

**How to Verify**:
1. Check `verified` field is `true`
2. Status code is 200
3. Response confirms transaction is in "Completed" state
4. All transaction details match original initiation

**Failure Indicators**:
- `verified` is false or null
- Status code not 200
- Returns error instead of verification result

---

### K-08: Verify Payment with Pending Status

**Test ID**: K-08
**Tool Being Tested**: `khalti_verify_payment`
**Category**: Payment Status Handling

**Input Values**:
```
{
  "pidx": "<pidx_from_pending_transaction>",
  "transaction_id": "<khalti_transaction_id>"
}
```

**Setup**:
- Use PIDX from a transaction initiated but not yet completed
- Transaction status should be "Pending" or "Initiated"

**Expected Output**:
- HTTP Status: 200
- Response contains:
  - `verified`: false (boolean)
  - `pidx`: string
  - `status`: "Pending" or "Initiated"
  - `reason`: string explaining why verification failed
  - Example reason: "Payment is still pending. Customer has not completed the transaction."

**How to Verify**:
1. Check `verified` field is `false`
2. Status code is 200
3. `reason` field explains the pending state
4. Response is valid JSON with all fields
5. No error in actual response (HTTP 200, not error status)

**Failure Indicators**:
- `verified` is true (should be false for pending)
- Missing `reason` field
- Status code not 200
- Returns error instead of pending status

---

## eSewa MCP Server Tests

### E-01: Successful Payment Initiation

**Test ID**: E-01
**Tool Being Tested**: `esewa_initiate_payment`
**Category**: Happy Path

**Input Values**:
```
{
  "amount": 1000,
  "transaction_uuid": "test-esewa-2026-04-05-001",
  "product_code": "EPAYTEST",
  "product_name": "Test Product",
  "product_description": "Test payment initiation",
  "customer_name": "Test Customer",
  "customer_email": "test@example.com",
  "customer_phone": "9806800001"
}
```

**Expected Output**:
- Response is a form payload object containing:
  - `amount`: "1000"
  - `transaction_uuid`: "test-esewa-2026-04-05-001"
  - `product_code`: "EPAYTEST"
  - `product_name`: "Test Product"
  - `product_description`: "Test payment initiation"
  - `tax_amount`: "0"
  - `total_amount`: "1000"
  - `merchant_code`: (from config)
  - `success_url`: (from config)
  - `failure_url`: (from config)
  - `signed_field_names`: "product_code,product_name,total_amount,transaction_uuid,customer_name,customer_email,customer_phone"
  - `signature`: (HMAC-SHA256 base64 encoded)

**How to Verify**:
1. All required fields are present
2. Amount values are correct
3. Signature field is non-empty
4. Signature can be validated using secret key
5. Field values match inputs
6. No API call made (only generates payload)

**Failure Indicators**:
- Missing required fields
- Signature is empty or null
- Amount mismatch
- Invalid JSON structure

---

### E-02: Signature Generation Verification

**Test ID**: E-02
**Tool Being Tested**: `esewa_initiate_payment` (signature generation)
**Category**: Cryptographic Validation

**Input Values**:
```
{
  "amount": 100,
  "transaction_uuid": "test-txn-001",
  "product_code": "EPAYTEST",
  "product_name": "Test Sig",
  "product_description": "Signature test",
  "customer_name": "Test",
  "customer_email": "test@test.com",
  "customer_phone": "9806800001"
}
```

**Known Values for Validation**:
- **Message to Sign**: "100,test-txn-001,EPAYTEST"
- **Secret Key**: `8gBm/:&EnhH.1/q`
- **Expected Signature** (Base64-encoded HMAC-SHA256):
  - Calculate: HMAC-SHA256("100,test-txn-001,EPAYTEST", "8gBm/:&EnhH.1/q")
  - Expected: `bVAvKBTMdvKZXKVqmXJvW3lO/7LLk3gJ4XJ5r8R9vM0=` (this is example; compute actual)

**How to Verify**:
1. Extract signature from response
2. Recalculate HMAC-SHA256 with message and key
3. Compare generated signature with response signature (Base64)
4. Both values should match exactly
5. Signature validates using standard HMAC-SHA256 library

**Verification Steps**:
```
# Python verification example:
import hmac
import hashlib
import base64

message = "100,test-txn-001,EPAYTEST"
secret_key = "8gBm/:&EnhH.1/q"

signature = base64.b64encode(
    hmac.new(
        secret_key.encode(),
        message.encode(),
        hashlib.sha256
    ).digest()
).decode()

# Compare with signature from response
assert response['signature'] == signature
```

**Failure Indicators**:
- Signature mismatch
- Signature is empty
- Signature cannot be decoded from Base64
- Algorithm mismatch (e.g., MD5 instead of SHA256)

---

### E-03: Wrong Secret Key Detection

**Test ID**: E-03
**Tool Being Tested**: `esewa_initiate_payment` (signature generation)
**Category**: Error Handling - Invalid Secret

**Input Values**:
```
{
  "amount": 500,
  "transaction_uuid": "test-esewa-2026-04-05-003",
  "product_code": "EPAYTEST",
  "product_name": "Wrong Key Test",
  "product_description": "Test wrong secret key",
  "customer_name": "Test Customer",
  "customer_email": "test@example.com",
  "customer_phone": "9806800002"
}
```

**Setup**:
- Configure MCP server with wrong secret key (e.g., `wrongkey123`)
- Or manually verify signature against wrong key

**Expected Output**:
- Signature generated with wrong key will NOT match signature generated with correct key
- When verified against correct key with sandbox, it will fail

**How to Verify**:
1. Generate payload with wrong secret key
2. Extract signature from payload
3. Recalculate signature using CORRECT key ("8gBm/:&EnhH.1/q")
4. Compare signatures - they should NOT match
5. Send payload to eSewa API - should receive signature validation error

**Expected Failure Message from eSewa API**:
- HTTP 400 or similar
- Message: "Signature verification failed" or "Invalid signature"

**Failure Indicators**:
- Signatures match (wrong key used everywhere)
- eSewa accepts invalid signature
- No validation performed

---

### E-04: Verify Valid Transaction Status

**Test ID**: E-04
**Tool Being Tested**: `esewa_verify_transaction`
**Category**: Happy Path - Transaction Verification

**Input Values**:
```
{
  "product_code": "EPAYTEST",
  "total_amount": "1000",
  "transaction_uuid": "test-esewa-2026-04-05-001"
}
```

**Prerequisites**:
- Must have a valid transaction UUID from sandbox
- Amount must match amount used in initiation

**Expected Output**:
- HTTP Status: 200
- Response contains transaction details:
  - `transaction_code`: string (eSewa internal ID)
  - `status`: "COMPLETE" (or valid status from list)
  - `total_amount`: "1000"
  - `transaction_uuid`: "test-esewa-2026-04-05-001"
  - `product_code`: "EPAYTEST"
  - `signed_field_names`: string
  - `signature`: string
  - `ref_id`: string (reference ID from eSewa)

**How to Verify**:
1. Status code is 200
2. Response contains all transaction fields
3. Status is one of valid values: PENDING, COMPLETE, FULL_REFUND, PARTIAL_REFUND, AMBIGUOUS, NOT_FOUND, CANCELED
4. UUID and amount match inputs
5. All amounts are strings (as per eSewa API)

**Failure Indicators**:
- Status code not 200
- Missing transaction fields
- Status value invalid
- Amount or UUID mismatch

---

### E-05: Verify Invalid Transaction UUID

**Test ID**: E-05
**Tool Being Tested**: `esewa_verify_transaction`
**Category**: Error Handling - Not Found

**Input Values**:
```
{
  "product_code": "EPAYTEST",
  "total_amount": "1000",
  "transaction_uuid": "nonexistent-uuid-9999999"
}
```

**Expected Output**:
- HTTP Status: 200 (eSewa returns 200 but with NOT_FOUND status)
- Response contains:
  - `status`: "NOT_FOUND"
  - `transaction_uuid`: "nonexistent-uuid-9999999"
  - `total_amount`: "1000"
  - Message or indicator that transaction not found

**How to Verify**:
1. Status code is 200 (per eSewa API behavior)
2. Response `status` field is "NOT_FOUND"
3. UUID matches input
4. Clear indication transaction does not exist

**Failure Indicators**:
- Status code is 404 (incorrect - eSewa returns 200)
- Status is "COMPLETE" (should not find transaction)
- Missing status field
- Exception thrown instead of controlled response

---

### E-06: Amount Mismatch Verification

**Test ID**: E-06
**Tool Being Tested**: `esewa_verify_transaction`
**Category**: Data Consistency

**Input Values**:
```
{
  "product_code": "EPAYTEST",
  "total_amount": "5000",
  "transaction_uuid": "test-esewa-2026-04-05-001"
}
```

**Setup**:
- Use transaction UUID from E-01 where actual amount was 1000
- Query with different amount (5000)

**Expected Output**:
- HTTP Status: 200
- Response will likely show:
  - `status`: "AMBIGUOUS" or signature validation failure
  - Or transaction not found (amount mismatch causes lookup failure)

**How to Verify**:
1. Compare response status with actual transaction
2. If amounts don't match, status should indicate mismatch
3. Response does not confirm transaction with wrong amount
4. Signature validation would fail if recalculated

**Failure Indicators**:
- Status shows "COMPLETE" with wrong amount
- System accepts amount mismatch
- No validation of amount consistency

---

### E-07: Get Full Transaction Status Object

**Test ID**: E-07
**Tool Being Tested**: `esewa_verify_transaction`
**Category**: Data Completeness

**Input Values**:
```
{
  "product_code": "EPAYTEST",
  "total_amount": "2500",
  "transaction_uuid": "test-esewa-2026-04-05-007"
}
```

**Expected Output** (Full response object):
```json
{
  "product_code": "EPAYTEST",
  "total_amount": "2500",
  "transaction_uuid": "test-esewa-2026-04-05-007",
  "transaction_code": "EC12345678",
  "status": "COMPLETE",
  "ref_id": "esewa-ref-12345",
  "signed_field_names": "product_code,total_amount,transaction_uuid,transaction_code,status",
  "signature": "base64-encoded-signature-string",
  "created_at": "2026-04-05T10:30:00Z",
  "updated_at": "2026-04-05T10:35:00Z"
}
```

**How to Verify**:
1. All fields listed above are present
2. No fields are null or undefined (except optional ones)
3. Signature can be validated
4. Timestamps are valid ISO format
5. Status is valid eSewa status value
6. Product code and amounts match inputs

**Verification of Returned Fields**:
- `product_code`: Must equal "EPAYTEST"
- `total_amount`: Must equal "2500" (string)
- `transaction_uuid`: Must equal input UUID
- `transaction_code`: Non-empty string from eSewa
- `status`: One of [PENDING, COMPLETE, FULL_REFUND, PARTIAL_REFUND, AMBIGUOUS, NOT_FOUND, CANCELED]
- `signature`: Valid Base64 string
- `ref_id`: Non-empty reference identifier

**Failure Indicators**:
- Missing any critical field
- Fields are null/undefined
- Invalid data types (e.g., number instead of string for amounts)
- Malformed timestamps
- Invalid status value

---

## Test Execution Checklist

### Pre-Test Setup
- [ ] eSewa sandbox credentials configured (Product Code: EPAYTEST, Secret: 8gBm/:&EnhH.1/q)
- [ ] Khalti sandbox credentials configured
- [ ] MCP servers running and accessible
- [ ] Network access to sandbox APIs verified
- [ ] Test data (customer IDs, test amounts) prepared
- [ ] Signature generation library (HMAC-SHA256, Base64) available
- [ ] JSON validation tools ready

### Test Execution
- [ ] Run Khalti tests K-01 through K-08
- [ ] Run eSewa tests E-01 through E-07
- [ ] Document actual outputs for each test
- [ ] Verify signatures for E-02 using multiple hash tools
- [ ] Test error conditions (K-02, K-03, K-04, E-03, E-05, E-06)
- [ ] Validate response structures against expected schemas

### Post-Test Validation
- [ ] All tests passed with expected outputs
- [ ] No unexpected errors or exceptions
- [ ] Signature verification successful
- [ ] Error handling consistent and clear
- [ ] Response times acceptable (< 5 seconds for API calls)
- [ ] No sensitive data (keys, IDs) logged
- [ ] Document any deviations or issues found

---

## Test Data Reference

### eSewa Sandbox Test Data
| Field | Value |
|-------|-------|
| Product Code | EPAYTEST |
| Secret Key | 8gBm/:&EnhH.1/q |
| Test Customer IDs | 9806800001 - 9806800005 |
| API Endpoint (Form) | https://rc-epay.esewa.com.np/api/epay/main/v2/form |
| API Endpoint (Status) | https://rc.esewa.com.np/api/epay/transaction/status/ |

### Khalti Sandbox Test Data
| Field | Value |
|-------|-------|
| Base URL | https://dev.khalti.com/api/v2/ |
| Test Khalti IDs | 9800000000 - 9800000005 |
| Test MPIN | 1111 |
| Test OTP | 987654 |
| Min Amount (paisa) | 1000 (NPR 10) |
| Merchant Signup | https://test-admin.khalti.com/#/join/merchant |

---

## Known Issues and Workarounds

### eSewa
- **Issue**: eSewa returns HTTP 200 even for NOT_FOUND status
- **Workaround**: Always check the `status` field in response, not just HTTP status code
- **Issue**: Amounts in eSewa API are always strings, not numbers
- **Workaround**: Handle all amount fields as strings

### Khalti
- **Issue**: Test MPIN (1111) only works in sandbox, different in production
- **Workaround**: Never use sandbox test data in production
- **Issue**: Khalti OTP (987654) may have rate limits in sandbox
- **Workaround**: Space out OTP-based tests by 10+ seconds

---

## Success Criteria

All tests pass when:
1. ✓ All K-01 through K-08 tests return expected results
2. ✓ All E-01 through E-07 tests return expected results
3. ✓ Signature generation matches expected HMAC-SHA256 values
4. ✓ Error handling returns appropriate HTTP status codes
5. ✓ All response structures contain required fields
6. ✓ No sensitive credentials appear in logs or responses
7. ✓ API communication is encrypted (HTTPS)
8. ✓ Response times are acceptable (< 5 seconds)

---

## Test Report Template

```
Test Run Date: YYYY-MM-DD
MCP Server Version: X.X.X
Sandbox Environment: eSewa + Khalti

| Test ID | Status | Expected | Actual | Notes |
|---------|--------|----------|--------|-------|
| K-01 | PASS/FAIL | pidx returned | [result] | |
| K-02 | PASS/FAIL | 401 error | [result] | |
| ... | ... | ... | ... | |

Summary:
- Total Tests: 15
- Passed: X
- Failed: X
- Blocked: X

Issues Found:
1. [If any]
2. [If any]

Sign-off: _________________________ Date: _________
```
