import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockHandleStart = vi.hoisted(() => vi.fn());
const mockHandleHelp = vi.hoisted(() => vi.fn());
const mockHandleEmail = vi.hoisted(() => vi.fn());
const mockHandleStatus = vi.hoisted(() => vi.fn());
const mockHandleResults = vi.hoisted(() => vi.fn());
const mockHandleSubscribe = vi.hoisted(() => vi.fn());
const mockHandleDiscover = vi.hoisted(() => vi.fn());
const mockHandleCampaignList = vi.hoisted(() => vi.fn());
const mockHandleCampaignCancel = vi.hoisted(() => vi.fn());
const mockHandleAnalytics = vi.hoisted(() => vi.fn());
const mockHandlePayout = vi.hoisted(() => vi.fn());
const mockHandleCampaignFsm = vi.hoisted(() => vi.fn());
const mockHandleConfirmCommand = vi.hoisted(() => vi.fn());
const mockClearContext = vi.hoisted(() => vi.fn());
const mockSendTelegramMessage = vi.hoisted(() => vi.fn());
const mockHandleNicheVideo = vi.hoisted(() => vi.fn());
const mockHandleConciergeAsk = vi.hoisted(() => vi.fn());
const mockHandleConciergeStart = vi.hoisted(() => vi.fn());

vi.mock('@/tree/telegram/telegram-command-handlers', () => ({
  handleStart: mockHandleStart,
  handleHelp: mockHandleHelp,
  handleEmail: mockHandleEmail,
  handleStatus: mockHandleStatus,
  handleResults: mockHandleResults,
  handleSubscribe: mockHandleSubscribe,
  handleDiscover: mockHandleDiscover,
  handleCampaignList: mockHandleCampaignList,
  handleCampaignCancel: mockHandleCampaignCancel,
  handleAnalytics: mockHandleAnalytics,
  handlePayout: mockHandlePayout,
}));

vi.mock('@/tree/telegram/telegram-bot-campaign-handlers', () => ({
  handleCampaign: mockHandleCampaignFsm,
  handleConfirmCommand: mockHandleConfirmCommand,
}));

vi.mock('@/tree/telegram/telegram-fsm-state-manager', () => ({
  TelegramFSM: { clearContext: mockClearContext },
}));

vi.mock('@/tree/telegram/telegram-client', () => ({
  sendTelegramMessage: mockSendTelegramMessage,
}));

vi.mock('@/tree/telegram/niche-video-telegram-handler', () => ({
  handleNicheVideoTelegramCommand: mockHandleNicheVideo,
}));

vi.mock('@/tree/telegram/handlers/concierge-handler', () => ({
  handleConciergeAsk: mockHandleConciergeAsk,
  handleConciergeStart: mockHandleConciergeStart,
}));

import { dispatchTelegramCommand } from '../telegram-command-dispatcher';

describe('dispatchTelegramCommand', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('dispatches exact commands including /help, /cancel, /results', async () => {
    await dispatchTelegramCommand('c1', '/help');
    expect(mockHandleHelp).toHaveBeenCalledWith('c1');

    await dispatchTelegramCommand('c1', '/cancel');
    expect(mockClearContext).toHaveBeenCalledWith('c1');

    await dispatchTelegramCommand('c1', '/results');
    expect(mockHandleResults).toHaveBeenCalledWith('c1');
  });

  it('dispatches concierge start, /ask, /start, and /email', async () => {
    await dispatchTelegramCommand('c1', '/start concierge_promo');
    expect(mockHandleConciergeStart).toHaveBeenCalledWith('c1', 'promo');

    await dispatchTelegramCommand('c1', '/ask how does payout work?');
    expect(mockHandleConciergeAsk).toHaveBeenCalledWith('c1', 'how does payout work?');

    await dispatchTelegramCommand('c1', '/start');
    expect(mockHandleStart).toHaveBeenCalledWith('c1');

    await dispatchTelegramCommand('c1', '/email user@example.com');
    expect(mockHandleEmail).toHaveBeenCalledWith('c1', 'user@example.com');
  });

  it('dispatches all /campaign variants', async () => {
    await dispatchTelegramCommand('c1', '/campaign list');
    expect(mockHandleCampaignList).toHaveBeenCalledWith('c1');

    await dispatchTelegramCommand('c1', '/campaign cancel camp-42');
    expect(mockHandleCampaignCancel).toHaveBeenCalledWith('c1', 'camp-42');

    await dispatchTelegramCommand('c1', '/campaign cancel');
    expect(mockSendTelegramMessage).toHaveBeenCalledWith('c1', expect.stringContaining('Usage:'));

    await dispatchTelegramCommand('c1', '/campaign weight-loss');
    expect(mockHandleCampaignFsm).toHaveBeenCalledWith('c1', 'weight-loss');
  });

  it('dispatches niche video commands, /status, /payout, and ignores unknown commands', async () => {
    await dispatchTelegramCommand('c1', '/saas_video AI CRM');
    expect(mockHandleNicheVideo).toHaveBeenCalledWith('c1', '/saas_video', 'AI CRM', 'tg_c1');

    await dispatchTelegramCommand('c1', '/status');
    expect(mockHandleStatus).toHaveBeenCalledWith('c1', undefined);

    await dispatchTelegramCommand('c1', '/status job-9');
    expect(mockHandleStatus).toHaveBeenCalledWith('c1', 'job-9');

    await dispatchTelegramCommand('c1', '/payout');
    expect(mockHandlePayout).toHaveBeenCalledWith('c1');

    await dispatchTelegramCommand('c1', '/unknown');
    expect(mockHandlePayout).toHaveBeenCalledTimes(1);
  });

  it('safely ignores Object.prototype property names without throwing', async () => {
    for (const protoKey of ['__proto__', 'constructor', 'hasOwnProperty', 'valueOf', 'toString']) {
      await expect(dispatchTelegramCommand('c1', protoKey)).resolves.toBeUndefined();
    }
    expect(mockHandleHelp).not.toHaveBeenCalled();
  });
});
