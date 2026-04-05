# eSewa & Khalti MCP Configuration Files

Complete exact content of all configuration files for the esewa-khalti-mcp monorepo.

---

## Root Configuration Files

### package.json

```json
{
  "name": "esewa-khalti-mcp",
  "private": true,
  "workspaces": [
    "packages/*"
  ],
  "scripts": {
    "build": "npm run build -ws",
    "dev": "npm run dev -ws",
    "prepublishOnly": "npm run build"
  }
}
```

### README.md

```markdown
# eSewa & Khalti MCP Servers

This monorepo contains Model Context Protocol (MCP) servers for integrating eSewa and Khalti payment gateways into Claude.

## What is MCP?

The Model Context Protocol (MCP) is an open standard that enables Claude and other AI models to safely interact with tools, APIs, and data sources. MCP servers allow you to extend Claude's capabilities by exposing custom functionality through a standardized interface.

## What's Included

This monorepo contains two MCP servers for Nepali payment gateways:

- **[Khalti MCP Server](./packages/khalti-mcp)** - Integrate Khalti payment gateway with Claude
- **[eSewa MCP Server](./packages/esewa-mcp)** - Integrate eSewa payment gateway with Claude

## Quick Start

### Using with Claude Desktop

1. Install all packages:
   ```bash
   npm install
   npm run build
   ```

2. Configure in `~/.config/Claude/claude_desktop_config.json`:
   ```json
   {
     "mcpServers": {
       "khalti-mcp": {
         "command": "npx",
         "args": ["-y", "khalti-mcp"],
         "env": {
           "KHALTI_SECRET_KEY": "your-khalti-secret-key",
           "KHALTI_GATEWAY_URL": "https://a.khalti.com/api/v2"
         }
       },
       "esewa-mcp": {
         "command": "npx",
         "args": ["-y", "esewa-mcp"],
         "env": {
           "ESEWA_SECRET_KEY": "your-esewa-secret-key",
           "ESEWA_PRODUCT_CODE": "your-esewa-product-code",
           "ESEWA_GATEWAY_URL": "https://uat.esewa.com.np/api/epay/main/v2/form"
         }
       }
     }
   }
   ```

3. Restart Claude Desktop and start using payment tools in conversations.

### Using with Claude Code

```bash
claude mcp add khalti-mcp -- npx -y khalti-mcp
claude mcp add esewa-mcp -- npx -y esewa-mcp
```

## Development

```bash
# Install dependencies
npm install

# Build all packages
npm run build

# Development mode (watch)
npm run dev
```

## Packages

See individual package READMEs for detailed documentation:
- [Khalti MCP](./packages/khalti-mcp/README.md)
- [eSewa MCP](./packages/esewa-mcp/README.md)
```

---

## Khalti MCP Package Files

### packages/khalti-mcp/package.json

```json
{
  "name": "khalti-mcp",
  "version": "1.0.0",
  "description": "MCP server for Khalti payment gateway (Nepal)",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "khalti-mcp": "./dist/index.js"
  },
  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ],
  "scripts": {
    "build": "tsc && chmod +x dist/index.js",
    "dev": "tsc --watch",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/server": "^1.29.0",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  },
  "keywords": [
    "mcp",
    "model-context-protocol",
    "khalti",
    "payment",
    "nepal",
    "payment-gateway",
    "npx"
  ],
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourusername/esewa-khalti-mcp"
  }
}
```

### packages/khalti-mcp/tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

### packages/khalti-mcp/README.md

```markdown
# Khalti MCP Server

MCP server for integrating Khalti payment gateway with Claude.

## Overview

This MCP server enables Claude to interact with the Khalti payment gateway, one of Nepal's leading digital payment platforms. It provides tools to initiate payments, verify payment status, and look up transaction details.

## What It Does

The Khalti MCP server exposes three tools:

1. **khalti_initiate_payment** - Initiate a new payment request with Khalti
2. **khalti_lookup_payment** - Look up the status of a payment by its pidx
3. **khalti_verify_payment** - Verify if a payment was completed successfully

## Installation

### Using npx (Recommended)

```bash
npx -y khalti-mcp
```

### Manual Installation

```bash
npm install khalti-mcp
```

## Configuration

### Claude Desktop

Add to your `~/.config/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "khalti-mcp": {
      "command": "npx",
      "args": ["-y", "khalti-mcp"],
      "env": {
        "KHALTI_SECRET_KEY": "your-khalti-secret-key",
        "KHALTI_GATEWAY_URL": "https://a.khalti.com/api/v2"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add khalti-mcp -- npx -y khalti-mcp
```

Set environment variables in your Claude Code configuration:
- `KHALTI_SECRET_KEY` - Your Khalti secret key
- `KHALTI_GATEWAY_URL` - Khalti API endpoint (defaults to sandbox: `https://a.khalti.com/api/v2`)

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `KHALTI_SECRET_KEY` | Yes | - | Your Khalti merchant secret key |
| `KHALTI_GATEWAY_URL` | No | `https://a.khalti.com/api/v2` | Khalti API gateway URL (sandbox by default) |

## Usage Examples

Try these prompts with Claude:

1. **Initiate a payment:**
   > "Initiate a Khalti payment of NPR 500 for order #12345"

2. **Look up payment status:**
   > "Look up the status of Khalti payment with pidx abc123"

3. **Verify payment completion:**
   > "Verify if Khalti payment abc123 was completed successfully"

4. **Process subscription payment:**
   > "Start a Khalti payment for a Premium subscription at NPR 1000"

5. **Check customer payment:**
   > "Check if the customer completed the Khalti payment for order SHOP-789"

## Important Notes

- Amounts are specified in NPR (Nepalese Rupees) in the API, but Khalti internally handles amounts in paisa (1 NPR = 100 paisa)
- Always ensure you have valid credentials configured before attempting payment operations
- The sandbox environment is used by default for testing

## License

MIT
```

---

## eSewa MCP Package Files

### packages/esewa-mcp/package.json

```json
{
  "name": "esewa-mcp",
  "version": "1.0.0",
  "description": "MCP server for eSewa payment gateway (Nepal)",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "esewa-mcp": "./dist/index.js"
  },
  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ],
  "scripts": {
    "build": "tsc && chmod +x dist/index.js",
    "dev": "tsc --watch",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/server": "^1.29.0",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  },
  "keywords": [
    "mcp",
    "model-context-protocol",
    "esewa",
    "payment",
    "nepal",
    "digital-wallet",
    "npx"
  ],
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourusername/esewa-khalti-mcp"
  }
}
```

### packages/esewa-mcp/tsconfig.json

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules"]
}
```

