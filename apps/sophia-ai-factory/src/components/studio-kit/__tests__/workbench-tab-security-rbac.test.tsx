import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { WorkbenchTabSecurityRbac } from '../workbench-tab-security-rbac';

describe('WorkbenchTabSecurityRbac', () => {
  afterEach(() => {
    cleanup();
  });

  it('simulates RBAC field/action permissions and bot/ASN click-fraud shield in English', () => {
    render(<WorkbenchTabSecurityRbac locale="en" />);

    expect(screen.getByText('Security Policy Simulator')).toBeDefined();
    expect(screen.getByText('LOCKED (Fail-Closed)')).toBeDefined();
    expect(screen.getByText(/Publish campaign:/)).toBeDefined();
    expect(screen.getByText(/DENIED/)).toBeDefined();
    expect(screen.getByText(/BOT \(/)).toBeDefined();
    expect(screen.getByText('EXCLUDED FROM ANALYTICS (Redirect Allowed)')).toBeDefined();

    // VA Editor can edit script
    fireEvent.change(screen.getByLabelText('Select field to test edit permission'), {
      target: { value: 'script' },
    });
    expect(screen.getByText('ALLOWED')).toBeDefined();

    // Owner can publish and edit referralUrl
    fireEvent.change(screen.getByLabelText('Select workspace role'), {
      target: { value: 'owner' },
    });
    fireEvent.change(screen.getByLabelText('Select field to test edit permission'), {
      target: { value: 'referralUrl' },
    });
    expect(screen.getByText('ALLOWED')).toBeDefined();
    expect(screen.getByText(/Publish campaign:\s*ALLOWED/)).toBeDefined();

    // Human UA + residential ASN
    fireEvent.change(screen.getByLabelText('Sample User-Agent string'), {
      target: { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' },
    });
    expect(screen.getByText('HUMAN')).toBeDefined();

    fireEvent.change(screen.getByLabelText('Sample network ASN'), {
      target: { value: '45899' },
    });
    expect(screen.getByText('CLEAN RESIDENTIAL (Recorded)')).toBeDefined();
  });

  it('renders Vietnamese labels across locked, allowed, and clean residential states', () => {
    render(<WorkbenchTabSecurityRbac locale="vi" />);

    expect(screen.getByText('Mô Phỏng Chính Sách Bảo Mật')).toBeDefined();
    expect(screen.getByText('BỊ KHÓA (An toàn mặc định)')).toBeDefined();
    expect(screen.getByText(/TỪ CHỐI/)).toBeDefined();
    expect(screen.getByText('LOẠI KHỎI THỐNG KÊ (Vẫn chuyển hướng)')).toBeDefined();

    fireEvent.change(screen.getByLabelText('Chọn vai trò thành viên'), {
      target: { value: 'owner' },
    });
    expect(screen.getByText('CHO PHÉP')).toBeDefined();
    expect(screen.getByText(/Quyền xuất bản chiến dịch:\s*CHO PHÉP/)).toBeDefined();

    fireEvent.change(screen.getByLabelText('Nhập mã mạng ASN để kiểm tra'), {
      target: { value: '45899' },
    });
    expect(screen.getByText('NGƯỜI DÙNG THẬT (Ghi nhận)')).toBeDefined();
  });
});
