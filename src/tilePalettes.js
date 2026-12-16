// 1. Cyberpunk / Legacy Theme Palette
export const TILE_STYLES = {
  2:     { bg: '#4d94ff', text: '#ffffff', emissive: '#70b5ff', intensity: 0.68, rim: '#dbeafe' },  // Radiant Electric Sky Cobalt (+15% brighter)
  4:     { bg: '#00d4ff', text: '#ffffff', emissive: '#38e1ff', intensity: 0.85, rim: '#e0f7fa' },  // Sparkling Aqua Cyan / Electric Turquoise
  8:     { bg: '#059669', text: '#ffffff', emissive: '#10b981', intensity: 0.48, rim: '#6ee7b7' },  // Emerald Jade
  16:    { bg: '#d97706', text: '#ffffff', emissive: '#f59e0b', intensity: 0.52, rim: '#fde68a' },  // Warm Amber Gold
  32:    { bg: '#ea580c', text: '#ffffff', emissive: '#f97316', intensity: 0.58, rim: '#fed7aa' },  // Sunset Tangerine
  64:    { bg: '#e11d48', text: '#ffffff', emissive: '#f43f5e', intensity: 0.65, rim: '#fecdd3' },  // Crimson Coral
  128:   { bg: '#c026d3', text: '#ffffff', emissive: '#d946ef', intensity: 0.72, rim: '#f5d0fe' },  // Neon Fuchsia
  256:   { bg: '#7c3aed', text: '#ffffff', emissive: '#8b5cf6', intensity: 0.78, rim: '#ddd6fe' },  // Royal Amethyst
  512:   { bg: '#4f46e5', text: '#ffffff', emissive: '#6366f1', intensity: 0.85, rim: '#c7d2fe' },  // Astral Indigo
  1024:  { bg: '#0284c7', text: '#ffffff', emissive: '#00f0ff', intensity: 0.95, rim: '#e0f2fe' },  // Hyper Diamond Cyan
  2048:  { bg: '#b45309', text: '#ffffff', emissive: '#ffd700', intensity: 1.15, rim: '#fffbeb' },  // Imperial Gold Singularity
  4096:  { bg: '#9333ea', text: '#ffffff', emissive: '#c084fc', intensity: 1.25, rim: '#f3e8ff' },  // Cosmic Plasma Orchid
  8192:  { bg: '#059669', text: '#ffffff', emissive: '#34d399', intensity: 1.35, rim: '#d1fae5' },  // Celestial Jade Aurora
  16384: { bg: '#e11d48', text: '#ffffff', emissive: '#fb7185', intensity: 1.45, rim: '#ffe4e6' }   // Supernova Magenta
};

