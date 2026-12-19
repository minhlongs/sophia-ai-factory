import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

const state = {
  currentHandover: { id: 'h_1' },
  certificate: { id: 'cert_1' },
  isAccepted: false,
};

vi.mock('../acceptance', () => {
  const passthrough = (name: string) => {
    function MockAcceptanceComponent(props: Record<string, unknown>) {
      if (name === 'DeliverablesGrid') {
        return <div data-testid="deliverables-grid">{String(props.vnRailsEnabled)}</div>;
      }
      return <div data-testid={name} />;
    }
    MockAcceptanceComponent.displayName = name;
    return MockAcceptanceComponent;
  };
  return {
    useAcceptanceSignoff: () => ({
      currentHandover: state.currentHandover,
      certificate: state.certificate,
      isAccepted: state.isAccepted,
      signerName: '',
      setSignerName: vi.fn(),
      signerEmail: '',
      setSignerEmail: vi.fn(),
      signerRole: '',
      setSignerRole: vi.fn(),
      confirmedStatements: [],
      legalConsent: false,
      setLegalConsent: vi.fn(),
      isSigning: false,
      signError: null,
      showFounderModal: false,
      setShowFounderModal: vi.fn(),
      copiedHash: false,
      canSubmit: false,
      handleCheckboxToggle: vi.fn(),
      handleSignAcceptance: vi.fn(),
      handleCopyHash: vi.fn(),
      handleDownloadMarkdown: vi.fn(),
      handleDownloadHtml: vi.fn(),
      handlePrintCertificate: vi.fn(),
    }),
    MilestoneTracker: passthrough('MilestoneTracker'),
    Day1HealthCard: passthrough('Day1HealthCard'),
    DeliverablesGrid: passthrough('DeliverablesGrid'),
    VerifiedCertificateCard: passthrough('VerifiedCertificateCard'),
    SignoffFormCard: passthrough('SignoffFormCard'),
    FounderTransferModal: passthrough('FounderTransferModal'),
  };
});
vi.mock('../handover-acceptance-header', () => ({
  HandoverAcceptanceHeader: () => <div data-testid="header" />,
}));

import { HandoverAcceptanceClient } from '../handover-acceptance-client';

afterEach(cleanup);

describe('HandoverAcceptanceClient', () => {
  it('defaults to vnRailsEnabled=false and shows the sign-off form when not accepted', () => {
    render(
      <HandoverAcceptanceClient
        handover={{ id: 'h_1' } as never}
        initialCertificate={null}
        locale="vi"
      />,
    );

    expect(screen.getByTestId('deliverables-grid').textContent).toBe('false');
    expect(screen.getByTestId('SignoffFormCard')).toBeDefined();
    expect(screen.queryByTestId('VerifiedCertificateCard')).toBeNull();
  });

  it('passes vnRailsEnabled=true and shows the certificate when accepted', () => {
    state.isAccepted = true;
    render(
      <HandoverAcceptanceClient
        handover={{ id: 'h_1' } as never}
        initialCertificate={{ id: 'cert_1' } as never}
        locale="vi"
        vnRailsEnabled
        onSignAction={vi.fn()}
      />,
    );
    state.isAccepted = false;

    expect(screen.getByTestId('deliverables-grid').textContent).toBe('true');
    expect(screen.getByTestId('VerifiedCertificateCard')).toBeDefined();
    expect(screen.queryByTestId('SignoffFormCard')).toBeNull();
  });
});
