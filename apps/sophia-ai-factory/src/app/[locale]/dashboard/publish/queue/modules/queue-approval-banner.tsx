import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface QueueApprovalBannerProps {
  title?: string;
  message?: string;
  note?: string;
}

export function QueueApprovalBanner({ title, message, note }: QueueApprovalBannerProps) {
  return (
    <div className="mb-6 rounded-2xl border border-tertiary/30 bg-tertiary-container p-4 text-on-tertiary-container font-body">
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="w-5 h-5 text-on-tertiary-container flex-shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="flex-1">
          <h3 className="font-headline font-semibold text-on-tertiary-container mb-1">
            {title || 'First Publish Requires Approval'}
          </h3>
          <p className="text-on-tertiary-container text-sm mb-2">
            {message ||
              'Your first WhatsApp publish requires explicit approval. Click "Approve" on the pending job to continue.'}
          </p>
          <p className="text-on-tertiary-container text-xs">
            {note || 'This is a one-time security measure to prevent accidental sends.'}
          </p>
        </div>
      </div>
    </div>
  );
}
