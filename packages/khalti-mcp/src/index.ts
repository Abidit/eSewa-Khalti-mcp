#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

// Validate required environment variables on startup
const KHALTI_SECRET_KEY = process.env.KHALTI_SECRET_KEY;
const KHALTI_ENVIRONMENT = process.env.KHALTI_ENVIRONMENT ?? 'sandbox';

if (!KHALTI_SECRET_KEY) {
  console.error('Missing required environment variable: KHALTI_SECRET_KEY');
  console.error('Set KHALTI_SECRET_KEY to your Khalti merchant secret key.');
  process.exit(1);
}

const BASE_URL =
  KHALTI_ENVIRONMENT === 'production'
    ? 'https://khalti.com/api/v2'
    : 'https://dev.khalti.com/api/v2';

// Helper: build error response
function errorResponse(error_code: string, message: string, details?: string) {
  return {
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ error: true, error_code, message, details: details ?? '' }),
      },
    ],
    isError: true,
  };
}

// Helper: perform Khalti API call
async function khaltiPost(endpoint: string, body: Record<string, unknown>) {
  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${KHALTI_SECRET_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }

  return { status: response.status, data };
}

// --- Tool Schemas ---

const khaltiInitiateSchema = z.object({
  purchase_order_id: z
    .string()
    .min(1)
    .describe('Unique order ID (must be unique across all transactions)'),
  purchase_order_name: z
    .string()
    .min(1)
    .describe("Human-readable description of the purchase (e.g., 'Order #12345')"),
  amount: z
    .number()
    .int()
    .min(1000)
    .describe(
      'Amount in PAISA (NOT rupees). Minimum 1000 paisa (~10 NPR). Convert from rupees: amount_rupees * 100',
    ),
  return_url: z
    .string()
    .url()
    .describe('Full URL to redirect to after payment completion. Must be publicly accessible.'),
  website_url: z.string().url().describe('Your website URL (used for verification and branding)'),
  customer_info: z
    .object({
      name: z.string().optional().describe('Customer name'),
      email: z.string().email().optional().describe('Customer email'),
      phone: z.string().optional().describe('Customer phone number'),
    })
    .optional()
    .describe('Optional customer information'),
  amount_breakdown: z
    .array(
      z.object({
        label: z.string().describe("e.g., 'Product', 'Shipping', 'Tax'"),
        amount: z.number().int().describe('Amount in paisa for this line item'),
      }),
    )
    .optional()
    .describe('Optional breakdown of the total amount into line items'),
  product_details: z
    .array(
      z.object({
        identity: z.string().describe('Product ID or SKU'),
        name: z.string().describe('Product name'),
        quantity: z.number().int().describe('Quantity'),
        unit_price: z.number().int().describe('Unit price in paisa'),
      }),
    )
    .optional()
    .describe('Optional list of products being purchased'),
});

const khaltiLookupSchema = z.object({
  pidx: z
    .string()
    .min(1)
    .describe('Payment ID returned from khalti_initiate_payment. Used to look up payment status.'),
});

const khaltiVerifySchema = z.object({
  pidx: z.string().min(1).describe('Payment ID to verify'),
  expected_amount: z
    .number()
    .int()
    .positive()
    .optional()
    .describe(
      'Optional expected amount in paisa for verification. If provided, returned amount must match.',
    ),
});

// --- Server Setup ---

