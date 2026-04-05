# MCP TypeScript SDK: Comprehensive Technical Reference

**Research Date:** April 5, 2026
**SDK Version:** 1.29.0 (latest stable)
**Status:** Production-ready (v1.x recommended until Q1 2026 v2 release)

---

## 1. NPM Installation & Package Setup

### 1.1 Exact NPM Install Commands

For building MCP servers, install the server package:

```bash
npm install @modelcontextprotocol/server
```

Alternative package managers:
```bash
# Using bun
bun add @modelcontextprotocol/server

# Using deno
deno add npm:@modelcontextprotocol/server
```

**Current Version:** `1.29.0` (last published April 2026, production-ready)

**Additional packages available:**
- `@modelcontextprotocol/client` - For building MCP clients
- `@modelcontextprotocol/inspector` - For testing/debugging MCP servers
- `@modelcontextprotocol/node` - Node.js-specific utilities
- Framework adapters: `@modelcontextprotocol/express`, `@modelcontextprotocol/hono`

---

## 2. Import Paths & Core Classes

### 2.1 Server Imports

```typescript
import { McpServer } from '@modelcontextprotocol/server';
import { StdioServerTransport } from '@modelcontextprotocol/server';
```

### 2.2 Schema & Validation Imports

The SDK uses **Standard Schema** and supports multiple validation libraries:

```typescript
import { z } from 'zod';  // Recommended: Zod v4+
// Alternative support: Valibot, ArkType, or any Standard Schema-compatible library
```

**Important:** The SDK has a peer dependency on `zod`. Compatible versions:
- Zod v4+ (recommended)
- Zod v3.25+ (backwards compatible)

### 2.3 Transport Imports

```typescript
// For stdio-based servers (recommended for local integrations)
import { StdioServerTransport } from '@modelcontextprotocol/server';

// For HTTP-based servers (if using Streamable HTTP)
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
```

### 2.4 Result Type Imports

```typescript
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
```

---

## 3. Server Tool Registration: Complete Technical Reference

### 3.1 The `server.registerTool()` Method Signature

```typescript
server.registerTool(
  name: string,
  config: {
    title?: string;                    // Human-readable name (optional)
    description: string;                // What the tool does (required)
    inputSchema: z.ZodSchema;           // Zod schema for parameters
    outputSchema?: z.ZodSchema;         // Optional: Zod schema for return type
  },
  handler: async (args: ParsedArgs, context?: ToolContext) => CallToolResult
): void
```

### 3.2 Handler Function Signature

```typescript
async (
  args: { [paramName: string]: any },  // Destructured parsed arguments
  context?: {
    mcpReq?: {
      log(level: string, message: string): Promise<void>
    }
  }
): Promise<CallToolResult>
```

**Key points:**
- Handler receives **validated and parsed** arguments (Zod validates before calling)
- Arguments are destructured from the schema definition
- If validation fails, the SDK returns an error automatically without calling the handler
- Return type **must** be `CallToolResult`
- Handlers can optionally access context with logging capabilities

### 3.3 Complete Tool Registration Example

