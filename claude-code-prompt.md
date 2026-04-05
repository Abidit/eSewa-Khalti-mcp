# eSewa & Khalti MCP Implementation Prompt

You are building a complete Model Context Protocol (MCP) monorepo with two payment gateway integrations: eSewa and Khalti. This prompt provides all the architectural details, configuration files, tool schemas, and test cases needed to implement the entire project from scratch.

## CRITICAL: Read These Files First

Before writing any code, read these reference documents in your project directory:

1. **esewa-api-research.md** - eSewa sandbox API endpoint details, signature verification
2. **khalti-api-research.md** - Khalti API endpoints, response formats, authentication
3. **mcp-sdk-research.md** - Model Context Protocol SDK usage and server setup
4. **tool-schema.md** - Complete tool definitions with Zod input schemas and output specifications
5. **config-files.md** - Exact configuration file contents (package.json, tsconfig.json, README.md)
6. **test-plan.md** - Test cases to validate both servers against sandbox APIs

---

## Project Overview

You are creating an MCP monorepo with:

- A **Khalti MCP Server** (`packages/khalti-mcp/`) - Khalti payment gateway integration
- An **eSewa MCP Server** (`packages/esewa-mcp/`) - eSewa payment gateway integration
- Both servers will be published to npm and integrated with Claude Code

Each server exposes payment tools that Claude can use to:
- Initiate payments
- Verify payment completion
- Look up transaction status

---

## Monorepo Structure

Create this exact directory structure:

```
esewa-khalti-mcp/
├── package.json (root workspace config)
├── README.md
├── packages/
│   ├── khalti-mcp/
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   ├── README.md
│   │   └── src/
│   │       └── index.ts
│   └── esewa-mcp/
│       ├── package.json
│       ├── tsconfig.json
│       ├── README.md
│       └── src/
│           └── index.ts
```

---

## Implementation Strategy

Follow this **exact order**:

### Step 1: Scaffold the Monorepo

1. Create root `package.json` using config from config-files.md
2. Create root `README.md` using config from config-files.md
3. Create both package directories with their config files (package.json, tsconfig.json, README.md)
   - Use **EXACT** contents from config-files.md—do not invent your own
4. Run `npm install` at root to set up workspaces

### Step 2: Implement Khalti MCP (Simpler—Direct API)

Khalti is simpler because it uses direct HTTP API calls (no signatures). Implement it first.

1. **Read tool-schema.md section "Khalti Tools"** to understand:
   - `khalti_initiate_payment` - Start a payment session, return pidx and redirect URL
   - `khalti_lookup_payment` - Look up payment status by pidx
   - `khalti_verify_payment` - Verify payment is completed and safe to fulfill

2. **Implement `packages/khalti-mcp/src/index.ts`**:
   - Add shebang `#!/usr/bin/env node` at the very top
   - Import MCP SDK: `import { McpServer, StdioServerTransport } from '@modelcontextprotocol/server'`
   - Import Zod: `import { z } from 'zod'`
   - Read environment variables: `KHALTI_SECRET_KEY`, `KHALTI_ENVIRONMENT` (sandbox or production)
   - Validate env vars on startup; exit if missing with clear error message
   - Define Zod schemas for each tool's input (from tool-schema.md)
   - Implement three tool handlers:
     - `khalti_initiate_payment(args)` - POST to Khalti API endpoint, return {content: [{type: 'text', text: JSON.stringify(response)}]}
     - `khalti_lookup_payment(args)` - POST to Khalti /api/v2/epayment/lookup/, return status object
     - `khalti_verify_payment(args)` - Call khalti_lookup_payment internally, add verification logic
   - Register each tool with MCP: `server.registerTool(name, {description, inputSchema}, handler)`
   - Use Node.js built-in `fetch` for HTTP calls (no axios)
   - Return errors in format: `{content: [{type: 'text', text: JSON.stringify({error: true, error_code: 'CODE', message: '...', details: '...'})}], isError: true}`
   - Set up MCP transport: `const transport = new StdioServerTransport(); await server.connect(transport);`

3. **Build and test Khalti**:
   ```bash
   cd packages/khalti-mcp
   npm install
   npm run build
   ```
   - Fix any TypeScript compilation errors
   - Verify dist/index.js has correct shebang and is executable

### Step 3: Implement eSewa MCP (More Complex—Signature-Based)

eSewa is more complex because it uses HMAC-SHA256 signatures. The key differences:

- **eSewa initiation is form-based, not API-based**: `esewa_initiate_payment` returns a signed payload object (form fields), NOT an API response
- **HMAC signature is critical**: Fields must be signed in EXACT order `total_amount,transaction_uuid,product_code` with NO spaces
- The message to sign is the comma-separated VALUES (e.g., `"117.50,order-123,EPAYTEST"`), not the field names

