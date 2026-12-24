import { beforeEach, describe, it, expect, vi } from 'vitest';
import { createNicheVideoCampaignPlan } from '@/tree/video/blueprints/niche-video-service';
import {
  synthesizeHumanUgcScriptWithByokLlm,
  clearUgcScriptSynthesisCache,
  buildAntiSlopDirectorSystemPrompt,
  OPENROUTER_UGC_MODEL_WATERFALL,
  parseLlmUgcScenesJson,
  containsAiSlopCliche,
} from '../index';

function buildPlan(locale: 'en' | 'vi' = 'en', productName = 'Notion AI') {
  const res = createNicheVideoCampaignPlan({
    niche: 'saas_global',
    blueprintId: 'saas_problem_agitation_solution',
    productName,
    productUrl: 'https://notion.so',
    jurisdiction: 'GLOBAL',
    affiliateCode: 'CREATOR10',
    locale,
  });
  if (!res.ok) throw new Error('Failed to build test plan');
  return res.value;
}

const VALID_LLM_PAYLOAD = JSON.stringify({
  scenes: [
    {
      role: 'hook',
      narrationText: '[skeptical] Wait — why did I spend two hours cleaning meeting notes before trying Notion AI?',
      onScreenText: '2 HRS -> 30 SEC',
    },
    {
      role: 'agitation',
      narrationText: 'Look at what happens when it pulls action items straight from a messy call transcript on the $10/mo Plus plan.',
      onScreenText: 'AUTO ACTION ITEMS',
    },
    {
      role: 'solution',
      narrationText: 'Honestly... it is the only note helper I still open every morning without forcing myself.',
      onScreenText: 'DAILY HABIT',
    },
    {
      role: 'cta',
      narrationText: 'I left Notion AI at https://aff.mekongmind.com/api/track/trk_1 with code SAVE20 — commission possible, #ad.',
      onScreenText: 'CODE: SAVE20',
    },
  ],
});

