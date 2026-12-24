import React from 'react';
import { Clock, CheckCircle, XCircle, Shield, Upload, Loader2, Radio } from 'lucide-react';

export interface PublishJob {
  id: string;
  videoId: string;
  videoTitle: string;
  provider?: string;
  templateId: number;
  templateName: string;
  target: string;
  status:
    | 'pending'
    | 'scheduled'
    | 'uploading'
    | 'processing'
    | 'live'
    | 'sent'
    | 'failed'
    | 'pending_approval';
  createdAt: number;
  sentAt?: number;
  errorMessage?: string;
}

export const STATUS_CONFIG: Record<
  PublishJob['status'],
  { label: string; labelVi: string; icon: React.ReactNode; color: string; bg: string }
> = {
  pending: {
    label: 'Pending',
    labelVi: 'Đang chờ',
    icon: React.createElement(Clock, { className: 'w-4 h-4' }),
    color: 'text-on-tertiary-container',
    bg: 'bg-tertiary-container border-outline-variant/40',
  },
  scheduled: {
    label: 'Scheduled',
    labelVi: 'Đã lên lịch',
    icon: React.createElement(Clock, { className: 'w-4 h-4' }),
    color: 'text-on-primary-container',
    bg: 'bg-primary-container border-outline-variant/40',
  },
  uploading: {
    label: 'Uploading',
    labelVi: 'Đang tải lên',
    icon: React.createElement(Upload, { className: 'w-4 h-4' }),
    color: 'text-on-primary-container',
    bg: 'bg-primary-container border-outline-variant/40',
  },
  processing: {
    label: 'Processing',
    labelVi: 'Đang xử lý',
    icon: React.createElement(Loader2, { className: 'w-4 h-4 animate-spin' }),
    color: 'text-on-secondary-container',
    bg: 'bg-secondary-container border-outline-variant/40',
  },
  live: {
    label: 'Live',
    labelVi: 'Đã đăng',
    icon: React.createElement(Radio, { className: 'w-4 h-4' }),
    color: 'text-on-secondary-container',
    bg: 'bg-secondary-container border-outline-variant/40',
  },
  sent: {
    label: 'Sent',
    labelVi: 'Đã gửi',
    icon: React.createElement(CheckCircle, { className: 'w-4 h-4' }),
    color: 'text-on-surface',
    bg: 'bg-surface-container-high border-outline-variant/50',
  },
  failed: {
    label: 'Failed',
    labelVi: 'Thất bại',
    icon: React.createElement(XCircle, { className: 'w-4 h-4' }),
    color: 'text-on-error-container',
    bg: 'bg-error-container border-error/30',
  },
  pending_approval: {
    label: 'Approval Needed',
    labelVi: 'Cần phê duyệt',
    icon: React.createElement(Shield, { className: 'w-4 h-4' }),
    color: 'text-on-tertiary-container',
    bg: 'bg-tertiary-container border-tertiary/30',
  },
};
