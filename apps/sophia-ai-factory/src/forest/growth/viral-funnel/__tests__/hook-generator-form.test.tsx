import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HookGeneratorForm, type HookGeneratorFormProps } from '../hook-generator-form';

const makeProps = (overrides: Partial<HookGeneratorFormProps> = {}): HookGeneratorFormProps => ({
  isVi: false,
  genNiche: 'ai_automation',
  setGenNiche: vi.fn(),
  genArchetype: 'curiosity_gap',
  setGenArchetype: vi.fn(),
  genTopic: '',
  setGenTopic: vi.fn(),
  isGenerating: false,
  handleGenerateHooks: vi.fn().mockResolvedValue(undefined),
  ...overrides,
});

describe('HookGeneratorForm', () => {
  it('renders English form controls and forwards select, input, and submit events', () => {
    const props = makeProps();
    render(<HookGeneratorForm {...props} />);

    expect(screen.getByText('Target Niche')).toBeDefined();
    expect(screen.getByText('Hook Archetype')).toBeDefined();
    expect(screen.getByText('Custom Topic / Offer')).toBeDefined();

    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target: { value: 'ecommerce' } });
    expect(props.setGenNiche).toHaveBeenCalledWith('ecommerce');

    fireEvent.change(selects[1], { target: { value: 'shock_stat' } });
    expect(props.setGenArchetype).toHaveBeenCalledWith('shock_stat');

    const input = screen.getByPlaceholderText('e.g. 1-person AI stack...');
    fireEvent.change(input, { target: { value: 'Affiliate Video Kit' } });
    expect(props.setGenTopic).toHaveBeenCalledWith('Affiliate Video Kit');

    const submitBtn = screen.getByRole('button', { name: 'Generate Hook Variants' }) as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(false);
    fireEvent.click(submitBtn);
    expect(props.handleGenerateHooks).toHaveBeenCalledTimes(1);
  });

  it('renders loading state in English and localized Vietnamese copy for idle and generating states', () => {
    const { rerender } = render(
      <HookGeneratorForm {...makeProps({ isVi: false, isGenerating: true })} />,
    );
    const enLoadingBtn = screen.getByRole('button', { name: 'Generating...' }) as HTMLButtonElement;
    expect(enLoadingBtn.disabled).toBe(true);

    rerender(<HookGeneratorForm {...makeProps({ isVi: true, isGenerating: false })} />);
    expect(screen.getByText('Lĩnh Vực Mục Tiêu')).toBeDefined();
    expect(screen.getByText('Loại Hook (Tâm Lý)')).toBeDefined();
    expect(screen.getByText('Chủ Đề Hoặc Ưu Đãi')).toBeDefined();
    expect(screen.getByPlaceholderText('Ví dụ: Khóa học AI 1 người...')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Tạo Biến Thể Hook' })).toBeDefined();

    rerender(<HookGeneratorForm {...makeProps({ isVi: true, isGenerating: true })} />);
    const viLoadingBtn = screen.getByRole('button', { name: 'Đang Tạo...' }) as HTMLButtonElement;
    expect(viLoadingBtn.disabled).toBe(true);
  });
});
