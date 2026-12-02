'use client';

/**
 * Storage Settings Hook (Cloudflare R2 BYOS)
 * Manages loading, validation, masking, and persistence for R2 storage credentials.
 *
 * @module components/settings/use-storage-settings
 */

import { useState, useEffect, useCallback } from 'react';
import { useLocale } from 'next-intl';
import { useCsrfToken } from '@/seed/security/use-csrf-token';
import {
  type StorageFormData,
  INITIAL_STORAGE_FORM,
  MASKED_PLACEHOLDER,
  fetchStorageSettings,
  patchStorageSettings,
} from './storage-settings-api';

export { type StorageFormData, INITIAL_STORAGE_FORM, MASKED_PLACEHOLDER };

function useIsVi(): boolean {
  try {
    return useLocale() === 'vi';
  } catch {
    return false;
  }
}

export function useStorageSettings() {
  const isVi = useIsVi();
  const csrfHeaders = useCsrfToken();
  const [formData, setFormData] = useState<StorageFormData>(INITIAL_STORAGE_FORM);
  const [isMasked, setIsMasked] = useState<{ accessKey: boolean; secretKey: boolean }>({
    accessKey: true,
    secretKey: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    try {
      const loaded = await fetchStorageSettings();
      if (loaded) {
        setFormData(loaded.formData);
        setIsMasked(loaded.isMasked);
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: isVi ? 'Không thể tải cấu hình lưu trữ.' : 'Failed to load storage configuration.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isVi]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const updateField = (field: keyof StorageFormData, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === 'r2AccessKeyId') setIsMasked((m) => ({ ...m, accessKey: false }));
    if (field === 'r2SecretAccessKey') setIsMasked((m) => ({ ...m, secretKey: false }));
  };

  const toggleMask = (field: 'accessKey' | 'secretKey') => {
    setIsMasked((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const saveSettings = async (): Promise<boolean> => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      const result = await patchStorageSettings(formData, csrfHeaders);
      if (!result.ok) {
        setStatusMessage({
          type: 'error',
          text: isVi ? 'Không thể lưu cấu hình lưu trữ. Vui lòng thử lại.' : result.errorText,
        });
        return false;
      }

      setStatusMessage({
        type: 'success',
        text: isVi
          ? 'Đã lưu thông tin lưu trữ Cloudflare R2 thành công.'
          : 'Cloudflare R2 storage credentials saved successfully.',
      });
      setIsMasked(result.isMasked);
      return true;
    } catch {
      setStatusMessage({
        type: 'error',
        text: isVi ? 'Lỗi kết nối mạng khi lưu cấu hình lưu trữ.' : 'Network error saving storage settings.',
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    formData,
    isMasked,
    isLoading,
    isSaving,
    statusMessage,
    setStatusMessage,
    updateField,
    toggleMask,
    saveSettings,
    loadSettings,
  };
}