```typescript
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';

const server = new McpServer({
  name: 'my-mcp-server',
  version: '1.0.0'
});

// Example 1: Simple tool with text output
server.registerTool(
  'echo-message',
  {
    title: 'Echo Tool',
    description: 'Echoes back the input message',
    inputSchema: z.object({
      message: z.string().describe('The message to echo'),
      repeat: z.number().int().min(1).default(1).describe('Number of times to repeat')
    })
  },
  async ({ message, repeat }) => {
    const output = message.repeat(repeat);
    return {
      content: [
        {
          type: 'text',
          text: output
        }
      ]
    };
  }
);

// Example 2: Tool with structured output
server.registerTool(
  'calculate-bmi',
  {
    title: 'BMI Calculator',
    description: 'Calculate Body Mass Index from weight and height',
    inputSchema: z.object({
      weightKg: z.number().positive().describe('Weight in kilograms'),
      heightM: z.number().positive().describe('Height in meters')
    }),
    outputSchema: z.object({
      bmi: z.number(),
      category: z.string(),
      weightKg: z.number(),
      heightM: z.number()
    })
  },
  async ({ weightKg, heightM }) => {
    const bmi = weightKg / (heightM * heightM);

    let category: string;
    if (bmi < 18.5) category = 'Underweight';
    else if (bmi < 25) category = 'Normal weight';
    else if (bmi < 30) category = 'Overweight';
    else category = 'Obese';

    const output = { bmi, category, weightKg, heightM };

    return {
      content: [
        {
          type: 'text',
          text: `BMI: ${bmi.toFixed(1)} (${category})`
        }
      ],
      structuredContent: output  // Matches outputSchema
    };
  }
);

// Example 3: Tool with error handling
server.registerTool(
  'fetch-data',
  {
    title: 'Fetch Data',
    description: 'Fetch JSON data from a URL',
    inputSchema: z.object({
      url: z.string().url().describe('The URL to fetch')
    })
  },
  async ({ url }) => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return {
          content: [
            {
              type: 'text',
              text: `HTTP Error ${response.status}: ${response.statusText}`
            }
          ],
          isError: true
        };
      }

      const data = await response.json();
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2)
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Error: ${error instanceof Error ? error.message : String(error)}`
          }
        ],
        isError: true
      };
    }
  }
);

// Example 4: Tool with logging context
server.registerTool(
  'process-data',
  {
    title: 'Process Data',
    description: 'Process data with logging',
    inputSchema: z.object({
      data: z.array(z.number()).describe('Array of numbers to process')
    })
  },
  async ({ data }, context) => {
    await context?.mcpReq?.log('info', `Processing ${data.length} numbers`);

    const sum = data.reduce((a, b) => a + b, 0);
    const avg = sum / data.length;

    await context?.mcpReq?.log('debug', `Sum: ${sum}, Average: ${avg}`);

    return {
      content: [
        {
          type: 'text',
          text: `Sum: ${sum}, Average: ${avg.toFixed(2)}`
        }
      ]
    };
  }
);
```

### 3.4 CallToolResult Return Type Details

The handler **must** return a `CallToolResult` object with this structure:

```typescript
interface CallToolResult {
  // Required: Array of content items (text, image, audio, resources)
  content: Array<{
    type: 'text' | 'image' | 'audio' | 'resource_link' | 'resource';
    text?: string;              // For text content
    data?: string;              // For image/audio (base64)
    mimeType?: string;          // For image/audio
    uri?: string;               // For resource links
    resource?: {                // For embedded resources
      uri: string;
      mimeType: string;
      text?: string;
    };
  }>;

  // Optional: Structured data matching outputSchema
  structuredContent?: Record<string, any>;

  // Optional: Mark as error (prevents crash, visible to LLM)
  isError?: boolean;
}
```

**Best practices:**
- Always include `content` array with at least one text item
- If you defined `outputSchema`, also include `structuredContent` matching that schema
- For errors, set `isError: true` and include error message in content
- Use structured content for complex return types (JSON, objects)
- Text content is human-readable; structured content is machine-parseable

### 3.5 Zod Schema Best Practices

```typescript
// Good: Descriptive schemas with help text
inputSchema: z.object({
  email: z.string()
    .email()
    .describe('User email address'),
  age: z.number()
    .int()
    .min(0)
    .max(150)
    .describe('User age in years'),
  tags: z.array(z.string())
    .optional()
    .describe('Optional list of tags')
})

// Schema features supported:
// - z.string(), z.number(), z.boolean()
// - z.array(z.any()), z.object({...})
// - z.enum(['option1', 'option2'])
// - z.union([schema1, schema2])
// - .describe() - descriptions appear in tool listings
// - .default() - default values
// - .optional() - optional parameters
// - .min(), .max() - validation
```

---

## 4. Server Initialization & Transport Setup

### 4.1 Creating the McpServer Instance

```typescript
import { McpServer } from '@modelcontextprotocol/server';

const server = new McpServer({
  name: 'esewa-mcp-server',        // Unique identifier
  version: '1.0.0',                  // Semantic version
});
```

### 4.2 Transport Configuration

#### Stdio Transport (Recommended for local integrations)

```typescript
import { StdioServerTransport } from '@modelcontextprotocol/server';

