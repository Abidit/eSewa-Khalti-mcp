#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createHmac } from 'crypto';

// Validate required environment variables on startup
const ESEWA_SECRET_KEY = process.env.ESEWA_SECRET_KEY;
const ESEWA_PRODUCT_CODE = process.env.ESEWA_PRODUCT_CODE;
const ESEWA_ENVIRONMENT = process.env.ESEWA_ENVIRONMENT ?? 'sandbox';

if (!ESEWA_SECRET_KEY) {
  console.error('Missing required environment variable: ESEWA_SECRET_KEY');
  console.error('Set ESEWA_SECRET_KEY to your eSewa merchant secret key.');
  process.exit(1);
}

if (!ESEWA_PRODUCT_CODE) {
  console.error('Missing required environment variable: ESEWA_PRODUCT_CODE');
  console.error('Set ESEWA_PRODUCT_CODE to your eSewa product code (e.g., EPAYTEST for sandbox).');
  process.exit(1);
}

const STATUS_BASE_URL =
  ESEWA_ENVIRONMENT === 'production'
    ? 'https://esewa.com.np/api/epay/transaction/status/'
    : 'https://rc.esewa.com.np/api/epay/transaction/status/';

// HMAC-SHA256 signature using Node.js built-in crypto
function computeSignature(message: string, secretKey: string): string {
  return createHmac('sha256', secretKey).update(message).digest('base64');
}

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

// --- Tool Schemas ---

const esewaInitiateSchema = z.object({
  amount: z.number().positive().describe('Payment amount in NPR (integer or decimal, e.g., 100.50)'),
  tax_amount: z
    .number()
    .nonnegative()
    .optional()
    .describe('Tax portion of the amount in NPR (optional, defaults to 0)'),
  product_service_charge: z
    .number()
    .nonnegative()
    .optional()
    .describe('Service charge in NPR (optional, defaults to 0)'),
  product_delivery_charge: z
    .number()
    .nonnegative()
    .optional()
    .describe('Delivery charge in NPR (optional, defaults to 0)'),
  transaction_uuid: z
    .string()
    .min(1)
    .describe(
      'Unique transaction identifier (e.g., UUID, order ID, or timestamp-based string). Must be unique per transaction.',
    ),
  success_url: z
    .string()
    .url()
    .describe('Full URL to redirect to on successful payment (must be publicly accessible)'),
  failure_url: z
    .string()
    .url()
    .describe('Full URL to redirect to on failed payment (must be publicly accessible)'),
});

const esewaVerifySchema = z.object({
  transaction_uuid: z
    .string()
    .min(1)
    .describe('The transaction_uuid that was sent to eSewa during initiation'),
  amount: z
    .number()
    .positive()
    .describe('The total_amount (final amount) that was paid, for verification purposes'),
});

const esewaStatusSchema = z.object({
  transaction_uuid: z.string().min(1).describe('The transaction_uuid to look up'),
  total_amount: z
    .number()
    .positive()
    .describe('The total_amount (final amount) for API query parameters'),
});

// --- Server Setup ---

