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
