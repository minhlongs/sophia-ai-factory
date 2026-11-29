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
    color: 'text-yellow-600',
    bg: 'bg-yellow-50 border-yellow-200',
  },
  scheduled: {
    label: 'Scheduled',
    labelVi: 'Đã lên lịch',
    icon: React.createElement(Clock, { className: 'w-4 h-4' }),
    color: 'text-blue-600',
    bg: 'bg-blue-50 border-blue-200',
  },
  uploading: {
    label: 'Uploading',
    labelVi: 'Đang tải lên',
    icon: React.createElement(Upload, { className: 'w-4 h-4' }),
    color: 'text-indigo-600',
    bg: 'bg-indigo-50 border-indigo-200',
  },
  processing: {
    label: 'Processing',
    labelVi: 'Đang xử lý',
    icon: React.createElement(Loader2, { className: 'w-4 h-4 animate-spin' }),
    color: 'text-purple-600',
    bg: 'bg-purple-50 border-purple-200',
  },
  live: {
    label: 'Live',
    labelVi: 'Đã đăng',
    icon: React.createElement(Radio, { className: 'w-4 h-4' }),
    color: 'text-emerald-600',
    bg: 'bg-emerald-50 border-emerald-200',
  },
  sent: {
    label: 'Sent',
    labelVi: 'Đã gửi',
    icon: React.createElement(CheckCircle, { className: 'w-4 h-4' }),
    color: 'text-green-600',
    bg: 'bg-green-50 border-green-200',
  },
  failed: {
    label: 'Failed',
    labelVi: 'Thất bại',
    icon: React.createElement(XCircle, { className: 'w-4 h-4' }),
    color: 'text-red-600',
    bg: 'bg-red-50 border-red-200',
  },
  pending_approval: {
    label: 'Approval Needed',
    labelVi: 'Cần phê duyệt',
    icon: React.createElement(Shield, { className: 'w-4 h-4' }),
    color: 'text-orange-600',
    bg: 'bg-orange-50 border-orange-200',
  },
};