async function main() {
  const server = new McpServer({
    name: 'esewa-mcp',
    version: '1.0.0',
  });

  // Tool: esewa_initiate_payment
  server.registerTool(
    'esewa_initiate_payment',
    {
      description:
        'Generate a signed eSewa ePay v2 form payload with HMAC-SHA256 signature for redirect-based payment initiation',
      inputSchema: esewaInitiateSchema,
    },
    async (args) => {
      const tax_amount = args.tax_amount ?? 0;
      const product_service_charge = args.product_service_charge ?? 0;
      const product_delivery_charge = args.product_delivery_charge ?? 0;

      const total_amount =
        args.amount + tax_amount + product_service_charge + product_delivery_charge;

      // Signature message: "total_amount,transaction_uuid,product_code" (values only, exact order)
      const message = `${total_amount},${args.transaction_uuid},${ESEWA_PRODUCT_CODE}`;
      const signature = computeSignature(message, ESEWA_SECRET_KEY!);

      const payload = {
        amount: args.amount.toString(),
        tax_amount: tax_amount.toString(),
        product_service_charge: product_service_charge.toString(),
        product_delivery_charge: product_delivery_charge.toString(),
        total_amount: total_amount.toString(),
        transaction_uuid: args.transaction_uuid,
        product_code: ESEWA_PRODUCT_CODE,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature,
        success_url: args.success_url,
        failure_url: args.failure_url,
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
      };
    },
  );

  // Tool: esewa_verify_payment
  server.registerTool(
    'esewa_verify_payment',
    {
      description:
        'Verify a completed eSewa payment and confirm successful transaction by querying the status API',
      inputSchema: esewaVerifySchema,
    },
    async (args) => {
      const params = new URLSearchParams({
        product_code: ESEWA_PRODUCT_CODE!,
        total_amount: args.amount.toString(),
        transaction_uuid: args.transaction_uuid,
      });

      const url = `${STATUS_BASE_URL}?${params.toString()}`;

      let responseData: Record<string, unknown>;
      try {
        const response = await fetch(url);
        const text = await response.text();
        try {
          responseData = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return errorResponse(
            'ESEWA_INVALID_RESPONSE',
            'Invalid response from eSewa API.',
            text,
          );
        }
      } catch (err) {
        return errorResponse(
          'ESEWA_API_UNREACHABLE',
          'Unable to reach eSewa. Try again later.',
          err instanceof Error ? err.message : String(err),
        );
      }

      const status = typeof responseData.status === 'string' ? responseData.status : '';
      const returnedAmount = responseData.total_amount;
      const returnedUuid = responseData.transaction_uuid;

      // Verify response signature if present
      if (responseData.signed_field_names && responseData.signature) {
        const signedFields = String(responseData.signed_field_names).split(',');
        const messageValues = signedFields
          .map((field) => String(responseData[field.trim()] ?? ''))
          .join(',');
        const expectedSig = computeSignature(messageValues, ESEWA_SECRET_KEY!);
        if (expectedSig !== responseData.signature) {
          return errorResponse(
            'ESEWA_SIGNATURE_MISMATCH',
            'Response signature verification failed. Possible tampering detected.',
          );
        }
      }

      // Amount check
      if (returnedAmount !== undefined) {
        const returnedNum = parseFloat(String(returnedAmount));
        if (Math.abs(returnedNum - args.amount) > 0.01) {
          return errorResponse(
            'ESEWA_AMOUNT_MISMATCH',
            `Returned amount (${returnedAmount}) does not match expected amount (${args.amount}). Possible discrepancy.`,
          );
        }
      }

      const verified = status === 'COMPLETE';

      const result = {
        verified,
        status,
        transaction_code: responseData.transaction_code ?? null,
        total_amount: returnedAmount ?? args.amount,
        transaction_uuid: returnedUuid ?? args.transaction_uuid,
        product_code: ESEWA_PRODUCT_CODE,
        message: verified
          ? 'Payment successfully verified as complete.'
          : `Payment status: ${status}. Transaction not yet completed.`,
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result) }],
      };
    },
  );

  // Tool: esewa_get_transaction_status
  server.registerTool(
    'esewa_get_transaction_status',
    {
      description: 'Retrieve full transaction status details from eSewa by transaction UUID',
      inputSchema: esewaStatusSchema,
    },
    async (args) => {
      const params = new URLSearchParams({
        product_code: ESEWA_PRODUCT_CODE!,
        total_amount: args.total_amount.toString(),
        transaction_uuid: args.transaction_uuid,
      });

      const url = `${STATUS_BASE_URL}?${params.toString()}`;

      let responseData: Record<string, unknown>;
      try {
        const response = await fetch(url);
        const text = await response.text();
        try {
          responseData = JSON.parse(text) as Record<string, unknown>;
        } catch {
          return errorResponse(
            'ESEWA_INVALID_RESPONSE',
            'Invalid response from eSewa API.',
            text,
          );
        }
      } catch (err) {
        return errorResponse(
          'ESEWA_API_UNREACHABLE',
          'Unable to reach eSewa. Try again later.',
          err instanceof Error ? err.message : String(err),
        );
      }

      const status = typeof responseData.status === 'string' ? responseData.status : '';

      // Verify response signature if present
      let signatureVerified = false;
      if (responseData.signed_field_names && responseData.signature) {
        const signedFields = String(responseData.signed_field_names).split(',');
        const messageValues = signedFields
          .map((field) => String(responseData[field.trim()] ?? ''))
          .join(',');
        const expectedSig = computeSignature(messageValues, ESEWA_SECRET_KEY!);
        signatureVerified = expectedSig === responseData.signature;
      }

      if (status === 'NOT_FOUND') {
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                status: 'NOT_FOUND',
                transaction_uuid: args.transaction_uuid,
                verified: false,
                message: 'Transaction not found on eSewa.',
              }),
            },
          ],
        };
      }

      const result = {
        ...responseData,
        verified: signatureVerified,
        message:
          signatureVerified
            ? 'Transaction status retrieved and signature verified.'
            : 'Transaction status retrieved. Signature not present or could not be verified.',
      };

      return {
        content: [{ type: 'text' as const, text: JSON.stringify(result) }],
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