const transport = new StdioServerTransport();

// Connect the server to the transport
await server.connect(transport);
```

**When to use:**
- Local process spawning (Claude Desktop, CLI tools)
- Communicates over stdin/stdout using JSON-RPC 2.0
- Most common pattern for MCP servers

#### HTTP Streamable Transport

```typescript
import { NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/server';
import { randomUUID } from 'crypto';

const transport = new NodeStreamableHTTPServerTransport({
  sessionIdGenerator: () => randomUUID()
});

await server.connect(transport);
```

**When to use:**
- Remote integrations
- Multi-session scenarios
- HTTP-based clients

### 4.3 Complete Server Startup Pattern

```typescript
import { McpServer, StdioServerTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';

async function main() {
  // 1. Create server instance
  const server = new McpServer({
    name: 'esewa-mcp-server',
    version: '1.0.0'
  });

  // 2. Register tools/resources/prompts
  server.registerTool(
    'example-tool',
    {
      description: 'An example tool',
      inputSchema: z.object({
        input: z.string()
      })
    },
    async ({ input }) => {
      return {
        content: [{ type: 'text', text: `Received: ${input}` }]
      };
    }
  );

  // 3. Create transport
  const transport = new StdioServerTransport();

  // 4. Connect server to transport
  await server.connect(transport);

  // 5. Error handling (optional but recommended)
  process.on('SIGINT', async () => {
    console.error('Received SIGINT, shutting down gracefully');
    process.exit(0);
  });
}

// Wrap in async function to use await
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
```

### 4.4 Avoiding Top-Level Await

```typescript
// ❌ Avoid: Top-level await is not portable
// const transport = new StdioServerTransport();
// await server.connect(transport);

// ✅ Correct: Wrap in async function
async function runServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

runServer().catch(console.error);
```

---

## 5. NPM Package Structure for Publishing

### 5.1 Complete package.json Template

```json
{
  "name": "@your-org/esewa-mcp",
  "version": "1.0.0",
  "description": "MCP server for eSewa and Khalti payments",

  "type": "module",
  "main": "dist/index.js",

  "bin": {
    "esewa-mcp": "./dist/index.js"
  },

  "exports": {
    ".": {
      "import": "./dist/index.js",
      "types": "./dist/index.d.ts"
    },
    "./server": {
      "import": "./dist/server.js",
      "types": "./dist/server.d.ts"
    }
  },

  "files": [
    "dist",
    "README.md",
    "LICENSE"
  ],

  "scripts": {
    "build": "tsc",
    "dev": "tsc --watch",
    "test": "jest",
    "prepublishOnly": "npm run build"
  },

  "dependencies": {
    "@modelcontextprotocol/server": "^1.29.0"
  },

  "devDependencies": {
    "@types/node": "^20.x",
    "typescript": "^5.x"
  },

  "engines": {
    "node": ">=18.0.0"
  },

  "keywords": [
    "mcp",
    "model-context-protocol",
    "esewa",
    "khalti",
    "payments"
  ],

  "author": "Your Name",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/yourorg/esewa-mcp.git"
  }
}
```

### 5.2 Key Fields Explained

| Field | Purpose | Example |
|-------|---------|---------|
| `type` | **REQUIRED** - Must be `"module"` for ESM | `"module"` |
| `main` | Primary entry point | `"dist/index.js"` |
| `bin` | CLI command entry point (must be executable) | `{ "esewa-mcp": "./dist/index.js" }` |
| `exports` | Modern import/export mappings | See above |
| `files` | What gets published to npm | `["dist", "README.md", "LICENSE"]` |
| `prepublishOnly` | Script run before publishing | `"npm run build"` |

### 5.3 Shebang Requirement for Bin Entry Point

The file referenced in `bin` **must** have a Unix shebang as the first line:

**src/index.ts (before compilation):**
```typescript
#!/usr/bin/env node

import { McpServer, StdioServerTransport } from '@modelcontextprotocol/server';

async function main() {
  // ... server code
}

main().catch(console.error);
```

**dist/index.js (after compilation):**
```javascript
#!/usr/bin/env node

// Compiled JavaScript output from tsc
// ... rest of compiled code
```

**Making it executable (in build process):**
```bash
chmod +x dist/index.js  # After building
```

Or in package.json scripts:
```json
{
  "scripts": {
    "build": "tsc && chmod +x dist/index.js"
  }
}
```

### 5.4 Directory Structure

```
esewa-mcp-server/
├── src/
│   ├── index.ts              # Main entry point with shebang
│   ├── server.ts             # Server initialization
│   ├── tools/
│   │   ├── index.ts
│   │   ├── payment.ts
│   │   └── verification.ts
│   └── types.ts              # TypeScript types
├── dist/                     # Generated by tsc
│   ├── index.js             # With shebang
│   ├── index.d.ts           # Type definitions
│   ├── server.js
│   ├── server.d.ts
│   ├── tools/
│   └── types.d.ts
├── package.json
├── tsconfig.json
├── README.md
├── LICENSE
└── .gitignore
```

---

## 6. TypeScript Configuration (tsconfig.json)

### 6.1 Recommended Configuration for MCP Servers

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",

    "lib": ["ES2022"],
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,

    "outDir": "./dist",
    "rootDir": "./src",

    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,

    "allowImportingTsExtensions": false,
    "noEmit": false
  },

  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

### 6.2 Critical Settings Explained

| Setting | Value | Why |
|---------|-------|-----|
| `module` | `NodeNext` | Required for proper ESM module resolution (use `Node`, not `commonjs`) |
| `moduleResolution` | `NodeNext` | Resolves imports with .js extensions (critical for ESM) |
| `target` | `ES2022` | Modern Node.js support (compatible with Node 18+) |
| `declaration` | `true` | Generates .d.ts type definition files |
| `strict` | `true` | Enables all strict type checking |
| `outDir` | `./dist` | Compiled output directory |

### 6.3 Common Issues & Solutions

```json
{
  "compilerOptions": {
    "module": "ES2022",  // ❌ Wrong: Causes import resolution issues
    "moduleResolution": "node"  // ❌ Wrong: Not compatible with .js extensions
  }
}
```

**Solution:** Always use `NodeNext` for both `module` and `moduleResolution`.

---

## 7. Tool Capabilities & Advanced Features

### 7.1 Server Capabilities Declaration

```typescript
const server = new McpServer({
  name: 'esewa-mcp',
  version: '1.0.0'
});

// Capabilities are automatically declared when you register tools
// The SDK handles the protocol message:
// {
//   "capabilities": {
//     "tools": {
//       "listChanged": true  // Optional: notify if tools change
//     }
//   }
// }
```

### 7.2 Returning Different Content Types

```typescript
// Text content (most common)
return {
  content: [{
    type: 'text',
    text: 'Result as string'
  }]
};

// Image content (base64 encoded)
return {
  content: [{
    type: 'image',
    data: 'base64-encoded-image-data',
    mimeType: 'image/png'
  }]
};

// Audio content (base64 encoded)
return {
  content: [{
    type: 'audio',
    data: 'base64-encoded-audio-data',
    mimeType: 'audio/wav'
  }]
};

// Resource links
return {
  content: [{
    type: 'resource_link',
    uri: 'file:///path/to/resource',
    name: 'Resource Name',
    mimeType: 'text/plain'
  }]
};

// Embedded resources
return {
  content: [{
    type: 'resource',
    resource: {
      uri: 'file:///path/to/resource',
      mimeType: 'text/plain',
      text: 'Embedded content'
    }
  }]
};
```

### 7.3 Complex Schema Patterns with Zod

```typescript
// Discriminated unions
server.registerTool(
  'process-payment',
  {
    description: 'Process a payment',
    inputSchema: z.discriminatedUnion('type', [
      z.object({
        type: z.literal('esewa'),
        amount: z.number(),
        mobileNumber: z.string()
      }),
      z.object({
        type: z.literal('khalti'),
        amount: z.number(),
        phoneNumber: z.string()
      })
    ])
  },
  async (args) => {
    if (args.type === 'esewa') {
      // Handle eSewa
    } else {
      // Handle Khalti
    }
    return { content: [{ type: 'text', text: 'Processed' }] };
  }
);

// Nested objects
server.registerTool(
  'create-order',
  {
    description: 'Create an order',
    inputSchema: z.object({
      customer: z.object({
        name: z.string(),
        email: z.string().email(),
        address: z.object({
          street: z.string(),
          city: z.string(),
          country: z.string()
        })
      }),
      items: z.array(z.object({
        productId: z.string(),
        quantity: z.number().int().min(1),
        price: z.number().positive()
      }))
    })
  },
  async (args) => {
    // Access nested values
    const { customer, items } = args;
    return { content: [{ type: 'text', text: `Order created for ${customer.name}` }] };
  }
);
```

---

## 8. Running & Testing Your Server

### 8.1 Development Setup

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Or watch for changes
npm run dev
```

### 8.2 Manual Testing with MCP Inspector

```bash
# Install the inspector
npm install --save-dev @modelcontextprotocol/inspector

# Run your server with the inspector
npx mcp-inspector node dist/index.js

# Opens inspector at http://localhost:3000
```

### 8.3 Testing Before Publishing

```bash
# Install from local directory (simulates npm install)
npm install -g /path/to/your/server

# Test the command
esewa-mcp  # Should start your server

# Or with npx
npx -y esewa-mcp  # Downloads and runs from npm
```

### 8.4 Local npm Testing

```bash
# In your server directory
npm link

# In another directory, you can now use the package
npm link esewa-mcp

# Test it
node -e "require('@your-org/esewa-mcp')"
```

---

## 9. Publishing to NPM

### 9.1 Pre-Publication Checklist

```bash
# 1. Build and test
npm run build
npm test

# 2. Update version in package.json
# Follow semantic versioning: MAJOR.MINOR.PATCH

# 3. Update README with latest info

# 4. Ensure all files are committed to git

# 5. Set executable bit on bin file
chmod +x dist/index.js

# 6. Verify package.json is correct
npm ls
```

### 9.2 Publishing

```bash
# Login to npm (one-time setup)
npm login

# Publish to npm
npm publish

# Or with a specific tag
npm publish --tag next  # For pre-releases

# Verify publication
npm view @your-org/esewa-mcp
```

### 9.3 Post-Publication

```bash
# Test installation from npm
npm install -g @your-org/esewa-mcp

# Run it
esewa-mcp

# Or test with npx
npx -y @your-org/esewa-mcp
```

---

## 10. Important Notes & Gotchas

### 10.1 SDK Version Status

- **Current Stable:** v1.x (1.29.0 as of April 2026)
- **Pre-alpha:** v2.x on main branch
- **Recommendation:** Use v1.x for production until Q1 2026

### 10.2 Module System

- **Use ESM only:** `"type": "module"` in package.json
- **Import format:** `import { X } from '@modelcontextprotocol/server'`
- **Node version:** Minimum Node.js 18.0.0

### 10.3 Schema Validation

- Zod schemas are automatically converted to JSON Schema
- Validation happens **before** handler execution
- Invalid input returns error **without** calling your handler
- Always include `.describe()` on schema fields for client documentation

### 10.4 Tool Error Handling

```typescript
// ❌ Don't throw exceptions from handlers
throw new Error('Something failed');

// ✅ Do return structured errors
return {
  content: [{ type: 'text', text: 'Error message' }],
  isError: true
};
```

### 10.5 Structured Content

- If you define `outputSchema`, **must** include `structuredContent` in response
- `structuredContent` must match the schema exactly
- Include both structured **and** text content for compatibility

### 10.6 File Permissions on Published Packages

```bash
# Ensure your build sets executable bit
"scripts": {
  "build": "tsc && chmod +x dist/index.js"
}

# npm will preserve this in published package
```

---

## 11. Complete Working Example

Here's a minimal but complete MCP server ready to publish:

**src/index.ts:**
```typescript
#!/usr/bin/env node

import { McpServer, StdioServerTransport } from '@modelcontextprotocol/server';
import { z } from 'zod';

async function main() {
  const server = new McpServer({
    name: 'esewa-khalti-mcp',
    version: '1.0.0'
  });

  // Example tool: Check payment status
  server.registerTool(
    'check-payment-status',
    {
      title: 'Check Payment Status',
      description: 'Check the status of a payment transaction',
      inputSchema: z.object({
        transactionId: z.string().describe('The transaction ID'),
        gateway: z.enum(['esewa', 'khalti']).describe('Payment gateway')
      }),
      outputSchema: z.object({
        status: z.enum(['pending', 'completed', 'failed']),
        amount: z.number(),
        currency: z.string()
      })
    },
    async ({ transactionId, gateway }) => {
      // Simulated payment check
      const status = Math.random() > 0.5 ? 'completed' : 'pending';
      const output = {
        status: status as 'pending' | 'completed' | 'failed',
        amount: 1000,
        currency: 'NPR'
      };

      return {
        content: [{
          type: 'text',
          text: `Transaction ${transactionId} via ${gateway} is ${status}`
        }],
        structuredContent: output
      };
    }
  );

  // Connect to stdio
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
```

**package.json:**
```json
{
  "name": "esewa-khalti-mcp",
  "version": "1.0.0",
  "description": "MCP server for eSewa and Khalti payments",
  "type": "module",
  "main": "dist/index.js",
  "bin": {
    "esewa-khalti-mcp": "./dist/index.js"
  },
  "files": ["dist", "README.md", "LICENSE"],
  "scripts": {
    "build": "tsc && chmod +x dist/index.js",
    "dev": "tsc --watch",
    "prepublishOnly": "npm run build"
  },
  "dependencies": {
    "@modelcontextprotocol/server": "^1.29.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "typescript": "^5.0.0"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

**tsconfig.json:**
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "lib": ["ES2022"],
    "declaration": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"]
}
```

**Building and running:**
```bash
npm install
npm run build
node dist/index.js
```

---

## 12. Reference Resources

### Official Documentation
- [MCP TypeScript SDK GitHub](https://github.com/modelcontextprotocol/typescript-sdk)
- [Server Documentation](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/server.md)
- [MCP Specification - Tools](https://modelcontextprotocol.io/docs/concepts/tools)
- [Build MCP Server Guide](https://modelcontextprotocol.io/docs/develop/build-server)

### Community Guides
- [DEV Community: How to build MCP servers](https://dev.to/shadid12/how-to-build-mcp-servers-with-typescript-sdk-1c28)
- [FreeCodeCamp: Build Custom MCP Server with TypeScript](https://www.freecodecamp.org/news/how-to-build-a-custom-mcp-server-with-typescript-a-handbook-for-developers/)
- [Publishing MCP Servers Guide](https://modelcontextprotocol.info/tools/registry/publishing/)

### Tools & Testing
- [MCP Inspector](https://github.com/modelcontextprotocol/inspector)
- [MCP Cat - MCP tools and guides](https://mcpcat.io/)
- [Smithery - MCP Registry & Tools](https://smithery.ai/)

---

## Summary Checklist for Building an MCP Server

- [x] Install: `npm install @modelcontextprotocol/server`
- [x] Import: `McpServer` and `StdioServerTransport`
- [x] Define schemas with `zod` and `.describe()` fields
- [x] Register tools with `server.registerTool(name, config, handler)`
- [x] Return `CallToolResult` with `content` array
- [x] Include `structuredContent` if `outputSchema` is defined
- [x] Create `McpServer` instance with name and version
- [x] Connect with `StdioServerTransport` and `server.connect()`
- [x] Add shebang `#!/usr/bin/env node` to entry point
- [x] Configure `package.json` with `type: module`, `main`, and `bin`
- [x] Use `tsconfig.json` with `module: NodeNext` and `moduleResolution: NodeNext`
- [x] Build: `tsc && chmod +x dist/index.js`
- [x] Publish: `npm publish`
- [x] Test: `npx -y @your-org/esewa-mcp`

