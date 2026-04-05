# Community Posts for esewa-khalti-mcp

## Post 1: dev.to / Medium (Technical Audience)

**Title:** I built the first eSewa and Khalti MCP servers — here's how

**Content:**

The Model Context Protocol (MCP) lets Claude AI interact with external tools and APIs. I just shipped the first MCP servers for Nepal's two biggest payment gateways: eSewa and Khalti.

### Why this matters

Nepal's digital payment landscape is booming. eSewa has over 8 million users and dominates the market, while Khalti is the second-largest payment gateway. But until now, there was no way for Claude to interact with these systems programmatically. If you're building an AI-powered app that needs to process payments in Nepal, you were stuck writing custom integrations.

### What these servers do

**esewa-mcp** exposes three tools:
- `esewa_initiate_payment` – Start a transaction
- `esewa_verify_payment` – Confirm a payment succeeded
- `esewa_get_transaction_status` – Check payment status anytime

**khalti-mcp** exposes three tools:
- `khalti_initiate_payment` – Create a payment request
- `khalti_lookup_payment` – Retrieve payment details
- `khalti_verify_payment` – Verify transaction completion

Both work directly with the official APIs and sandbox environments for safe testing.

### The interesting technical challenge: eSewa's HMAC signature

Here's where it got tricky. eSewa uses HMAC-SHA256 signatures to authorize requests, but the fields **must be signed in exact order**: `total_amount,transaction_uuid,product_code`. Sign them out of order and the payment fails silently. This tight coupling between field order and cryptography meant I had to be surgical about how the signature is computed. Any deviation — even a typo in field names — breaks the whole flow.

### Getting started

Install either server with a single command:

```bash
npx -y esewa-mcp
npx -y khalti-mcp
```

That's it. Claude can now initiate, verify, and track payments through these gateways.

### A testing tip

Both eSewa and Khalti provide sandbox environments. Always test here first. I built these servers to use the sandbox by default, so you can develop without touching real money.

### What's next

These are production-ready, but the ecosystem is just beginning. If you're building AI-powered commerce for Nepal, reach out. I'd love to hear what you build.

**GitHub:** [GITHUB_URL]

---

## Post 2: Reddit r/Nepal or r/nepaldev (Community Audience)

**Title:** I built a thing that lets Claude AI talk to eSewa and Khalti

**Content:**

Hey folks — I just open-sourced two small tools that let Claude AI integrate with eSewa and Khalti directly. If you're building an AI app that needs to process payments in Nepal, this is useful.

**What it does:** You can now ask Claude to initiate a payment, check if it went through, or look up transaction details. Works with both eSewa and Khalti, and both sandbox and live environments.

**Install:**
```bash
npx -y esewa-mcp
npx -y khalti-mcp
```

That's literally all you need to do. Claude will automatically have access to the payment tools.

**Why it matters:** Before this, AI-powered apps in Nepal couldn't talk to these payment gateways. Now they can. Useful for AI assistants, chatbots, or anything that handles transactions.

It's free, open-source, and works in the sandbox for testing. Check it out if you're curious.

**GitHub:** [GITHUB_URL]

---

## Post 3: MCP Registry Submission Text

### esewa-mcp

**One-line description:** MCP server for eSewa, Nepal's largest digital wallet (8M+ users).

**What it does:** Enables Claude to initiate payments, verify transactions, and check payment status using eSewa's official API. Includes sandbox support for testing.

**Tools exposed:**
- `esewa_initiate_payment` – Start an eSewa payment
- `esewa_verify_payment` – Confirm payment completion
- `esewa_get_transaction_status` – Check transaction status

**Install:** `npx -y esewa-mcp`

**GitHub:** [GITHUB_URL]

---

### khalti-mcp

**One-line description:** MCP server for Khalti, Nepal's second-largest payment gateway.

**What it does:** Enables Claude to create payment requests, retrieve payment details, and verify transactions using Khalti's official API. Includes sandbox support for testing.

**Tools exposed:**
- `khalti_initiate_payment` – Create a Khalti payment request
- `khalti_lookup_payment` – Retrieve payment information
- `khalti_verify_payment` – Verify payment completion

**Install:** `npx -y khalti-mcp`

**GitHub:** [GITHUB_URL]