async function main() {
  const server = new McpServer({
    name: 'khalti-mcp',
    version: '1.0.0',
  });

  // Tool: khalti_initiate_payment
  server.registerTool(
    'khalti_initiate_payment',
    {
      description: 'Initiate a Khalti payment and retrieve the redirect URL for customer checkout',
      inputSchema: khaltiInitiateSchema,
    },
    async (args) => {
      const body: Record<string, unknown> = {
        return_url: args.return_url,
        website_url: args.website_url,
        amount: args.amount,
        purchase_order_id: args.purchase_order_id,
        purchase_order_name: args.purchase_order_name,
      };

      if (args.customer_info) body.customer_info = args.customer_info;
      if (args.amount_breakdown) body.amount_breakdown = args.amount_breakdown;
      if (args.product_details) body.product_details = args.product_details;

      let result: { status: number; data: unknown };
      try {
        result = await khaltiPost('/epayment/initiate/', body);
      } catch (err) {
        return errorResponse(
          'KHALTI_API_UNREACHABLE',
          'Unable to reach Khalti. Try again later.',
          err instanceof Error ? err.message : String(err),
        );
      }

      const { status, data } = result;

      if (status === 401) {
        return errorResponse(
          'KHALTI_AUTH_FAILED',
          'Khalti authentication failed. Check KHALTI_SECRET_KEY.',
          JSON.stringify(data),
        );
      }

      if (status !== 200) {
        return errorResponse(
          'KHALTI_API_ERROR',
          `Khalti API error (HTTP ${status}).`,
          JSON.stringify(data),
        );
      }

      const d = data as Record<string, unknown>;
      if (!d.pidx || !d.payment_url) {
        return errorResponse(
          'KHALTI_INVALID_RESPONSE',
          'Invalid response from Khalti API.',
          JSON.stringify(data),
        );
      }

      const response = {
        pidx: d.pidx,
        payment_url: d.payment_url,
        expires_at: d.expires_at,
        expires_in: d.expires_in,
        purchase_order_id: args.purchase_order_id,
        purchase_order_name: args.purchase_order_name,
        amount_paisa: args.amount,
        amount_rupees: args.amount / 100,
        message: 'Payment initiated successfully. Redirect user to payment_url.',
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(response) }],
      };
    },
  );

  // Tool: khalti_lookup_payment
  server.registerTool(
    'khalti_lookup_payment',
    {
      description: 'Look up the current status and details of a Khalti payment by payment ID (pidx)',
      inputSchema: khaltiLookupSchema,
    },
    async (args) => {
      let result: { status: number; data: unknown };
      try {
        result = await khaltiPost('/epayment/lookup/', { pidx: args.pidx });
      } catch (err) {
        return errorResponse(
          'KHALTI_API_UNREACHABLE',
          'Unable to reach Khalti. Try again later.',
          err instanceof Error ? err.message : String(err),
        );
      }

      const { status, data } = result;

      if (status === 401) {
        return errorResponse(
          'KHALTI_AUTH_FAILED',
          'Khalti authentication failed. Check KHALTI_SECRET_KEY.',
          JSON.stringify(data),
        );
      }

      if (status === 404 || status === 400) {
        return errorResponse(
          'KHALTI_PAYMENT_NOT_FOUND',
          'Payment not found or has expired. Verify pidx is correct.',
          JSON.stringify(data),
        );
      }

      if (status !== 200) {
        return errorResponse(
          'KHALTI_API_ERROR',
          `Khalti API error (HTTP ${status}).`,
          JSON.stringify(data),
        );
      }

      const d = data as Record<string, unknown>;
      const totalAmount = typeof d.total_amount === 'number' ? d.total_amount : 0;
      const paymentStatus = typeof d.status === 'string' ? d.status : '';
      const completed = paymentStatus === 'Completed';

      const response = {
        pidx: d.pidx,
        status: paymentStatus,
        total_amount: totalAmount,
        amount_rupees: totalAmount / 100,
        transaction_id: d.transaction_id ?? null,
        fee: d.fee ?? 0,
        refunded: d.refunded ?? false,
        completed,
        message: completed
          ? 'Payment completed successfully.'
          : `Payment status: ${paymentStatus}.`,
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(response) }],
      };
    },
  );

  // Tool: khalti_verify_payment
  server.registerTool(
    'khalti_verify_payment',
    {
      description: 'Verify a Khalti payment is completed and safe to fulfill the order',
      inputSchema: khaltiVerifySchema,
    },
    async (args) => {
      // Internally call lookup
      let result: { status: number; data: unknown };
      try {
        result = await khaltiPost('/epayment/lookup/', { pidx: args.pidx });
      } catch (err) {
        return errorResponse(
          'KHALTI_API_UNREACHABLE',
          'Unable to reach Khalti. Try again later.',
          err instanceof Error ? err.message : String(err),
        );
      }

      const { status, data } = result;

      if (status === 401) {
        return errorResponse(
          'KHALTI_AUTH_FAILED',
          'Khalti authentication failed. Check KHALTI_SECRET_KEY.',
          JSON.stringify(data),
        );
      }

      if (status === 404 || status === 400) {
        return errorResponse(
          'KHALTI_PAYMENT_NOT_FOUND',
          'Payment not found or has expired. Verify pidx is correct.',
          JSON.stringify(data),
        );
      }

      if (status !== 200) {
        return errorResponse(
          'KHALTI_API_ERROR',
          `Khalti API error (HTTP ${status}).`,
          JSON.stringify(data),
        );
      }

      const d = data as Record<string, unknown>;
      const paymentStatus = typeof d.status === 'string' ? d.status : '';
      const totalAmount = typeof d.total_amount === 'number' ? d.total_amount : 0;
      const verified = paymentStatus === 'Completed';

      // Amount check if expected_amount is provided
      if (verified && args.expected_amount !== undefined) {
        if (totalAmount !== args.expected_amount) {
          return {
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify({
                  verified: false,
                  safe_to_fulfill: false,
                  status: paymentStatus,
                  transaction_id: d.transaction_id ?? null,
                  total_amount: totalAmount,
                  amount_rupees: totalAmount / 100,
                  expected_amount: args.expected_amount,
                  message: `Amount mismatch: received ${totalAmount} paisa, expected ${args.expected_amount} paisa.`,
                }),
              },
            ],
          };
        }
      }

      const safe_to_fulfill = verified;

      const response = {
        verified,
        safe_to_fulfill,
        status: paymentStatus,
        transaction_id: d.transaction_id ?? null,
        total_amount: totalAmount,
        amount_rupees: totalAmount / 100,
        message: verified
          ? 'Payment verified as completed. Safe to fulfill order.'
          : `Payment is ${paymentStatus}. Cannot fulfill order yet.`,
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(response) }],
      };
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
