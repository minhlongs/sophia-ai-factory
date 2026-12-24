/**
 * Affiliate Video Blueprints — Wellness, Beauty, Finance, Fitness & Pet Niches (5 of 10)
 *
 * Covers: health_wellness, beauty_skincare, personal_finance, fitness_gear, pet_care.
 * Layer: tree (domain reusable logic)
 * @module tree/video/blueprints/catalog-wellness-consumer
 */

import {
  buildShortFormPacing,
  type AffiliateVideoBlueprint,
} from './affiliate-blueprint-schema';

export const WELLNESS_AND_CONSUMER_BLUEPRINTS: readonly AffiliateVideoBlueprint[] = [
  {
    id: 'aff_health_wellness_habit_stack',
    niche: 'health_wellness',
    nicheLabel: 'Health & Wellness',
    title: 'Evidence-Aware Daily Wellness Routine Breakdown',
    targetAudience: 'Health-conscious adults seeking sustainable daily habits',
    hookStyle: 'MYTH_BUSTING_PROOF',
    hookTemplates: [
      'Why your afternoon energy crash starts with your morning hydration routine.',
      'I checked the ingredient label on {{productName}} so you do not have to.',
    ],
    defaultDurationSec: 45,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Stop guessing what is inside your daily wellness blend—let us read the label.', visualDirection: 'Close-up ingredient label scan with clean typography callouts', onScreenText: 'Label check #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 14, scriptTemplate: 'Many mainstream mixes hide proprietary fillers and added sugar behind flashy claims.', visualDirection: 'Side-by-side nutrition panel comparison', onScreenText: 'Watch for fillers' },
      { beatIndex: 2, label: 'demo_proof', startSec: 14, endSec: 35, scriptTemplate: '{{productName}} lists exact third-party tested dosages and fits cleanly into a 30-second morning routine.', visualDirection: 'Clean preparation pour shot with transparent dosage graphic', onScreenText: '3rd-party tested' },
      { beatIndex: 3, label: 'offer_cta', startSec: 35, endSec: 45, scriptTemplate: 'Check with your doctor as always—affiliate partner link is pinned below. #ad', visualDirection: 'Calm lifestyle closing shot with wellness disclaimer', onScreenText: 'Partner link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Disclosure: this is an affiliate partner review and not medical advice.',
      onScreenOverlay: '#ad | Affiliate Partner (Not Medical Advice)',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Transparent ingredient check on {{productName}} — affiliate link below (educational only, not medical advice). #ad #affiliate',
    platformPacing: buildShortFormPacing(45, 40, 45),
    affiliateNetworks: ['ShareASale', 'Impact', 'ClickBank'],
  },
  {
    id: 'aff_beauty_skincare_routine_test',
    niche: 'beauty_skincare',
    nicheLabel: 'Beauty / Skincare',
    title: '3-Step Skincare Ingredient & Texture Review',
    targetAudience: 'Skincare shoppers comparing dermatologist-backed actives',
    hookStyle: 'BEFORE_AFTER_TRANSFORM',
    hookTemplates: [
      'You do not need a 10-step skincare shelf—here is the 3-step routine that actually sticks.',
      'Testing the texture and finish of {{productName}} in natural daylight.',
    ],
    defaultDurationSec: 40,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 3.5, scriptTemplate: 'Natural daylight texture test of {{productName}}—no filters, no studio tricks.', visualDirection: 'Window-lit macro texture swatch on clean skin', onScreenText: 'No-filter test #ad' },
      { beatIndex: 1, label: 'problem', startSec: 3.5, endSec: 12, scriptTemplate: 'Heavy formulas pill under sunscreen and irritate sensitive skin barriers.', visualDirection: 'Quick overlay comparing heavy vs lightweight finish', onScreenText: 'Zero pilling check' },
      { beatIndex: 2, label: 'demo_proof', startSec: 12, endSec: 31, scriptTemplate: 'Here is how {{productName}} absorbs after 60 seconds and layers under SPF.', visualDirection: 'Real-time 60-second absorption check with ingredient list', onScreenText: 'Layers under SPF' },
      { beatIndex: 3, label: 'offer_cta', startSec: 31, endSec: 40, scriptTemplate: 'Full routine breakdown and affiliate link are in the caption. #ad', visualDirection: 'Minimalist vanity closing shot', onScreenText: 'Routine link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#sponsored'],
      spokenCue: 'Ad disclosure: affiliate links in my caption earn a small commission.',
      onScreenOverlay: '#ad | Affiliate Skincare Link',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Daylight texture test of {{productName}} — shop via affiliate link below. #ad #affiliate',
    platformPacing: buildShortFormPacing(40, 35, 40),
    affiliateNetworks: ['Sephora Affiliate', 'LTK', 'Impact'],
  },
  {
    id: 'aff_personal_finance_tool_compare',
    niche: 'personal_finance',
    nicheLabel: 'Personal Finance',
    title: 'Personal Finance Budgeting & Fee-Savings Comparison',
    targetAudience: 'Young professionals optimizing savings, budgeting, and low-fee accounts',
    hookStyle: 'COST_SAVINGS_BREAKDOWN',
    hookTemplates: [
      'Most people lose $400 a year to hidden account fees without realizing it.',
      'A 45-second breakdown of how {{productName}} automates zero-based budgeting.',
    ],
    defaultDurationSec: 50,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Are hidden fees quietly draining your monthly cash flow? Let us do the math.', visualDirection: 'Clean animated fee calculator counter on dark backdrop', onScreenText: 'Fee math check #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 15, scriptTemplate: 'Manual spreadsheets break after week two, leaving recurring subscriptions unchecked.', visualDirection: 'Subscription renewal alerts stacking up', onScreenText: 'Silent fee leaks' },
      { beatIndex: 2, label: 'demo_proof', startSec: 15, endSec: 39, scriptTemplate: '{{productName}} flags recurring charges, categorizes spend, and tracks savings goals automatically.', visualDirection: 'Dashboard demo with anonymized sample budget numbers', onScreenText: 'Auto-budget demo' },
      { beatIndex: 3, label: 'offer_cta', startSec: 39, endSec: 50, scriptTemplate: 'Educational overview only, not financial advice—affiliate link is pinned below. #ad', visualDirection: 'Clean comparison summary card with disclaimer', onScreenText: 'Compare link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Disclosure: affiliate partner link below; this is educational content, not financial advice.',
      onScreenOverlay: '#ad | Affiliate (Not Financial Advice)',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Fee-saving budget workflow with {{productName}} (educational only, not financial advice). Affiliate link below. #ad #affiliate',
    platformPacing: buildShortFormPacing(50, 45, 50),
    affiliateNetworks: ['Impact', 'CJ Affiliate', 'FlexOffers'],
  },
  {
    id: 'aff_fitness_gear_home_gym_test',
    niche: 'fitness_gear',
    nicheLabel: 'Fitness Gear',
    title: 'Compact Home-Gym Equipment Durability Test',
    targetAudience: 'Home workout enthusiasts and busy professionals training in small spaces',
    hookStyle: 'SIDE_BY_SIDE_DEMO',
    hookTemplates: [
      'One compact piece of gear that replaces an entire rack of dumbbells in a small apartment.',
      '30 days of daily workouts with {{productName}}—here is what held up and what did not.',
    ],
    defaultDurationSec: 45,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 4, scriptTemplate: 'Small apartment gym? Watch {{productName}} handle a full 15-minute circuit.', visualDirection: 'Dynamic wide-to-tight workout setup shot', onScreenText: 'Apartment gym #ad' },
      { beatIndex: 1, label: 'problem', startSec: 4, endSec: 13, scriptTemplate: 'Wobbly budget gear ruins form and takes up half your living room.', visualDirection: 'Quick stability comparison clip', onScreenText: 'No wobble test' },
      { beatIndex: 2, label: 'demo_proof', startSec: 13, endSec: 35, scriptTemplate: 'Check the quick-adjust lock, grip texture, and 10-second under-bed storage on {{productName}}.', visualDirection: 'Close-up locking mechanism and storage fold demo', onScreenText: '10-sec storage' },
      { beatIndex: 3, label: 'offer_cta', startSec: 35, endSec: 45, scriptTemplate: 'Link and current bundle code are in the affiliate description below. #ad', visualDirection: 'Post-workout summary card', onScreenText: 'Gear link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate'],
      spokenCue: 'Affiliate notice: shopping through my link supports the channel at no extra cost.',
      onScreenOverlay: '#ad | Affiliate Gear Test',
      placement: 'persistent_banner',
    },
    defaultCaptionTemplate: '30-day home-gym durability test of {{productName}} — affiliate link in bio/comment. #ad #affiliate',
    platformPacing: buildShortFormPacing(45, 38, 45),
    affiliateNetworks: ['AvantLink', 'Impact', 'Amazon Associates'],
  },
  {
    id: 'aff_pet_care_smart_essential',
    niche: 'pet_care',
    nicheLabel: 'Pet Care',
    title: 'Pet Parent Daily Care & Grooming Time-Saver',
    targetAudience: 'Dog and cat owners looking for stress-free grooming and feeding gear',
    hookStyle: 'PROBLEM_AGITATION_SOLUTION',
    hookTemplates: [
      'If your dog hates grooming day, this low-noise upgrade changes everything.',
      'The one pet-care essential that cut shedding on my sofa in half.',
    ],
    defaultDurationSec: 40,
    beats: [
      { beatIndex: 0, label: 'hook', startSec: 0, endSec: 3.5, scriptTemplate: 'Watch my pet actually stay calm during grooming with {{productName}}.', visualDirection: 'Adorable pet reaction shot in bright natural light', onScreenText: 'Stress-free pet care #ad' },
      { beatIndex: 1, label: 'problem', startSec: 3.5, endSec: 12, scriptTemplate: 'Loud clippers and cheap brushes turn a 5-minute routine into a stressful chase.', visualDirection: 'Fur-covered couch quick cut', onScreenText: 'No more fur mess' },
      { beatIndex: 2, label: 'demo_proof', startSec: 12, endSec: 31, scriptTemplate: 'Whisper-quiet motor, easy-empty canister, and gentle bristles make {{productName}} effortless.', visualDirection: 'Close-up decibel meter and one-click empty demo', onScreenText: 'Quiet & easy clean' },
      { beatIndex: 3, label: 'offer_cta', startSec: 31, endSec: 40, scriptTemplate: 'Grab {{productName}} through my affiliate link below for your furry friend. #ad', visualDirection: 'Happy pet closing shot with overlay', onScreenText: 'Pet link #ad' },
    ],
    ftcDisclosure: {
      required: true,
      primaryTag: '#ad',
      secondaryTags: ['#affiliate', '#commissionsearned'],
      spokenCue: 'Quick ad disclosure: I earn a small affiliate commission on qualifying orders.',
      onScreenOverlay: '#ad | Affiliate Pet Pick',
      placement: 'both',
    },
    defaultCaptionTemplate: 'Stress-free pet care with {{productName}} — affiliate link below. #ad #commissionsearned',
    platformPacing: buildShortFormPacing(40, 35, 40),
    affiliateNetworks: ['Chewy Affiliate', 'Amazon Associates', 'ShareASale'],
  },
];
