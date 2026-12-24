/**
 * Affiliate Video Blueprints — Tech, Home, Travel & Education Niches (5 of 10)
 *
 * Covers: ai_saas_tools, consumer_tech, home_kitchen, travel_edc, online_education.
 * Layer: tree (domain reusable logic)
 * @module tree/video/blueprints/catalog-tech-lifestyle
 */

import {
  buildShortFormPacing,
  type AffiliateVideoBlueprint,
} from './affiliate-blueprint-schema';

export const TECH_AND_LIFESTYLE_BLUEPRINTS: readonly AffiliateVideoBlueprint[] = [
  {
    id: 'aff_ai_saas_workflow_roi',
    niche: 'ai_saas_tools',
    nicheLabel: 'AI / SaaS Tools',
    title: 'AI SaaS 10x Workflow Automation ROI Breakdown',
    targetAudience: 'Solo founders, digital agencies, and productivity creators',
    hookStyle: 'PROBLEM_AGITATION_SOLUTION',
    hookTemplates: [
      'Stop paying 4 subscriptions when this one AI tool automates your entire week.',
      'I cut 11 hours of manual client reporting down to 6 minutes with {{productName}}.',
    ],
    defaultDurationSec: 45,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Still doing {{painTask}} manually? Here is the faster AI workflow.', visualDirection: 'Split screen clock ticking vs fast automated dashboard output', onScreenText: '11 HRS -> 6 MIN (#ad)' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 14, scriptTemplate: 'Most teams burn $300+/month stitching together brittle tools that still need manual cleanup.', visualDirection: 'Rapid scroll of messy spreadsheets and error notifications', onScreenText: 'Tool sprawl costs $$$' },
      { beatIndex: 2, label: 'demo_proof', startSec: 14, endSec: 35, scriptTemplate: 'Watch {{productName}} turn one prompt into a finished deliverable in under 20 seconds.', visualDirection: 'Crisp screen recording with zoom callouts on key output metrics', onScreenText: 'Live 20-sec demo' },
      { beatIndex: 3, label: 'offer_cta', startSec: 35, endSec: 45, scriptTemplate: 'Affiliate partner link in the pinned comment gives you {{offerDetail}}. #ad', visualDirection: 'Clean end-card pointing to pinned comment / bio link', onScreenText: 'Link in comment #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Quick disclosure: I am an affiliate partner and may earn a commission at no extra cost to you.',
      onScreenOverlay: '#ad | Affiliate Partner Link',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Automate {{painTask}} with {{productName}} — try the partner link below. #ad #affiliate',
    platformPacing: buildShortFormPacing(45, 40, 45),
    affiliateNetworks: ['PartnerStack', 'Impact', 'FirstPromoter'],
  },
  {
    id: 'aff_consumer_tech_desk_upgrade',
    niche: 'consumer_tech',
    nicheLabel: 'Consumer Tech',
    title: '60-Second Consumer Tech Side-by-Side Hands-On Test',
    targetAudience: 'Tech enthusiasts, remote workers, and gadget buyers',
    hookStyle: 'SIDE_BY_SIDE_DEMO',
    hookTemplates: [
      'This $49 desk gadget outperformed a $250 flagship in my real-world stress test.',
      'Before you buy another USB-C hub, watch this 30-second speed benchmark.',
    ],
    defaultDurationSec: 45,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Is {{productName}} actually worth the hype? Let us run a real test.', visualDirection: 'Close-up macro B-roll unboxing with crisp audio click', onScreenText: 'Worth the hype? #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 13, scriptTemplate: 'Cheap alternatives overheat, throttle transfer speeds, and die within 90 days.', visualDirection: 'Thermal camera or speed meter drop comparison shot', onScreenText: 'Why cheap gear fails' },
      { beatIndex: 2, label: 'demo_proof', startSec: 13, endSec: 36, scriptTemplate: 'Here are three measured specs on {{productName}}: speed, build quality, and daily reliability.', visualDirection: 'On-screen benchmark overlay with real hardware footage', onScreenText: 'Verified benchmark' },
      { beatIndex: 3, label: 'offer_cta', startSec: 36, endSec: 45, scriptTemplate: 'Check the tagged affiliate link for today’s price and full spec sheet. #ad', visualDirection: 'Product beauty shot with affiliate badge overlay', onScreenText: 'Check link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Disclosure: affiliate links in description earn a small commission if you buy.',
      onScreenOverlay: '#ad | Affiliate Review',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Hands-on benchmark of {{productName}} — full specs via our affiliate link. #ad #affiliate',
    platformPacing: buildShortFormPacing(45, 42, 45),
    affiliateNetworks: ['Amazon Associates', 'CJ Affiliate', 'Impact'],
  },
  {
    id: 'aff_home_kitchen_time_saver',
    niche: 'home_kitchen',
    nicheLabel: 'Home / Kitchen',
    title: 'Home & Kitchen Problem-Solver Demo',
    targetAudience: 'Busy households, home cooks, and apartment organizers',
    hookStyle: 'BEFORE_AFTER_TRANSFORM',
    hookTemplates: [
      'This tiny kitchen upgrade saves me 20 minutes of cleanup every single night.',
      'My tiny countertop went from cluttered chaos to spotless in 30 seconds.',
    ],
    defaultDurationSec: 40,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 3.5, scriptTemplate: 'Watch how {{productName}} solves the most annoying kitchen mess in seconds.', visualDirection: 'Fast before-and-after wipe transition on kitchen counter', onScreenText: '20-min saver #ad' },
      { beatIndex: 1, label: 'problem', startSec: 3.5, endSec: 12, scriptTemplate: 'Bulky gadgets sit in drawers because they take longer to wash than to use.', visualDirection: 'Overstuffed kitchen drawer B-roll', onScreenText: 'No bulky cleanup' },
      { beatIndex: 2, label: 'demo_proof', startSec: 12, endSec: 32, scriptTemplate: 'One rinse, compact storage, and real everyday durability with {{productName}}.', visualDirection: 'Overhead POV cooking and 5-second rinse demonstration', onScreenText: 'Real daily test' },
      { beatIndex: 3, label: 'offer_cta', startSec: 32, endSec: 40, scriptTemplate: 'Grab {{productName}} through my affiliate link in the caption. #ad', visualDirection: 'Clean organized kitchen final shot', onScreenText: 'Shop link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Paid partner disclosure: I earn a commission from qualifying affiliate purchases.',
      onScreenOverlay: '#ad | Commissions Earned',
      placement: 'persistent_banner',
    },
    defaultCaptionTemplate: 'Everyday kitchen upgrade: {{productName}} demo and affiliate link. #ad #commissionsearned',
    platformPacing: buildShortFormPacing(40, 35, 40),
    affiliateNetworks: ['Amazon Associates', 'ShareASale', 'LTK'],
  },
  {
    id: 'aff_travel_edc_packing_system',
    niche: 'travel_edc',
    nicheLabel: 'Travel / EDC',
    title: 'Carry-On Travel & Everyday Carry Efficiency Kit',
    targetAudience: 'Frequent flyers, digital nomads, and minimalist commuters',
    hookStyle: 'TOP_3_COMPARISON',
    hookTemplates: [
      '3 carry-on EDC essentials that eliminated checked baggage fees on every trip.',
      'Never lose a charger or passport at airport security again with this setup.',
    ],
    defaultDurationSec: 45,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'One bag, zero checked-bag fees: here is why {{productName}} stays in my carry-on.', visualDirection: 'Flat-lay EDC gear snap transition into backpack', onScreenText: 'One-bag EDC #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 14, scriptTemplate: 'Tangled cables and oversized bags turn every layover into a scramble.', visualDirection: 'Airport gate packing struggle B-roll', onScreenText: 'Stop overpacking' },
      { beatIndex: 2, label: 'demo_proof', startSec: 14, endSec: 35, scriptTemplate: 'See how {{productName}} fits under any budget airline seat with instant access pockets.', visualDirection: 'Quick-zip pocket tour and under-seat fit proof', onScreenText: 'Fits any carry-on' },
      { beatIndex: 3, label: 'offer_cta', startSec: 35, endSec: 45, scriptTemplate: 'Full travel gear list is linked via our affiliate partner page. #ad', visualDirection: 'Airport departure lounge closing shot', onScreenText: 'Gear list #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate'],
      spokenCue: 'Affiliate disclosure: links below are partner links that support this channel.',
      onScreenOverlay: '#ad | Affiliate Gear List',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Carry-on EDC essentials featuring {{productName}} — affiliate links inside. #ad #affiliate',
    platformPacing: buildShortFormPacing(45, 40, 45),
    affiliateNetworks: ['AvantLink', 'Amazon Associates', 'Impact'],
  },
  {
    id: 'aff_online_education_skill_sprint',
    niche: 'online_education',
    nicheLabel: 'Online Education',
    title: 'Career Skill-Up Course Honest Syllabus Review',
    targetAudience: 'Career switchers, students, and upskilling professionals',
    hookStyle: 'COST_SAVINGS_BREAKDOWN',
    hookTemplates: [
      'Before spending $2,000 on a bootcamp, look at this structured 6-week syllabus.',
      'The exact self-paced course I recommend for learning {{skillName}} from scratch.',
    ],
    defaultDurationSec: 50,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Want to learn {{skillName}} without wasting months on random tutorials?', visualDirection: 'Roadmap graphic contrasting scattered videos vs structured path', onScreenText: 'Structured path #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 15, scriptTemplate: 'Tutorial hell happens when you have no graded projects or clear milestones.', visualDirection: 'Overwhelmed browser tabs visual', onScreenText: 'Escape tutorial hell' },
      { beatIndex: 2, label: 'demo_proof', startSec: 15, endSec: 40, scriptTemplate: 'Inside {{productName}}, you get hands-on labs, portfolio projects, and verified certificates.', visualDirection: 'Course dashboard walkthrough highlighting capstone projects', onScreenText: 'Real portfolio labs' },
      { beatIndex: 3, label: 'offer_cta', startSec: 40, endSec: 50, scriptTemplate: 'Use the affiliate link in the pinned comment to preview module one free. #ad', visualDirection: 'End-card with syllabus preview callout', onScreenText: 'Free preview #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#sponsored'],
      spokenCue: 'Transparency note: this video includes an affiliate link that earns a referral fee.',
      onScreenOverlay: '#ad | Affiliate Education Link',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Honest syllabus breakdown of {{productName}} — preview via our affiliate link. #ad #affiliate',
    platformPacing: buildShortFormPacing(50, 45, 50),
    affiliateNetworks: ['Impact', 'Coursera Affiliate', 'ShareASale'],
  },
];
