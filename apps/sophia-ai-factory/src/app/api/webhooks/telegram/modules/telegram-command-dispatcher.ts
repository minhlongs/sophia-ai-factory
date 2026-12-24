import {
  handleStart,
  handleHelp,
  handleEmail,
  handleStatus,
  handleResults,
  handleSubscribe,
  handleDiscover,
  handleCampaignList,
  handleCampaignCancel,
  handleAnalytics,
  handlePayout,
} from '@/tree/telegram/telegram-command-handlers';
import {
  handleCampaign as handleCampaignFsm,
  handleConfirmCommand,
} from '@/tree/telegram/telegram-bot-campaign-handlers';
import { TelegramFSM } from '@/tree/telegram/telegram-fsm-state-manager';
import { sendTelegramMessage } from '@/tree/telegram/telegram-client';
import { handleNicheVideoTelegramCommand } from '@/tree/telegram/niche-video-telegram-handler';
import {
  handleConciergeAsk,
  handleConciergeStart,
} from '@/tree/telegram/handlers/concierge-handler';

const EXACT_COMMAND_HANDLERS = new Map<string, (chatId: string) => Promise<void>>([
  ['/help', handleHelp],
  ['/subscribe', handleSubscribe],
  ['/discover', handleDiscover],
  ['/confirm', handleConfirmCommand],
  ['/cancel', (chatId) => TelegramFSM.clearContext(chatId)],
  ['/analytics', handleAnalytics],
  ['/results', handleResults],
]);

const NICHE_VIDEO_PREFIXES = ['/niche_video', '/saas_video', '/crypto_video'] as const;

async function handleCampaignCommand(chatId: string, arg: string): Promise<void> {
  if (arg === 'list') {
    await handleCampaignList(chatId);
  } else if (arg.startsWith('cancel ')) {
    await handleCampaignCancel(chatId, arg.replace('cancel ', '').trim());
  } else if (arg === 'cancel') {
    await sendTelegramMessage(
      chatId,
      '⚠️ Usage: /campaign cancel <campaign_id>\n\nGet campaign IDs with: /campaign list',
    );
  } else {
    await handleCampaignFsm(chatId, arg);
  }
}

export async function dispatchTelegramCommand(chatId: string, text: string): Promise<void> {
  const exactHandler = EXACT_COMMAND_HANDLERS.get(text);
  if (exactHandler) {
    await exactHandler(chatId);
    return;
  }

  if (text.startsWith('/start concierge_')) {
    await handleConciergeStart(chatId, text.slice('/start concierge_'.length).trim());
    return;
  }
  if (text === '/ask' || text.startsWith('/ask ')) {
    await handleConciergeAsk(chatId, text.replace('/ask', '').trim());
    return;
  }
  if (text === '/start' || text.startsWith('/start ')) {
    await handleStart(chatId);
    return;
  }
  if (text.startsWith('/email')) {
    await handleEmail(chatId, text.replace('/email', '').trim());
    return;
  }
  if (text.startsWith('/campaign')) {
    await handleCampaignCommand(chatId, text.replace('/campaign', '').trim());
    return;
  }
  if (NICHE_VIDEO_PREFIXES.some((prefix) => text.startsWith(prefix))) {
    const cmd = text.split(' ')[0];
    await handleNicheVideoTelegramCommand(chatId, cmd, text.slice(cmd.length).trim(), `tg_${chatId}`);
    return;
  }
  if (text === '/status' || text.startsWith('/status ')) {
    await handleStatus(chatId, text.slice(7).trim() || undefined);
    return;
  }
  if (text === '/payout' || text.startsWith('/payout ')) {
    await handlePayout(chatId);
  }
}
