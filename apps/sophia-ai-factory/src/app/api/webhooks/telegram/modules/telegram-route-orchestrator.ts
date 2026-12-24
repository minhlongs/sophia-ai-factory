import { NextResponse } from 'next/server';
import { sendTelegramMessage } from '@/tree/telegram/telegram-client';
import { isAllowed, requestPairing } from '@/tree/telegram/pairing';
import { consumePairingToken } from '@/tree/telegram/pairing-token-service';
import { logger } from '@/seed/utils/logger-utility';
import { handleLeadGreeting } from '@/land/telegram-sales/qualification-service';
import { withMiddleware } from '@/tree/telegram/telegram-command-handlers';
import { getDbOrDeadLetter } from './telegram-dead-letter';
import { handleAdminPairing } from './telegram-admin-pairing';
import { dispatchTelegramCommand } from './telegram-command-dispatcher';
import type { TelegramUpdate } from './telegram-types';

const PUBLIC_COMMANDS = ['/version', '/help'] as const;
const SALES_COMMANDS = ['/demo', '/solo100', '/buy'] as const;
const SALES_DEEP_LINK_PREFIXES = ['vid_', 'ref_', 'demo_'] as const;

interface ParsedTelegramTextMessage {
  chatId: string;
  firstName: string;
  text: string;
  username?: string;
}

function extractIncomingTelegramMessage(body: TelegramUpdate): ParsedTelegramTextMessage | null {
  const message = body.message && typeof body.message === 'object' ? body.message : undefined;
  if (!message) return null;

  const rawChatId = message.chat?.id;
  const hasPrimitiveChatId =
    typeof rawChatId === 'number' || (typeof rawChatId === 'string' && rawChatId.length > 0);
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!text || !hasPrimitiveChatId) return null;

  return {
    chatId: String(rawChatId),
    firstName: typeof message.chat?.first_name === 'string' ? message.chat.first_name : '',
    text,
    username: message.from?.username,
  };
}

function isSalesDeepLinkArg(startArg: string | null): boolean {
  if (!startArg) return false;
  return (
    SALES_DEEP_LINK_PREFIXES.some((prefix) => startArg.startsWith(prefix)) ||
    startArg.toLowerCase().includes('solo100')
  );
}

async function handleWebPairingTokenStart(
  chatId: string,
  firstName: string,
  startArg: string,
  body: TelegramUpdate,
): Promise<NextResponse> {
  const db = await getDbOrDeadLetter('consume_pairing_token', `pairing_token_${startArg.slice(0, 50)}`, body);
  if (!db) return NextResponse.json({ error: 'Database temporarily unavailable' }, { status: 503 });
  const result = await consumePairingToken(db, startArg);
  if (result) {
    const db2 = await getDbOrDeadLetter('pairing_token_upsert', `pairing_token_upsert_${chatId}`, body);
    if (!db2) return NextResponse.json({ error: 'Database temporarily unavailable' }, { status: 503 });
    await db2.from('telegram_paired_chats').upsert({
      chat_id: chatId,
      first_name: firstName || null,
      paired_at: new Date().toISOString(),
      paired_by: result.userId,
    });
    await sendTelegramMessage(
      chatId,
      `✅ Đã kết nối! Xin chào ${firstName || 'bạn'}. Gõ /campaign để bắt đầu tạo video.\n\n` +
      `✅ Linked! Hi ${firstName || 'there'}. Type /campaign to start creating videos.`,
    );
  } else {
    await sendTelegramMessage(
      chatId,
      "❌ Mã kết nối không hợp lệ hoặc đã hết hạn. Vui lòng bấm \"Kết nối Telegram\" lại trên trang web.\n\n" +
      "❌ Pairing token is invalid or expired. Please click \"Connect Telegram\" again on the website.",
    );
  }
  return NextResponse.json({ ok: true });
}

async function handleUnpairedTelegramUser(
  db: Awaited<ReturnType<typeof getDbOrDeadLetter>>,
  chatId: string,
  firstName: string,
): Promise<NextResponse> {
  if (!db) {
    logger.error('[telegram-webhook] Cannot request pairing: database unavailable', { chatId });
    return NextResponse.json(
      { error: 'Database temporarily unavailable' },
      { status: 503 },
    );
  }
  const { code } = await requestPairing(db, chatId, firstName);
  await sendTelegramMessage(
    chatId,
    `Hi! To use Sophia bot, ask the admin to approve you.\n\nYour pairing code: \`${code}\`\n\n_Code expires in 15 minutes._\n\nMeanwhile you can run: /version, /help.`,
  );
  return NextResponse.json({ ok: true });
}

function isPublicTelegramCommand(text: string): boolean {
  return PUBLIC_COMMANDS.some((c) => text === c || text.startsWith(`${c} `));
}

async function tryHandleLeadGreeting(params: {
  chatId: string;
  firstName: string;
  text: string;
  startArg: string | null;
  username?: string;
  userIsPaired: boolean;
  isAdmin: boolean;
}): Promise<NextResponse | null> {
  const { chatId, firstName, text, startArg, username, userIsPaired, isAdmin } = params;
  const isSalesCommand = SALES_COMMANDS.some((cmd) => text.startsWith(cmd));
  if (isSalesDeepLinkArg(startArg) || isSalesCommand) {
    await handleLeadGreeting(
      chatId,
      firstName,
      startArg || (isSalesCommand ? text.slice(1) : null),
      username,
    );
    return NextResponse.json({ ok: true });
  }
  if (text === '/start' && !userIsPaired && !isAdmin) {
    await handleLeadGreeting(chatId, firstName, null, username);
    return NextResponse.json({ ok: true });
  }
  return null;
}

export async function processTelegramMessage(
  body: TelegramUpdate,
  adminChatId?: string,
): Promise<NextResponse> {
  const parsed = extractIncomingTelegramMessage(body);
  if (!parsed) {
    return NextResponse.json({ ok: true });
  }

  const { chatId, firstName, text, username } = parsed;
  const isAdmin = Boolean(adminChatId && chatId === adminChatId);

  if (isAdmin) {
    const adminResponse = await handleAdminPairing(chatId, text, body);
    if (adminResponse) return adminResponse;
  }

  const startArg: string | null =
    text.startsWith('/start ') ? text.slice(7).trim() : null;

  if (startArg && /^[a-f0-9]{32}$/i.test(startArg)) {
    return handleWebPairingTokenStart(chatId, firstName, startArg, body);
  }

  const db = await getDbOrDeadLetter('dm_check', `dm_check_${chatId}`, body);
  const userIsPaired = db ? await isAllowed(db, chatId) : false;

  const leadResponse = await tryHandleLeadGreeting({
    chatId,
    firstName,
    text,
    startArg,
    username,
    userIsPaired,
    isAdmin,
  });
  if (leadResponse) return leadResponse;

  if (!isAdmin && !isPublicTelegramCommand(text) && !userIsPaired) {
    return handleUnpairedTelegramUser(db, chatId, firstName);
  }

  await withMiddleware(chatId, async () => {
    await dispatchTelegramCommand(chatId, text);
  });

  return NextResponse.json({ ok: true });
}
