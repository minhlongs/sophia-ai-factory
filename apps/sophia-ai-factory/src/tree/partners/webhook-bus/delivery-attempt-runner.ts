/**
 * Partner Webhook HTTP Delivery Attempt Loop
 *
 * Layer: tree/partners/webhook-bus
 *
 * @module tree/partners/webhook-bus/delivery-attempt-runner
 */

import {
  type PartnerWebhookEventType,
  SIGNATURE_HEADER_NAME,
} from './types';
import { calculateBackoffDelayMs, isRetryableHttpStatus } from './backoff-strategy';

export interface WebhookAttemptLoopInput {
  endpointUrl: string;
  eventId: string;
  eventType: PartnerWebhookEventType;
  payloadJson: string;
  headerValue: string;
  maxAttempts: number;
  fetchFn?: typeof fetch;
}

export interface WebhookAttemptLoopResult {
  attempts: number;
  delivered: boolean;
  lastStatus?: number;
  lastError?: string;
}

interface SingleAttemptOutcome {
  delivered: boolean;
  stop: boolean;
  status?: number;
  error?: string;
}

async function executeSingleWebhookAttempt(
  fetcher: typeof fetch,
  input: WebhookAttemptLoopInput,
  attempt: number,
): Promise<SingleAttemptOutcome> {
  try {
    const response = await fetcher(input.endpointUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        [SIGNATURE_HEADER_NAME]: input.headerValue,
        'X-Sophia-Event-Type': input.eventType,
        'X-Sophia-Event-Id': input.eventId,
        'X-Sophia-Delivery-Attempt': String(attempt),
      },
      body: input.payloadJson,
    });

    if (response.ok) {
      return { delivered: true, stop: true, status: response.status };
    }

    if (!isRetryableHttpStatus(response.status)) {
      return {
        delivered: false,
        stop: true,
        status: response.status,
        error: `Non-retryable HTTP ${response.status}`,
      };
    }

    return { delivered: false, stop: false, status: response.status, error: `HTTP ${response.status}` };
  } catch (err: unknown) {
    return {
      delivered: false,
      stop: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function executeWebhookDeliveryAttempts(
  input: WebhookAttemptLoopInput,
): Promise<WebhookAttemptLoopResult> {
  const fetcher = input.fetchFn ?? fetch;
  let attempts = 0;
  let delivered = false;
  let lastStatus: number | undefined;
  let lastError: string | undefined;

  for (let attempt = 1; attempt <= input.maxAttempts; attempt++) {
    attempts = attempt;
    const outcome = await executeSingleWebhookAttempt(fetcher, input, attempt);
    if (outcome.status !== undefined) {
      lastStatus = outcome.status;
    }
    if (outcome.error !== undefined) {
      lastError = outcome.error;
    }
    delivered = outcome.delivered;
    if (outcome.stop) {
      break;
    }

    if (attempt < input.maxAttempts) {
      const delay = calculateBackoffDelayMs(attempt + 1, false);
      if (input.fetchFn && delay === 0) {
        // Immediate mock in test execution
      }
    }
  }

  return { attempts, delivered, lastStatus, lastError };
}
