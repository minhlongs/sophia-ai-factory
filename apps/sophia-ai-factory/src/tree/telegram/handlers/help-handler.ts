import { sendMessage } from '@/tree/telegram/handlers/utils'

/**
 * Handle /help command
 * Shows available commands and support information
 */
export async function handleHelp(chatId: string): Promise<void> {
  await sendMessage(
    chatId,
    `📚 *Available Commands:*

/start - Start fresh conversation
/help - Show this help message
/subscribe - Subscribe to premium plan
/discover - Find trending products
/email <your@email.com> - Link your Sophia account
/campaign <topic> - Create new campaign
/campaign list - List all your campaigns
/campaign cancel <id> - Stop a running campaign
/status - Check campaign status
/analytics - Campaign performance snapshot
/results - View campaign results
/missions - Recent missions
/ticket <mô tả> - Gửi yêu cầu hỗ trợ

🤖 *OpenClaw tool surface (100/100):*
/version - Deploy SHA + timestamp
/tier - Tài khoản + tier hiện tại
/quota - Quota usage vs limits
/affiliate - Affiliate stats
/videos [processing|completed|failed] - Trạng thái video
/handover - Onboarding milestones
/embed <videoId|body> - Build affiliate-embedded video description
/translate <toLang> <text> - Translate via your BYOK OpenRouter key
/clone-voice <Name>|<urls> - Clone voice via your BYOK ElevenLabs key
/seo-script <topic> [| kws] - Generate SEO-scored script (BYOK OpenRouter)
/publish <videoId> <channelId> <ISO_DATE> [caption] - Schedule auto-publish
/free100 <email> - Redeem FREE100 after pairing

🎬 *Web Studio & SOPs / Giao diện Web & Hướng dẫn:*
• \`/video-studio\` — De-AI 8-Node KOL Factory + 60fps WebCodecs Finisher (Nhà máy Video KOL De-AI + Master 60fps)
• \`/dashboard/docs/runbooks\` — 10 Operational SOPs (10 Tài liệu Vận hành Song ngữ)

*Need support?* Contact us at support@mekongmind.com`
  )
}
