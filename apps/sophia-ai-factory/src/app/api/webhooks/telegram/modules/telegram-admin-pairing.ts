import { NextResponse } from 'next/server';
import { sendTelegramMessage } from '@/tree/telegram/telegram-client';
import { approvePairing, listPaired, revokePairing } from '@/tree/telegram/pairing';
import { getDbOrDeadLetter } from './telegram-dead-letter';
import type { TelegramUpdate } from './telegram-types';

async function handlePairApprove(
  chatId: string,
  code: string,
  body: TelegramUpdate,
): Promise<NextResponse> {
  if (!code) {
    await sendTelegramMessage(chatId, 'Usage: /pair\\_approve <CODE>');
    return NextResponse.json({ ok: true });
  }
  const db = await getDbOrDeadLetter('pair_approve', `pair_approve_${code}`, body);
  if (!db) return NextResponse.json({ error: 'Database temporarily unavailable' }, { status: 503 });
  const result = await approvePairing(db, code, chatId);
  if (!result) {
    await sendTelegramMessage(chatId, 'Code not found or expired.');
    return NextResponse.json({ ok: true });
  }
  await sendTelegramMessage(chatId, `Approved. Chat \`${result.chatId}\` added.`);
  await sendTelegramMessage(result.chatId, 'You have been approved! Send /start to begin.');
  return NextResponse.json({ ok: true });
}

async function handlePairList(chatId: string, body: TelegramUpdate): Promise<NextResponse> {
  const db = await getDbOrDeadLetter('pair_list', `pair_list_${chatId}`, body);
  if (!db) return NextResponse.json({ error: 'Database temporarily unavailable' }, { status: 503 });
  const rows = await listPaired(db);
  if (rows.length === 0) {
    await sendTelegramMessage(chatId, 'No paired chats.');
    return NextResponse.json({ ok: true });
  }
  const lines = rows.map(
    (r) => `• \`${r.chat_id}\` ${r.first_name ?? '—'} (${r.paired_at.slice(0, 10)})`,
  );
  await sendTelegramMessage(chatId, `*Paired chats:*\n${lines.join('\n')}`);
  return NextResponse.json({ ok: true });
}

async function handlePairRevoke(
  chatId: string,
  targetId: string,
  body: TelegramUpdate,
): Promise<NextResponse> {
  if (!targetId) {
    await sendTelegramMessage(chatId, 'Usage: /pair\\_revoke <CHAT\\_ID>');
    return NextResponse.json({ ok: true });
  }
  const db = await getDbOrDeadLetter('pair_revoke', `pair_revoke_${targetId}`, body);
  if (!db) return NextResponse.json({ error: 'Database temporarily unavailable' }, { status: 503 });
  const removed = await revokePairing(db, targetId);
  await sendTelegramMessage(
    chatId,
    removed ? `Revoked \`${targetId}\`.` : `Chat \`${targetId}\` not found.`,
  );
  return NextResponse.json({ ok: true });
}

export async function handleAdminPairing(
  chatId: string,
  text: string,
  body: TelegramUpdate,
): Promise<NextResponse | null> {
  if (text.startsWith('/pair_approve')) {
    return handlePairApprove(chatId, text.replace('/pair_approve', '').trim(), body);
  }
  if (text === '/pair_list') {
    return handlePairList(chatId, body);
  }
  if (text.startsWith('/pair_revoke')) {
    return handlePairRevoke(chatId, text.replace('/pair_revoke', '').trim(), body);
  }
  return null;
}