1. **Read tool-schema.md section "eSewa Tools"** to understand:
   - `esewa_initiate_payment` - Generate signed form payload (no API call)
   - `esewa_verify_payment` - Query status API and verify signature
   - `esewa_get_transaction_status` - Get full transaction details with signature validation

2. **Implement `packages/esewa-mcp/src/index.ts`**:
   - Add shebang `#!/usr/bin/env node` at the very top
   - Import MCP SDK and Zod (same as Khalti)
   - Import Node.js crypto: `import { createHmac } from 'crypto'`
   - Read environment variables: `ESEWA_SECRET_KEY`, `ESEWA_PRODUCT_CODE`, `ESEWA_ENVIRONMENT`
   - Define Zod schemas for each tool (from tool-schema.md)
   - Implement helper function for HMAC-SHA256 signature:
     ```typescript
     function computeSignature(message: string, secretKey: string): string {
       return createHmac('sha256', secretKey)
         .update(message)
         .digest('base64');
     }
     ```
   - Implement three tool handlers:
     - `esewa_initiate_payment(args)` - Calculate total_amount, generate signature with message `"${total_amount},${transaction_uuid},${product_code}"`, return form payload object
     - `esewa_verify_payment(args)` - Fetch status from eSewa API, verify response signature, return verified boolean
     - `esewa_get_transaction_status(args)` - Similar to verify_payment but return full transaction object
   - Use Node.js built-in `fetch` for HTTP calls
   - Return errors in same format as Khalti
   - Register tools with MCP

3. **Critical Implementation Details**:
   - Signature message: ONLY `total_amount,transaction_uuid,product_code` (no other fields)
   - Message uses VALUES only, in that EXACT order
   - Use `crypto.createHmac('sha256', secretKey).update(message).digest('base64')` (Node.js built-in, NOT crypto-js)
   - eSewa returns form endpoints, not direct API responses for initiation
   - Always verify returned signatures using the same HMAC method

4. **Build and test eSewa**:
   ```bash
   cd packages/esewa-mcp
   npm install
   npm run build
   ```
   - Fix any TypeScript compilation errors

---

## Critical Implementation Warnings

### eSewa Signature Generation

**CRITICAL**: The signature must be computed correctly or payments will fail.

- Message format: `"${total_amount},${transaction_uuid},${product_code}"`
  - Example: `"117.50,order-123,EPAYTEST"`
- Use Node.js built-in: `createHmac('sha256', secretKey).update(message).digest('base64')`
- Do NOT use crypto-js or other libraries
- The `signed_field_names` field should always be: `"total_amount,transaction_uuid,product_code"`

### eSewa Initiation is NOT an API Call

- `esewa_initiate_payment` generates a signed payload object for form submission
- It does NOT make an HTTP request to eSewa
- It returns all form fields (amount, transaction_uuid, product_code, signature, etc.) as JSON
- The caller (Claude or a web application) must POST this payload to eSewa's form endpoint

### Khalti Amounts are in PAISA

- Khalti amounts are always integers in PAISA (1 NPR = 100 paisa)
- Minimum amount: 1000 paisa (approximately NPR 10)
- The tool should accept amounts in paisa and convert internally if needed
- In output, include both paisa and NPR for clarity

### Tool Registration with MCP SDK

- Use the syntax: `server.registerTool(name, {description, inputSchema}, handler)`
- Do NOT use `server.tool()` (incorrect method)
- Import from: `@modelcontextprotocol/server`

---

## Testing Strategy

Run these tests AFTER implementation. All tests must pass before moving on.

### Khalti Tests (Run First)

From test-plan.md, run these test cases:

1. **K-01: Successful Payment Initiation**
   - Input: order ID, amount 50000 paisa, customer info
   - Expected: pidx + payment_url returned
   - Verify: pidx is non-empty, URL points to dev.khalti.com

2. **K-02: Invalid Secret Key**
   - Setup: Use wrong KHALTI_SECRET_KEY
   - Expected: 401 Unauthorized error
   - Verify: Clear authentication error message

3. **K-03: Amount Zero**
   - Input: amount = 0
   - Expected: 400 Bad Request
   - Verify: Error message references amount validation

4. **K-04: Missing Required Field**
   - Input: Omit purchase_order_id
   - Expected: 400 Bad Request
   - Verify: Error identifies missing field

5. **K-05: Lookup Valid Payment**
   - Input: pidx from K-01
   - Expected: status object with transaction details
   - Verify: pidx matches, status is valid

6. **K-06: Lookup Invalid PIDX**
   - Input: pidx = "invalid-9999"
   - Expected: 404 Not Found or 400 Bad Request
   - Verify: Error message references lookup failure

### eSewa Tests (Run Second)

