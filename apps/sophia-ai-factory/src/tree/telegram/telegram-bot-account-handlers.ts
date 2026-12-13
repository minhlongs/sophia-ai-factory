/**
 * Telegram bot account command handlers
 *
 * Handles /start, /help, /email commands for account linking and onboarding.
 */

import { sendTelegramMessage } from '@/tree/telegram/telegram-client';
import { UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE } from '@/tree/telegram/handlers/email-handler';

export async function handleStart(chatId: string) {
  const message = `
👋 *Welcome to Sophia AI Factory Bot!*

I can help you manage your AI video campaigns directly from Telegram.

*First step:* Link your account from *Dashboard → Settings → Telegram* and send your single-use pairing token:
\`/start <token>\`

*Available commands:*
/start - Show this welcome message
/campaign <topic> - Start a new campaign
/campaign list - List all your campaigns
/campaign cancel <id> - Stop a running campaign
/status - Check progress of active campaigns
/analytics - Campaign performance snapshot
/results - Get links to your completed videos
/help - Show all commands
`
  await sendTelegramMessage(chatId, message)
}

export async function handleHelp(chatId: string) {
  const message = `
*Sophia AI Factory Bot Commands:*

• /start <token> - Welcome & link your Sophia account with a pairing token
• /campaign <topic> - Create a new video campaign (e.g., "/campaign Eco-friendly gadgets")
• /campaign list - List all your campaigns
• /campaign cancel <id> - Stop a running campaign
• /status - Check status of running campaigns
• /analytics - Campaign performance snapshot
• /results - View your completed campaigns
• /help - Show this list
`
  await sendTelegramMessage(chatId, message)
}

export async function handleEmail(chatId: string, _email: string) {
  await sendTelegramMessage(chatId, UNVERIFIED_EMAIL_LINK_DISABLED_MESSAGE)
}

export async function handleUnknown(chatId: string) {
  await sendTelegramMessage(chatId, "❓ Unknown command. Try /help to see available commands.")
}
