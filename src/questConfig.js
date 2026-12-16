export const QUEST_DEFS = [
  {
    id: 'q_reach_128',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    titleKey: 'quest_1_title',
    descKey: 'quest_1_desc',
    target: 128,
    unit: ''
  },
  {
    id: 'q_all_modes',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    titleKey: 'quest_2_title',
    descKey: 'quest_2_desc',
    target: 2,
    unit: ''
  },
  {
    id: 'q_rush_score',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    titleKey: 'quest_3_title',
    descKey: 'quest_3_desc',
    target: 1000,
    unit: 'pts'
  },
  {
    id: 'q_boss_hit',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/><path d="M9.5 6.5L18 15"/></svg>`,
    titleKey: 'quest_4_title',
    descKey: 'quest_4_desc',
    target: 300,
    unit: 'DMG'
  },
  {
    id: 'q_spells_master',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4V2"/><path d="M15 16v-2"/><path d="M8 9h2"/><path d="M20 9h2"/><path d="M17.8 11.8L19 13"/><path d="M15 9h0"/><path d="M17.8 6.2L19 5"/><path d="M3 21l9-9"/><path d="M12.2 6.2L11 5"/></svg>`,
    titleKey: 'quest_5_title',
    descKey: 'quest_5_desc',
    target: 3,
    unit: ''
  },
  {
    id: 'q_combo_3',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
    titleKey: 'quest_6_title',
    descKey: 'quest_6_desc',
    target: 3,
    unit: 'combo'
  },
  {
    id: 'q_reach_2048',
    icon: `<svg class="quest-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14v2H5z"/></svg>`,
    titleKey: 'quest_7_title',
    descKey: 'quest_7_desc',
    target: 2048,
    unit: ''
  }
];

export const TILEPEDIA_CATALOG = [
  { key: '2', label: '2', tierKey: 'tilepedia_tier_common', descKey: 'tilepedia_desc_2', bg: 'linear-gradient(135deg, #4d94ff, #2563eb)', color: '#ffffff' },
  { key: '4', label: '4', tierKey: 'tilepedia_tier_common', descKey: 'tilepedia_desc_4', bg: 'linear-gradient(135deg, #00d4ff, #0284c7)', color: '#ffffff' },
  { key: '8', label: '8', tierKey: 'tilepedia_tier_common', descKey: 'tilepedia_desc_8', bg: 'linear-gradient(135deg, #10b981, #059669)', color: '#ffffff' },
  { key: '16', label: '16', tierKey: 'tilepedia_tier_common', descKey: 'tilepedia_desc_16', bg: 'linear-gradient(135deg, #f59e0b, #d97706)', color: '#ffffff' },
  { key: '32', label: '32', tierKey: 'tilepedia_tier_rare', descKey: 'tilepedia_desc_32', bg: 'linear-gradient(135deg, #fb923c, #ea580c)', color: '#ffffff' },
  { key: '64', label: '64', tierKey: 'tilepedia_tier_rare', descKey: 'tilepedia_desc_64', bg: 'linear-gradient(135deg, #f43f5e, #e11d48)', color: '#ffffff' },
  { key: '128', label: '128', tierKey: 'tilepedia_tier_rare', descKey: 'tilepedia_desc_128', bg: 'linear-gradient(135deg, #e879f9, #c026d3)', color: '#ffffff' },
  { key: '256', label: '256', tierKey: 'tilepedia_tier_epic', descKey: 'tilepedia_desc_256', bg: 'linear-gradient(135deg, #a78bfa, #7c3aed)', color: '#ffffff' },
  { key: '512', label: '512', tierKey: 'tilepedia_tier_epic', descKey: 'tilepedia_desc_512', bg: 'linear-gradient(135deg, #818cf8, #4f46e5)', color: '#ffffff' },
  { key: '1024', label: '1024', tierKey: 'tilepedia_tier_epic', descKey: 'tilepedia_desc_1024', bg: 'linear-gradient(135deg, #38bdf8, #0284c7)', color: '#ffffff' },
  { key: '2048', label: '2048', tierKey: 'tilepedia_tier_mythic', descKey: 'tilepedia_desc_2048', bg: 'linear-gradient(135deg, #fbbf24, #b45309)', color: '#ffffff' },
  { key: '4096', label: '4096', tierKey: 'tilepedia_tier_mythic', descKey: 'tilepedia_desc_4096', bg: 'linear-gradient(135deg, #c084fc, #9333ea)', color: '#ffffff' },
  { key: '8192', label: '8192', tierKey: 'tilepedia_tier_mythic', descKey: 'tilepedia_desc_8192', bg: 'linear-gradient(135deg, #34d399, #059669)', color: '#ffffff' },
  { key: '16384', label: '16384', tierKey: 'tilepedia_tier_mythic', descKey: 'tilepedia_desc_16384', bg: 'linear-gradient(135deg, #fb7185, #be123c)', color: '#ffffff' },
  { key: 'wildcard', label: '★', tierKey: 'tilepedia_tier_special', descKey: 'tilepedia_desc_wildcard', bg: 'linear-gradient(135deg, #ec4899, #8b5cf6, #06b6d4)', color: '#ffffff' },
  { key: 'bomb', label: '💣', tierKey: 'tilepedia_tier_special', descKey: 'tilepedia_desc_bomb', bg: 'linear-gradient(135deg, #dc2626, #7f1d1d)', color: '#ffffff' }
];