### packages/esewa-mcp/README.md

```markdown
# eSewa MCP Server

MCP server for integrating eSewa payment gateway with Claude.

## Overview

This MCP server enables Claude to interact with the eSewa payment gateway, Nepal's largest digital wallet and payment service. It provides tools to initiate payments, verify payment completion, and check transaction status.

## What It Does

The eSewa MCP server exposes three tools:

1. **esewa_initiate_payment** - Generate a signed payment form for eSewa transactions
2. **esewa_verify_payment** - Verify if an eSewa payment was completed successfully
3. **esewa_get_transaction_status** - Check the status of an eSewa transaction

## Installation

### Using npx (Recommended)

```bash
npx -y esewa-mcp
```

### Manual Installation

```bash
npm install esewa-mcp
```

## Configuration

### Claude Desktop

Add to your `~/.config/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "esewa-mcp": {
      "command": "npx",
      "args": ["-y", "esewa-mcp"],
      "env": {
        "ESEWA_SECRET_KEY": "your-esewa-secret-key",
        "ESEWA_PRODUCT_CODE": "your-esewa-product-code",
        "ESEWA_GATEWAY_URL": "https://uat.esewa.com.np/api/epay/main/v2/form"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add esewa-mcp -- npx -y esewa-mcp
```

Set environment variables in your Claude Code configuration:
- `ESEWA_SECRET_KEY` - Your eSewa secret key
- `ESEWA_PRODUCT_CODE` - Your eSewa product code
- `ESEWA_GATEWAY_URL` - eSewa API endpoint (defaults to UAT sandbox)

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `ESEWA_SECRET_KEY` | Yes | - | Your eSewa merchant secret key |
| `ESEWA_PRODUCT_CODE` | Yes | - | Your eSewa product code |
| `ESEWA_GATEWAY_URL` | No | `https://uat.esewa.com.np/api/epay/main/v2/form` | eSewa API gateway URL (UAT by default) |

## Usage Examples

Try these prompts with Claude:

1. **Generate payment form:**
   > "Generate an eSewa payment form for NPR 1500 with transaction ID order-001"

2. **Verify payment:**
   > "Verify the eSewa payment with UUID txn-abc-123 for amount 2000"

3. **Check transaction status:**
   > "Check the status of eSewa transaction txn-abc-123"

4. **Create payment payload:**
   > "Create an eSewa payment payload for a NPR 500 product purchase"

5. **Confirm payment completion:**
   > "Did the eSewa payment for order txn-xyz-789 complete successfully?"

## Important Notes

- eSewa uses a form-based redirect model. The `esewa_initiate_payment` tool returns a signed payload (not a URL) that must be embedded in an HTML form
- The payload includes all necessary authentication parameters and signatures
- Amounts are specified in NPR (Nepalese Rupees)
- The UAT (User Acceptance Testing) environment is used by default for testing
- Always validate transactions on the server side using the verification tool

## License

MIT
```

---

## Summary

This document contains the exact configuration content for all files in the esewa-khalti-mcp monorepo:

**Root files:**
- `package.json` - Workspace configuration
- `README.md` - Project overview and quick start

**Khalti MCP package:**
- `packages/khalti-mcp/package.json` - Package metadata and dependencies
- `packages/khalti-mcp/tsconfig.json` - TypeScript configuration
- `packages/khalti-mcp/README.md` - Khalti server documentation

**eSewa MCP package:**
- `packages/esewa-mcp/package.json` - Package metadata and dependencies
- `packages/esewa-mcp/tsconfig.json` - TypeScript configuration
- `packages/esewa-mcp/README.md` - eSewa server documentation

All files follow MCP SDK requirements and best practices for Node.js packages.
