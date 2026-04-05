# eSewa-Khalti-MCP: Pre-Build Research & Planning — Complete

All sections complete. 8 files produced, ready for implementation.

## Files Created

| # | File | Size | Description |
|---|------|------|-------------|
| 1 | `esewa-api-research.md` | 38 KB | Complete eSewa ePay v2 API documentation — endpoints, request/response fields, HMAC-SHA256 signature process, status codes, sandbox credentials, capabilities, limitations, and 15 gotchas |
| 2 | `khalti-api-research.md` | 34 KB | Complete Khalti ePayment API documentation — endpoints, request/response fields (amounts in paisa), auth header format, full payment flow, pidx lifecycle, transaction statuses, sandbox credentials, critical security warnings |
| 3 | `mcp-sdk-research.md` | 26 KB | MCP TypeScript SDK technical reference — install commands, import paths, `server.registerTool()` syntax, zod schema patterns, `CallToolResult` return type, package.json structure for npm publishing, tsconfig.json settings, shebang requirements |
| 4 | `tool-schema.md` | 24 KB | Complete MCP tool definitions for all 6 tools (3 eSewa + 3 Khalti) — tool names, descriptions, full zod input schemas with `.describe()`, output formats, API endpoints called, error handling matrices, environment variable configuration |
| 5 | `config-files.md` | 12 KB | Exact file contents for all project config files — root package.json (npm workspaces), root README.md, plus package.json, tsconfig.json, and README.md for both khalti-mcp and esewa-mcp packages |
| 6 | `test-plan.md` | 22 KB | 15 test cases (8 Khalti + 7 eSewa) with sandbox credentials, input values, expected outputs, verification steps, and failure indicators — covers happy paths, auth errors, validation errors, signature verification, and status lookups |
| 7 | `claude-code-prompt.md` | 14 KB | Complete handoff prompt for Claude Code — reads all reference files, scaffolds monorepo, implements Khalti first then eSewa, uses exact config files, runs all tests, outputs publish commands. Includes critical warnings about HMAC field order and form-based initiation |
| 8 | `community-posts.md` | 5 KB | Three post drafts: (1) dev.to/Medium technical article ~750 words, (2) Reddit r/Nepal casual announcement ~170 words, (3) MCP registry submission text for both servers |

## Next Step

Open Claude Code and paste the contents of `claude-code-prompt.md` to build the project.