From test-plan.md, run these test cases:

1. **E-01: Successful Payment Initiation**
   - Input: amount 1000, transaction_uuid, product code EPAYTEST
   - Expected: Form payload object with all fields + signature
   - Verify: Signature field is non-empty, all fields present

2. **E-02: Signature Verification**
   - Input: amount 100, transaction_uuid "test-txn-001", product_code "EPAYTEST"
   - Expected: Signature that matches HMAC-SHA256 calculation
   - Verify:
     - Message: "100,test-txn-001,EPAYTEST"
     - Secret: "8gBm/:&EnhH.1/q"
     - Calculate HMAC-SHA256 independently and compare
     - They must match EXACTLY

3. **E-03: Wrong Secret Key**
   - Setup: Use wrong ESEWA_SECRET_KEY when generating signature
   - Expected: Generated signature will NOT match correct signature
   - Verify: If you send to eSewa sandbox, it rejects the signature

4. **E-04: Verify Valid Transaction**
   - Input: transaction_uuid and amount from E-01
   - Expected: Status object with transaction details
   - Verify: Status is one of valid values (COMPLETE, PENDING, NOT_FOUND, etc.)

5. **E-05: Verify Invalid Transaction UUID**
   - Input: transaction_uuid = "nonexistent-uuid-9999"
   - Expected: Response with status = "NOT_FOUND"
   - Verify: HTTP 200 (eSewa always returns 200), but status field indicates not found

### Build and Run All Tests

For each MCP server:

```bash
# Build
npm run build

# Fix any TypeScript errors
# Verify dist/index.js exists and has shebang

# Test against sandbox (requires environment variables set)
# For Khalti: KHALTI_SECRET_KEY=<your-key>
# For eSewa: ESEWA_SECRET_KEY=8gBm/:&EnhH.1/q ESEWA_PRODUCT_CODE=EPAYTEST
```

---

## Environment Variables

Set these in your development environment:

```bash
# eSewa (use sandbox values for testing)
export ESEWA_ENVIRONMENT=sandbox
export ESEWA_SECRET_KEY=8gBm/:&EnhH.1/q
export ESEWA_PRODUCT_CODE=EPAYTEST

# Khalti (get your own keys from test-admin.khalti.com)
export KHALTI_ENVIRONMENT=sandbox
export KHALTI_SECRET_KEY=<your-khalti-test-key>
```

---

## API Endpoints Reference

### eSewa Sandbox

- **Form endpoint**: `https://rc-epay.esewa.com.np/api/epay/main/v2/form`
- **Status endpoint**: `https://rc.esewa.com.np/api/epay/transaction/status/`
- **Test Product Code**: `EPAYTEST`
- **Test Secret Key**: `8gBm/:&EnhH.1/q`

### Khalti Sandbox

- **Base URL**: `https://dev.khalti.com/api/v2/`
- **Initiate endpoint**: `POST /epayment/initiate/`
- **Lookup endpoint**: `POST /epayment/lookup/`
- **Auth header**: `Authorization: Key <KHALTI_SECRET_KEY>`

---

## Final Validation Checklist

Before considering the project complete:

- [ ] Root `package.json` created from config-files.md
- [ ] Root `README.md` created from config-files.md
- [ ] Both package directories exist with correct structure
- [ ] Khalti MCP src/index.ts implemented with all three tools
- [ ] eSewa MCP src/index.ts implemented with all three tools
- [ ] Both packages build successfully: `npm run build`
- [ ] Both packages have shebang and executable dist/index.js
- [ ] TypeScript compilation has zero errors
- [ ] All environment variables validated on server startup
- [ ] All test cases from test-plan.md execute successfully
- [ ] Khalti tests K-01 through K-06 pass
- [ ] eSewa tests E-01 through E-05 pass
- [ ] Signature verification for E-02 passes (HMAC matches)
- [ ] Error handling returns proper {content, isError} format

---

## Output on Completion

When all tests pass, output the exact npm publish commands:

```bash
cd packages/khalti-mcp && npm publish
cd packages/esewa-mcp && npm publish
```

Then document:
1. Published package names and versions
2. npm registry URLs
3. Installation instructions for Claude Code

---

## Summary

This prompt provides everything needed to build a production-ready MCP monorepo with eSewa and Khalti payment gateways. The key steps are:

1. Read the reference documents first
2. Create the monorepo structure exactly as specified
3. Implement Khalti MCP (simpler, direct API)
4. Implement eSewa MCP (complex, signature-based)
5. Build and test both servers thoroughly
6. Publish to npm

All configuration files are provided exactly in config-files.md—do not invent your own. All tool schemas are provided exactly in tool-schema.md—implement each field as specified. All test cases are provided in test-plan.md—run them all and fix any failures before proceeding.