// 2. [HƯỚNG SÁNG] Gentle Light (Hiền Hòa Sáng / Harmonious Classic Warm Silk Palette)
// Tông màu dịu mắt, chuyển tiếp tự nhiên, không chói lóa, số hiển thị sắc nét rõ ràng
export const TILE_STYLES_GENTLE_LIGHT = {
  2:     { bg: '#f8f5ee', text: '#5c5248', emissive: '#f8f5ee', intensity: 0, rim: '#ffffff' }, // Delicate Silk Cream
  4:     { bg: '#e8c79b', text: '#451a03', emissive: '#e8c79b', intensity: 0, rim: '#fff6e9' }, // Warm Caramel Sand (Distinct from 2)
  8:     { bg: '#f2b179', text: '#ffffff', emissive: '#f2b179', intensity: 0, rim: '#fff1e5' }, // Soft Apricot
  16:    { bg: '#f59563', text: '#ffffff', emissive: '#f59563', intensity: 0, rim: '#ffede5' }, // Warm Coral
  32:    { bg: '#f67c5f', text: '#ffffff', emissive: '#f67c5f', intensity: 0, rim: '#ffe8e0' }, // Soft Terracotta
  64:    { bg: '#ea580c', text: '#ffffff', emissive: '#ea580c', intensity: 0, rim: '#ffedd5' }, // Rich Amber Clay
  128:   { bg: '#edcf72', text: '#451a03', emissive: '#edcf72', intensity: 0, rim: '#fffde8' }, // Gentle Sunlight (High-contrast dark text)
  256:   { bg: '#edcc61', text: '#451a03', emissive: '#edcc61', intensity: 0, rim: '#fffde8' }, // Warm Honey Gold
  512:   { bg: '#edc850', text: '#451a03', emissive: '#edc850', intensity: 0, rim: '#fffde8' }, // Pure Gold
  1024:  { bg: '#edc53f', text: '#ffffff', emissive: '#edc53f', intensity: 0, rim: '#fffde8' }, // Burnished Crown Gold
  2048:  { bg: '#eab308', text: '#ffffff', emissive: '#facc15', intensity: 0.15, rim: '#fef08a' }, // Classic 2048 Crown Gold
  4096:  { bg: '#a855f7', text: '#ffffff', emissive: '#a855f7', intensity: 0, rim: '#f3e8ff' }, // Soft Amethyst
  8192:  { bg: '#3b82f6', text: '#ffffff', emissive: '#3b82f6', intensity: 0, rim: '#eff6ff' }, // Soft Cobalt
  16384: { bg: '#10b981', text: '#ffffff', emissive: '#10b981', intensity: 0, rim: '#ecfdf5' }  // Soft Sage
};

// 3. [HƯỚNG TỐI] Gentle Dark (Hiền Hòa Tối / Velvet Night & Vivid Jewel Progression)
export const TILE_STYLES_GENTLE_DARK = {
  2:     { bg: '#334155', text: '#f1f5f9', emissive: '#1e293b', intensity: 0.10, rim: '#475569' }, // Slate Navy Foundation
  4:     { bg: '#1e293b', text: '#f8fafc', emissive: '#0f172a', intensity: 0.12, rim: '#334155' }, // Deep Midnight Slate
  8:     { bg: '#c2410c', text: '#fff7ed', emissive: '#ea580c', intensity: 0.22, rim: '#fdba74' }, // Spiced Tangerine
  16:    { bg: '#b45309', text: '#fef3c7', emissive: '#d97706', intensity: 0.25, rim: '#fcd34d' }, // Roasted Flame Amber
  32:    { bg: '#be123c', text: '#ffe4e6', emissive: '#e11d48', intensity: 0.28, rim: '#fda4af' }, // Velvet Ruby Coral
  64:    { bg: '#991b1b', text: '#fef2f2', emissive: '#dc2626', intensity: 0.32, rim: '#fca5a5' }, // Deep Blood Crimson
  128:   { bg: '#a16207', text: '#fefce8', emissive: '#ca8a04', intensity: 0.35, rim: '#fde047' }, // Antique Sun Gold
  256:   { bg: '#0e7490', text: '#ecfeff', emissive: '#06b6d4', intensity: 0.38, rim: '#67e8f9' }, // Ocean Cyan
  512:   { bg: '#047857', text: '#ecfdf5', emissive: '#10b981', intensity: 0.42, rim: '#6ee7b7' }, // Deep Emerald Forest
  1024:  { bg: '#6d28d9', text: '#f5f3ff', emissive: '#8b5cf6', intensity: 0.45, rim: '#c4b5fd' }, // Royal Amethyst
  2048:  { bg: '#d97706', text: '#fffbeb', emissive: '#f59e0b', intensity: 0.52, rim: '#fef08a' }, // Imperial Burnished Gold
  4096:  { bg: '#be185d', text: '#fdf2f8', emissive: '#ec4899', intensity: 0.58, rim: '#f472b6' }, // Velvet Rose
  8192:  { bg: '#1d4ed8', text: '#eff6ff', emissive: '#3b82f6', intensity: 0.62, rim: '#93c5fd' }, // Cobalt Azure
  16384: { bg: '#4338ca', text: '#eef2ff', emissive: '#6366f1', intensity: 0.68, rim: '#a5b4fc' }  // Midnight Indigo
};
