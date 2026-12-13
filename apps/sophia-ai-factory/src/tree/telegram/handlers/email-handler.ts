import { sendMessage } from '@/tree/telegram/handlers/utils';

export const UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE = [
  '🔒 *Account linking via /email is disabled for security.*',
  'Please link your Telegram account using a single-use pairing token from *Dashboard → Settings → Telegram* and send `/start <token>` here.',
  '',
  '🔒 *Liên kết tài khoản qua /email đã bị tắt để bảo mật.*',
  'Vui lòng tạo mã ghép nối dùng một lần tại *Bảng điều khiển → Cài đặt → Telegram* và gửi `/start <token>` tại đây.',
].join('\n');

/**
 * Kept as a no-op export for backwards compatibility with existing callers/tests.
 */
export function resetEmailDb(): void {
  // No database access: unverified /email linking is disabled.
}

/**
 * Handle /email command or legacy email input.
 * Unverified email-based account linking is disabled to prevent cross-tenant
 * Telegram hijacking; users must pair via a single-use web token (`/start <token>`).
 */
export async function handleEmail(chatId: string, _email: string): Promise<void> {
  await sendMessage(chatId, UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE);
}
