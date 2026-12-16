export const SHAPE_OPTIONS = [
  { value: 'auto_evolution', label: 'Tiến Hóa', i18nKey: 'shape_auto' },
  { value: 'planetary_evolution', label: 'Hệ Mặt Trời', i18nKey: 'shape_planetary' },
  { value: 'minecraft_evolution', label: 'Minecraft', i18nKey: 'shape_minecraft' },
  { value: 'rounded_cube', label: 'Cube', i18nKey: 'shape_cube' },
  { value: 'prism_triangle', label: 'Prism', i18nKey: 'shape_triangle' },
  { value: 'hex_prism', label: 'Hex', i18nKey: 'shape_hex' },
  { value: 'cyber_pyramid', label: 'Pyramid', i18nKey: 'shape_pyramid' },
  { value: 'crystal_octahedron', label: 'Crystal', i18nKey: 'shape_octahedron' },
  { value: 'star_dodecahedron', label: 'Gem', i18nKey: 'shape_dodecahedron' },
  { value: 'stellar_icosahedron', label: 'Icosa', i18nKey: 'shape_icosahedron' },
  { value: 'chrono_capsule', label: 'Capsule', i18nKey: 'shape_capsule' },
  { value: 'plasma_torus', label: 'Ring', i18nKey: 'shape_torus' },
  { value: 'quantum_knot', label: 'Knot', i18nKey: 'shape_knot' },
  { value: 'core_sphere', label: 'Sphere', i18nKey: 'shape_sphere' },
  { value: 'portal_nexus', label: 'Nexus', i18nKey: 'shape_portal' },
  { value: 'cosmic_evolution', label: 'Cosmic', i18nKey: 'shape_cosmic' },
  { value: 'black_hole', label: 'Black Hole', i18nKey: 'shape_black_hole' },
  { value: 'saturn_rings', label: 'Saturn', i18nKey: 'shape_saturn' },
  { value: 'pulsar_star', label: 'Pulsar', i18nKey: 'shape_pulsar' },
  { value: 'magma_planet', label: 'Magma', i18nKey: 'shape_magma' },
  { value: 'asteroid', label: 'Asteroid', i18nKey: 'shape_asteroid' }
];

export const SHAPE_NAMES = Object.assign(
  { auto: 'Tiến Hóa' },
  Object.fromEntries(SHAPE_OPTIONS.map((o) => [o.value, o.label]))
);

export const SHAPE_I18N_KEYS = Object.assign(
  { auto: 'shape_auto' },
  Object.fromEntries(SHAPE_OPTIONS.map((o) => [o.value, o.i18nKey]))
);

export const MODE_CONFIRM_CONFIGS = {
  boss: {
    titleKey: 'mode_confirm_boss_title',
    subtitleKey: 'mode_confirm_boss_subtitle',
    isRush: false,
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"></path><path d="M13 19l6-6"></path><path d="M16 16l4 4"></path><path d="M19 21l2-2"></path><path d="M9.5 17.5L21 6V3h-3L6.5 14.5"></path><path d="M11 19l-6-6"></path><path d="M8 16l-4 4"></path><path d="M5 21l-2-2"></path></svg>`,
    rules: [
      ['🎯', 'rule_boss_goal_title', 'rule_boss_goal_desc', false],
      ['💥', 'rule_boss_dmg_title', 'rule_boss_dmg_desc', false],
      ['⏱️', 'rule_boss_time_title', 'rule_boss_time_desc', false],
      ['🛡️', 'rule_boss_bonus_title', 'rule_boss_bonus_desc', true]
    ]
  },
  rush: {
    titleKey: 'mode_confirm_rush_title',
    subtitleKey: 'mode_confirm_rush_subtitle',
    isRush: true,
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
    rules: [
      ['🎯', 'rule_rush_goal_title', 'rule_rush_goal_desc', false],
      ['⏳', 'rule_rush_time_title', 'rule_rush_time_desc', false],
      ['⚡', 'rule_rush_bonus_title', 'rule_rush_bonus_desc', true]
    ]
  }
};

export const GAME_OVER_MEMES = {
  tier1: [
    { img: './assets/memes/pikachu_shocked.jpg', badge: '⚡ ỦA ALO?', roast: 'Bấm nhanh hơn não rồi =))', title: 'HẾT CỨU! 💀' },
    { img: './assets/memes/clown_makeup.jpg', badge: '🤡 CHÚ HỀ', roast: 'Chưa qua nổi 128 luôn =))', title: 'TOANG SỚM 🤡' },
    { img: './assets/memes/patrick_lost.png', badge: '🌟 LẠC LỐI', roast: 'Trượt vu vơ và cái kết!', title: 'LOẠN NHỊP =))' }
  ],
  tier2: [
    { img: './assets/memes/cheems_crying.png', badge: '🥺 TIẾC NHẸ', roast: 'Đang đẹp đội hình thì kẹt =))', title: 'XONG CON ONG! 🐝' },
    { img: './assets/memes/elmo_burn.png', badge: '🔥 HẾT ĐƯỜNG', roast: 'Kín bàn không còn kẽ thở!', title: 'CHÁY BÀN! 🔥' },
    { img: './assets/memes/cat_crying.png', badge: '💔 SUÝT CHÚT', roast: 'Sắp lên 512 thì hết lối :(', title: 'THẾ LÀ HẾT! 😿' }
  ],
  tier3: [
    { img: './assets/memes/sad_escobar.jpg', badge: '🚬 TRẦM TƯ', roast: 'Cách 2048 đúng một bước... Cay!', title: 'TIẾC ĐỨT RUỘT 🥀' },
    { img: './assets/memes/cheems_crying.png', badge: '🌶️ CAY QUÁ', roast: 'Trượt nhầm một nhịp thôi!', title: 'SUÝT THÀNH THẦN! 😭' },
    { img: './assets/memes/elmo_burn.png', badge: '💥 CĂNG ĐÉT', roast: 'Kẹt đúng lúc gay cấn nhất!', title: 'HẾT LỐI THOÁT 💣' }
  ],
  victory: [
    { img: './assets/memes/disaster_girl.jpg', badge: '🗿 ĐỈNH CAO', roast: 'Phá đảo 2048 gọn lẹ! 👑', title: 'CHIẾN THẮNG 2048! 🎉' }
  ]
};

export function normalizeThemeKey(theme) {
  if (!theme) return 'galaxy';
  if (theme === 'zen_clay') return 'gentle_light';
  if (theme === 'modern_slate') return 'gentle_dark';
  return theme;
}

export function safeStorageGet(key, fallback = null) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

export function safeStorageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeStorageRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch {}
}
