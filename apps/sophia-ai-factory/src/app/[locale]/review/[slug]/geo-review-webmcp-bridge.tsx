'use client';

/**
 * Progressive WebMCP (document.modelContext / navigator.modelContext) bridge
 * for Sophia's Programmatic GEO Direct-Brand SaaS Review Money Page.
 *
 * Zero visual DOM footprint (renders null) — 100% Zen Design OS V2 compliant.
 *
 * @module app/[locale]/review/[slug]/geo-review-webmcp-bridge
 */

import { useEffect } from 'react';
import type { GeoReviewPageModel } from '@/tree/affiliate/geo-landing/geo-affiliate-types';
import {
  buildGeoReviewWebMcpTools,
  validateWebMcpToolDefinitions,
  type WebMcpModelContext,
} from '@/tree/affiliate/geo-landing/geo-webmcp-tools';

interface GeoReviewWebMcpBridgeProps {
  readonly model: GeoReviewPageModel;
}

function resolveModelContext(): WebMcpModelContext | null {
  if (typeof document !== 'undefined') {
    const docContext = (document as unknown as { modelContext?: WebMcpModelContext }).modelContext;
    if (docContext && typeof docContext.registerTool === 'function') {
      return docContext;
    }
  }
  if (typeof navigator !== 'undefined') {
    const navContext = (navigator as unknown as { modelContext?: WebMcpModelContext }).modelContext;
    if (navContext && typeof navContext.registerTool === 'function') {
      return navContext;
    }
  }
  return null;
}

export function GeoReviewWebMcpBridge({ model }: GeoReviewWebMcpBridgeProps) {
  useEffect(() => {
    const modelContext = resolveModelContext();
    if (!modelContext?.registerTool) return;

    const tools = buildGeoReviewWebMcpTools(model);
    const validation = validateWebMcpToolDefinitions(tools, { strict: true });
    if (!validation.valid) return;

    const controller = new AbortController();
    const registeredNames: string[] = [];

    for (const tool of tools) {
      try {
        modelContext.registerTool(tool, { signal: controller.signal });
        registeredNames.push(tool.name);
      } catch {
        // Ignore single-tool registration failures on partial browser implementations
      }
    }

    return () => {
      controller.abort();
      if (typeof modelContext.unregisterTool === 'function') {
        for (const name of registeredNames) {
          try {
            modelContext.unregisterTool(name);
          } catch {
            // Ignore cleanup errors if signal already unregistered the tool
          }
        }
      }
    };
  }, [model]);

  return null;
}