describe('synthesizeHumanUgcScriptWithByokLlm', () => {
  beforeEach(() => {
    clearUgcScriptSynthesisCache();
  });

  it('calls OpenRouter BYOK and sanitizes spoken #ad, commission possible, and raw URLs', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const lookupKeyFn = vi.fn(async (owner: string, provider: string) =>
      owner === 'org_1' && provider === 'openrouter'
        ? ({ status: 'FOUND', key: 'sk-or-test-key' } as const)
        : ({ status: 'NOT_CONFIGURED' } as const),
    );

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_1',
      tenantId: 'org_1',
      locale: 'en',
      options: {
        vanityCoupon: 'SAVE20',
        hybridFormat: true,
        proofCard: {
          title: 'Notion AI',
          pricingTier: '$10/mo Plus',
          proofBullets: ['Pulls action items from raw transcripts in seconds'],
        },
      },
      fetchImpl: fetchMock,
      lookupKeyFn,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(init.redirect).toBe('manual');
    const body = JSON.parse(String(init.body)) as { model: string; temperature: number; max_tokens: number };
    expect(body.model).toBe(OPENROUTER_UGC_MODEL_WATERFALL[0]);
    expect(body.temperature).toBe(0.72);
    expect(body.max_tokens).toBe(450);

    expect(script.scenes).toHaveLength(4);
    expect(script.scenes[0]?.narrationText).toContain('[skeptical]');
    expect(script.fullNarration.toLowerCase()).not.toContain('#ad');
    expect(script.fullNarration.toLowerCase()).not.toContain('commission possible');
    expect(script.fullNarration).not.toContain('https://');
    expect(script.fullNarration).toContain('SAVE20');
    expect(containsAiSlopCliche(script.fullNarration)).toBe(false);
  });

  it('waterfalls to the next OpenRouter model when the first returns AI clichés or HTTP 500', async () => {
    const clichePayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: 'I tested a dozen AI tools and this is a game-changer!' },
        { role: 'cta', narrationText: 'Check the pinned comment.' },
      ],
    });
    let callCount = 0;
    const fetchMock = vi.fn(async () => {
      callCount += 1;
      if (callCount === 1) {
        return new Response(JSON.stringify({ choices: [{ message: { content: clichePayload } }] }), { status: 200 });
      }
      if (callCount === 2) {
        return new Response('Upstream error', { status: 500 });
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_1',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter' ? { status: 'FOUND', key: 'sk-or-test' } : { status: 'NOT_CONFIGURED' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(containsAiSlopCliche(script.fullNarration)).toBe(false);
    expect(script.scenes[0]?.narrationText).toContain('[skeptical]');
  });

  it('falls back to direct Anthropic API when only an Anthropic BYOK key is configured', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ content: [{ type: 'text', text: VALID_LLM_PAYLOAD }] }), { status: 200 }),
    ) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_anthropic',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'anthropic' ? { status: 'FOUND', key: 'sk-ant-test' } : { status: 'NOT_CONFIGURED' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(script.scenes).toHaveLength(4);
  });

  it('gracefully falls back to anti-cliché offline natural script when no BYOK key or on redirect/error', async () => {
    const noKeyScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_none',
      locale: 'vi',
      options: { vanityCoupon: 'VIET20' },
      lookupKeyFn: async () => ({ status: 'NOT_CONFIGURED' }),
    });

    expect(noKeyScript.scenes.length).toBeGreaterThanOrEqual(4);
    expect(containsAiSlopCliche(noKeyScript.fullNarration)).toBe(false);
    expect(noKeyScript.fullNarration).not.toContain('#ad');
    expect(noKeyScript.fullNarration).not.toContain('hoa hồng');
    expect(noKeyScript.fullNarration).toContain('VIET20');

    const redirectFetch = vi.fn(async () => new Response(null, { status: 302, headers: { Location: 'https://evil.test' } })) as unknown as typeof fetch;
    const redirectFallback = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en', 'Cursor'),
      userId: 'user_redirect',
      locale: 'en',
      fetchImpl: redirectFetch,
      lookupKeyFn: async (_o, p) => (p === 'openrouter' ? { status: 'FOUND', key: 'sk-or-1' } : { status: 'NOT_CONFIGURED' }),
    });
    expect(containsAiSlopCliche(redirectFallback.fullNarration)).toBe(false);
    expect(redirectFallback.fullNarration.toLowerCase()).not.toContain('commission possible');
  });

  it('short-circuits OpenRouter on 401 auth failure and falls back at runtime to Anthropic when both keys exist', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('openrouter.ai')) {
        return new Response('Unauthorized', { status: 401 });
      }
      return new Response(JSON.stringify({ content: [{ type: 'text', text: VALID_LLM_PAYLOAD }] }), { status: 200 });
    }) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_dual_keys',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) => {
        if (provider === 'openrouter') return { status: 'FOUND', key: 'sk-or-bad-401' };
        if (provider === 'anthropic') return { status: 'FOUND', key: 'sk-ant-good' };
        return { status: 'NOT_CONFIGURED' };
      },
    });

    // Only 1 OpenRouter attempt (short-circuited on 401) + 1 Anthropic runtime fallback attempt
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(script.scenes).toHaveLength(4);
    expect(script.scenes[0]?.narrationText).toContain('[skeptical]');
  });

  it('parses fenced JSON with 2+ scenes and rejects 1-scene, invalid JSON, or cliché outputs', () => {
    const fenced =
      '```json\n{"scenes":[{"role":"hook","narrationText":"[curious] Quick check."},{"role":"cta","narrationText":"Link in bio."}]}\n```';
    expect(parseLlmUgcScenesJson(fenced)).toHaveLength(2);
    expect(parseLlmUgcScenesJson('{"scenes":[{"role":"hook","narrationText":"Only one scene."}]}')).toBeNull();
    expect(parseLlmUgcScenesJson('not json')).toBeNull();
    expect(parseLlmUgcScenesJson('{"scenes":[]}')).toBeNull();
    expect(parseLlmUgcScenesJson('{"scenes":[{"role":"hook","narrationText":"This will revolutionize everything."},{"role":"cta","narrationText":"Bio."}]}')).toBeNull();

    // Unknown roles normalize cleanly by position (hook -> agitation -> solution -> cta)
    const normalized = parseLlmUgcScenesJson(
      JSON.stringify({
        scenes: [
          { role: 'intro', narrationText: 'First beat' },
          { role: 'pain', narrationText: 'Second beat' },
          { role: 'demo', narrationText: 'Third beat' },
          { role: 'outro', narrationText: 'Final beat' },
        ],
      }),
    );
    expect(normalized?.map((s) => s.role)).toEqual(['hook', 'agitation', 'solution', 'cta']);
  });

  it('propagates external AbortSignal to abort in-flight fetch immediately without waterfall retries', async () => {
    const controller = new AbortController();
    let observedAborted = false;

    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const sig = init?.signal;
        if (!sig) {
          reject(new Error('Expected AbortSignal on fetch init'));
          return;
        }
        sig.addEventListener('abort', () => {
          observedAborted = true;
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    }) as unknown as typeof fetch;

    const promise = synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      productUrl: 'https://notion.so',
      userId: 'user_abort_1',
      tenantId: 'org_abort_1',
      signal: controller.signal,
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter' ? { status: 'FOUND', key: 'sk-or-abort-test' } : { status: 'NOT_CONFIGURED' },
    });

    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    controller.abort(new Error('DISPATCH_TIMEOUT'));

    const script = await promise;
    expect(observedAborted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(script.scenes.length).toBeGreaterThanOrEqual(4);
  });

  it('caches synthesized LLM scripts for 24h per tenant and isolates across tenants', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const lookupKeyFn = vi.fn(async (_owner: string, provider: string) =>
      provider === 'openrouter'
        ? ({ status: 'FOUND', key: 'sk-or-cache-key' } as const)
        : ({ status: 'NOT_CONFIGURED' } as const),
    );

    const first = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      productUrl: 'https://notion.so',
      userId: 'user_1',
      tenantId: 'tenant_alpha',
      locale: 'en',
      options: { winningHook: 'Stop wasting 2 hours', vanityCoupon: 'SAVE20' },
      fetchImpl: fetchMock,
      lookupKeyFn,
    });

    const second = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      productUrl: 'https://notion.so',
      userId: 'user_1',
      tenantId: 'tenant_alpha',
      locale: 'en',
      options: { winningHook: 'Stop wasting 2 hours', vanityCoupon: 'SAVE20' },
      fetchImpl: fetchMock,
      lookupKeyFn,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second.fullNarration).toBe(first.fullNarration);

    // Different tenant must NOT reuse tenant_alpha's cached script
    await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      productUrl: 'https://notion.so',
      userId: 'user_2',
      tenantId: 'tenant_beta',
      locale: 'en',
      options: { winningHook: 'Stop wasting 2 hours', vanityCoupon: 'SAVE20' },
      fetchImpl: fetchMock,
      lookupKeyFn,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tightens spoken UGC director prompt to 52-68 words (~19-23s) with <= 11-word Scene-1 hook and coupon fidelity lock', () => {
    const prompt = buildAntiSlopDirectorSystemPrompt('en');
    expect(prompt).toContain('52-68 words');
    expect(prompt).toContain('19-23s');
    expect(prompt).toContain('<= 11 words');
    expect(prompt).toContain('NEVER alter digits');
    expect(prompt).toContain('Bạn có tin không?');
  });

  it('deterministically locks hallucinated Voice25 -> VOICE22 and injects missing coupon on CTA scene', async () => {
    const hallucinatedCouponPayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: '[skeptical] Hai tiếng thu âm tay, giờ ElevenLabs xong ba phút.' },
        { role: 'agitation', narrationText: 'Nhìn thẳng màn hình thực tế phía trên này để xem tốc độ đọc.' },
        { role: 'solution', narrationText: 'Mỗi tuần mình dư hẳn nửa ngày nhờ không còn ngồi thu lại từng câu.' },
        { role: 'cta', narrationText: 'Thử ngay với mã Voice25 ở phần bình luận nhé.' },
      ],
    });
    const fetchMockHallucinated = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: hallucinatedCouponPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const fixedScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_coupon_fix',
      tenantId: 'org_coupon_fix',
      locale: 'vi',
      options: { vanityCoupon: 'VOICE22' },
      fetchImpl: fetchMockHallucinated,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-fix' }
          : { status: 'NOT_CONFIGURED' },
    });

    expect(fixedScript.scenes[3]?.narrationText).toBe(
      'Thử ngay với mã VOICE22 ở phần bình luận nhé.',
    );

    // Code:-prefixed vanityCoupon does NOT duplicate CTA or leak "Code:" into speech
    const codePrefixedScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_coupon_code_prefix',
      tenantId: 'org_coupon_code_prefix',
      locale: 'vi',
      options: { vanityCoupon: 'Code: VOICE22' },
      fetchImpl: fetchMockHallucinated,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-prefix' }
          : { status: 'NOT_CONFIGURED' },
    });
    expect(codePrefixedScript.scenes[3]?.narrationText).toBe(
      'Thử ngay với mã VOICE22 ở phần bình luận nhé.',
    );
    expect(codePrefixedScript.scenes[3]?.narrationText).not.toContain('Code:');

    // Raw URL vanityCoupon is never injected into spoken CTA
    const rawUrlCouponScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_coupon_raw_url',
      tenantId: 'org_coupon_raw_url',
      locale: 'vi',
      options: { vanityCoupon: 'https://aff.example.com/promo' },
      fetchImpl: fetchMockHallucinated,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-url' }
          : { status: 'NOT_CONFIGURED' },
    });
    expect(rawUrlCouponScript.scenes[3]?.narrationText).not.toContain('https://');

    // Missing coupon in LLM CTA -> deterministically appended for VI, EN, and global locales
    const missingCouponViPayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: '[skeptical] Hai tiếng thu âm tay, giờ ElevenLabs xong ba phút.' },
        { role: 'agitation', narrationText: 'Nhìn thẳng màn hình thực tế phía trên này để xem tốc độ đọc.' },
        { role: 'solution', narrationText: 'Mỗi tuần mình dư hẳn nửa ngày nhờ không còn ngồi thu lại từng câu.' },
        { role: 'cta', narrationText: 'Bấm link mình ghim ở bình luận đầu để tự test nhé' },
      ],
    });
    const fetchMockMissingVi = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: missingCouponViPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const injectedViScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_coupon_inject_vi',
      tenantId: 'org_coupon_inject_vi',
      locale: 'vi',
      options: { vanityCoupon: 'VOICE22' },
      fetchImpl: fetchMockMissingVi,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-vi' }
          : { status: 'NOT_CONFIGURED' },
    });
    expect(injectedViScript.scenes[3]?.narrationText).toContain('Nhập mã VOICE22 ở bình luận đầu nhé.');

    const missingCouponEnPayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: '[curious] Two hours of manual edits cut to three minutes.' },
        { role: 'agitation', narrationText: 'Watch the live screen right above me process the full clip.' },
        { role: 'solution', narrationText: 'I saved six hours every single week on client delivery.' },
        { role: 'cta', narrationText: 'Tap the link in the pinned comment to test it.' },
      ],
    });
    const fetchMockMissingEn = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: missingCouponEnPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const injectedEnScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en', 'ElevenLabs'),
      userId: 'user_coupon_inject_en',
      tenantId: 'org_coupon_inject_en',
      locale: 'en',
      options: { vanityCoupon: 'VOICE22' },
      fetchImpl: fetchMockMissingEn,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-en' }
          : { status: 'NOT_CONFIGURED' },
    });
    expect(injectedEnScript.scenes[3]?.narrationText).toContain(
      'Use code VOICE22 in the pinned comment.',
    );

    const missingCouponJaPayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: '[curious] 毎朝2時間の作業が3分で終わる。' },
        { role: 'agitation', narrationText: '上の実際の画面を見て、自動で処理されるよ。' },
        { role: 'solution', narrationText: '週に6時間も浮いて本当に助かってる。' },
        { role: 'cta', narrationText: '固定コメントのリンクから試してみて。' },
      ],
    });
    const fetchMockMissingJa = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: missingCouponJaPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const injectedJaScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en', 'ElevenLabs'),
      userId: 'user_coupon_inject_ja',
      tenantId: 'org_coupon_inject_ja',
      locale: 'ja',
      options: { vanityCoupon: 'VOICE22' },
      fetchImpl: fetchMockMissingJa,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-coupon-ja' }
          : { status: 'NOT_CONFIGURED' },
    });
    expect(injectedJaScript.scenes[3]?.narrationText).toContain('(VOICE22)');
  });

  it('rejects mixed EN/VI LLM JSON output in parseLlmUgcScenesJson when locale=vi and falls back to pure VI', async () => {
    const mixedViPayload = JSON.stringify({
      scenes: [
        {
          role: 'hook',
          narrationText: 'Most solo operators burn $500+ a month on disconnected AI tools.',
        },
        {
          role: 'cta',
          narrationText: 'Nhập mã VOICE22 ở bình luận đầu nhé.',
        },
      ],
    });
    expect(parseLlmUgcScenesJson(mixedViPayload, 'vi', ['ElevenLabs', 'VOICE22'])).toBeNull();

    const brochureViPayload = JSON.stringify({
      scenes: [
        {
          role: 'hook',
          narrationText: 'Bạn có tin không? Giọng nói AI có thể tự nhiên hơn bạn nghĩ.',
        },
        {
          role: 'cta',
          narrationText: 'Nhập mã VOICE22 ở bình luận đầu nhé.',
        },
      ],
    });
    expect(parseLlmUgcScenesJson(brochureViPayload, 'vi', ['ElevenLabs', 'VOICE22'])).toBeNull();

    const fetchMockMixed = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: mixedViPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const fallbackScript = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('vi', 'ElevenLabs'),
      userId: 'user_mixed_reject',
      tenantId: 'org_mixed_reject',
      locale: 'vi',
      options: { vanityCoupon: 'VOICE22' },
      fetchImpl: fetchMockMixed,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-mixed-reject' }
          : { status: 'NOT_CONFIGURED' },
    });

    expect(fallbackScript.fullNarration).not.toContain('Most solo operators');
    expect(fallbackScript.fullNarration).toContain('VOICE22');
  });

  it('expires cached scripts after 24h, clones scenes safely, and never caches fallback scripts', async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn(async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ) as unknown as typeof fetch;

      const lookupKeyFn = vi.fn(async (_owner: string, provider: string) =>
        provider === 'openrouter'
          ? ({ status: 'FOUND', key: 'sk-or-ttl-key' } as const)
          : ({ status: 'NOT_CONFIGURED' } as const),
      );

      const first = await synthesizeHumanUgcScriptWithByokLlm({
        plan: buildPlan('en'),
        productUrl: 'https://notion.so',
        tenantId: 'tenant_ttl',
        locale: 'en',
        fetchImpl: fetchMock,
        lookupKeyFn,
      });

      // Mutate returned scenes to verify cache returns isolated clones
      first.scenes[0]!.narrationText = 'MUTATED';

      const second = await synthesizeHumanUgcScriptWithByokLlm({
        plan: buildPlan('en'),
        productUrl: 'https://notion.so',
        tenantId: 'tenant_ttl',
        locale: 'en',
        fetchImpl: fetchMock,
        lookupKeyFn,
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(second.scenes[0]?.narrationText).not.toBe('MUTATED');

      // Advance past 24h TTL -> cache expires and triggers a fresh fetch
      vi.advanceTimersByTime(24 * 60 * 60 * 1000 + 1);
      await synthesizeHumanUgcScriptWithByokLlm({
        plan: buildPlan('en'),
        productUrl: 'https://notion.so',
        tenantId: 'tenant_ttl',
        locale: 'en',
        fetchImpl: fetchMock,
        lookupKeyFn,
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);

      // Failed LLM calls fall back offline and are NOT cached
      const failFetchSpy = vi.fn(async () => new Response('Server error', { status: 500 }));
      const failFetch = failFetchSpy as unknown as typeof fetch;
      await synthesizeHumanUgcScriptWithByokLlm({
        plan: buildPlan('en'),
        productUrl: 'https://notion.so',
        tenantId: 'tenant_fallback_nocache',
        locale: 'en',
        fetchImpl: failFetch,
        lookupKeyFn,
      });
      const callsAfterFirstFail = failFetchSpy.mock.calls.length;
      await synthesizeHumanUgcScriptWithByokLlm({
        plan: buildPlan('en'),
        productUrl: 'https://notion.so',
        tenantId: 'tenant_fallback_nocache',
        locale: 'en',
        fetchImpl: failFetch,
        lookupKeyFn,
      });
      expect(failFetchSpy.mock.calls.length).toBeGreaterThan(callsAfterFirstFail);
    } finally {
      vi.useRealTimers();
    }
  });

  it('falls back to 1-Key FAL_KEY OpenRouter router when openrouter and anthropic are not configured', async () => {
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_onekey_fal',
      tenantId: 'org_onekey_fal',
      locale: 'en',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'fal-ai'
          ? { status: 'FOUND', key: 'fal-unified-secret' }
          : { status: 'NOT_CONFIGURED' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(url).toBe('https://fal.run/openrouter/router/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Key fal-unified-secret');
    expect(init.redirect).toBe('manual');
    const body = JSON.parse(String(init.body)) as { model: string };
    expect(body.model).toBe(OPENROUTER_UGC_MODEL_WATERFALL[0]);
    expect(script.scenes).toHaveLength(4);
    expect(script.scenes[0]?.narrationText).toContain('[skeptical]');
  });

  it('prefers dedicated openrouter key over fal-ai and fails over to fal-ai on openrouter 401', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('openrouter.ai')) {
        return new Response('Unauthorized', { status: 401 });
      }
      return new Response(JSON.stringify({ choices: [{ message: { content: VALID_LLM_PAYLOAD } }] }), {
        status: 200,
      });
    }) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_or_to_fal',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) => {
        if (provider === 'openrouter') return { status: 'FOUND', key: 'sk-or-expired-401' };
        if (provider === 'fal-ai') return { status: 'FOUND', key: 'fal-fallback-good' };
        return { status: 'NOT_CONFIGURED' };
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBe(
      'https://openrouter.ai/api/v1/chat/completions',
    );
    expect((fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[1]?.[0]).toBe(
      'https://fal.run/openrouter/router/openai/v1/chat/completions',
    );
    expect(script.scenes).toHaveLength(4);
  });

  it('injects native director prompt rule and native CTA sanitization for global locales (ja, de)', async () => {
    const jaPayload = JSON.stringify({
      scenes: [
        { role: 'hook', narrationText: '[curious] このツール知ってた？', onScreenText: '知ってた？' },
        { role: 'agitation', narrationText: '実際のダッシュボードを見て。', onScreenText: '実際の画面' },
        { role: 'solution', narrationText: '3分で設定完了したよ。', onScreenText: '3分で完了' },
        {
          role: 'cta',
          narrationText: '今すぐ https://aff.mekongmind.com/api/track/jp1 をチェック。',
          onScreenText: '固定コメントへ',
        },
      ],
    });
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ choices: [{ message: { content: jaPayload } }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    ) as unknown as typeof fetch;

    const script = await synthesizeHumanUgcScriptWithByokLlm({
      plan: buildPlan('en'),
      userId: 'user_global_ja',
      tenantId: 'org_global_ja',
      locale: 'ja',
      fetchImpl: fetchMock,
      lookupKeyFn: async (_owner, provider) =>
        provider === 'openrouter'
          ? { status: 'FOUND', key: 'sk-or-ja-test' }
          : { status: 'NOT_CONFIGURED' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [
      string,
      RequestInit,
    ];
    const reqBody = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>;
    };
    expect(reqBody.messages[0]?.content).toContain('日本語');
    expect(reqBody.messages[1]?.content).toContain('Native output language: 日本語 (ja)');
    expect(script.scenes[3]?.narrationText).toContain('固定コメントのリンクから');
    expect(script.scenes[3]?.narrationText).not.toContain('/api/track/');
  });
});
