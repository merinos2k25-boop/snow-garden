// Custom crisp SVG icons for Kar Bahçesi
// Especially the detailed Snow Shovel (kar küreme aracı) for "Kar küre".

export const ICONS = {
  // Realistic angled snow shovel (kar küreme aracı): D-handle, shaft, curved metal-edged scoop blade
  shovel: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- D-handle grip -->
      <path d="M23.5 4.2L29.8 10.5C30.8 11.5 30.8 13.1 29.8 14.1L28.5 15.4C27.5 16.4 25.9 16.4 24.9 15.4L18.6 9.1C17.6 8.1 17.6 6.5 18.6 5.5L19.9 4.2C20.9 3.2 22.5 3.2 23.5 4.2Z" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round" fill="rgba(56,189,248,0.18)"/>
      <path d="M24.2 6.8L27.2 9.8" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Shaft -->
      <path d="M22.2 12.6L13.5 21.3" stroke="#e2b98a" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M22.2 12.6L13.5 21.3" stroke="#fff2dd" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>
      <!-- Collar bracket -->
      <path d="M12.2 19.6L15.4 22.8L13.6 24.6L10.4 21.4L12.2 19.6Z" fill="#64748b" stroke="#cbd5e1" stroke-width="0.9" stroke-linejoin="round"/>
      <!-- Curved wide snow scoop blade -->
      <path d="M10.8 20.1L16.2 25.5C14.8 28.4 11.4 31.6 7.8 32.2L4.2 28.6C4.8 25 8 21.6 10.8 20.1Z" fill="url(#bladeGrad)" stroke="#e0f2fe" stroke-width="1.3" stroke-linejoin="round"/>
      <!-- Reinforced blade ribs -->
      <path d="M11.6 23.8L7.6 27.8" stroke="#0369a1" stroke-width="1.1" stroke-linecap="round" opacity="0.65"/>
      <path d="M13.5 25.6L9.7 29.4" stroke="#0369a1" stroke-width="1.1" stroke-linecap="round" opacity="0.65"/>
      <!-- Metal scraper lip -->
      <path d="M3.8 28.2L8.2 32.6" stroke="#f1f5f9" stroke-width="2" stroke-linecap="round"/>
      <!-- Tiny snow dollop sitting on scoop -->
      <path d="M6.4 26.2C7.4 24.7 9.4 24.8 10.3 25.9C11.1 25.6 12.1 26.4 11.9 27.5C10.5 28.7 8.4 29 6.6 28C5.9 27.5 5.9 26.8 6.4 26.2Z" fill="#ffffff" opacity="0.92"/>
      <defs>
        <linearGradient id="bladeGrad" x1="5" y1="21" x2="15" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="55%" stop-color="#0ea5e9"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
    </svg>
  `,

  snowball: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="sbGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="60%" stop-color="#dbeeff"/>
          <stop offset="100%" stop-color="#7eb6e6"/>
        </radialGradient>
      </defs>
      <circle cx="19" cy="18" r="11" fill="url(#sbGrad)" stroke="#f0f9ff" stroke-width="1"/>
      <path d="M13 13.5C14.8 11.6 17.5 11.2 19.6 11.8" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity="0.85"/>
      <path d="M3.5 23L9 20.5M4.5 17L8.5 16.5M5.5 27.5L11.5 24" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
      <circle cx="16.5" cy="20" r="1" fill="#9cc9ee" opacity="0.7"/>
      <circle cx="23.5" cy="16" r="1.2" fill="#9cc9ee" opacity="0.6"/>
      <circle cx="21" cy="22.5" r="0.9" fill="#9cc9ee" opacity="0.7"/>
    </svg>
  `,

  snowman: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="25.5" r="7.5" fill="#e8f4ff" stroke="#b9dcff" stroke-width="1"/>
      <circle cx="18" cy="15.5" r="5.5" fill="#f1f8ff" stroke="#c3e2ff" stroke-width="1"/>
      <circle cx="18" cy="8.5" r="4" fill="#ffffff" stroke="#c9e5ff" stroke-width="1"/>
      <!-- Scarf -->
      <path d="M13.8 11.4C15.5 12.6 20.5 12.6 22.2 11.4" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M21 12L22.5 17" stroke="#ef4444" stroke-width="2" stroke-linecap="round"/>
      <!-- Carrot -->
      <path d="M18.2 8.7L23 9.4L18.2 10.1Z" fill="#f97316"/>
      <!-- Eyes & buttons -->
      <circle cx="16.6" cy="7.7" r="0.7" fill="#0f172a"/>
      <circle cx="19.3" cy="7.7" r="0.7" fill="#0f172a"/>
      <circle cx="18" cy="15.5" r="0.85" fill="#1e293b"/>
      <circle cx="18" cy="18.2" r="0.85" fill="#1e293b"/>
      <circle cx="18" cy="24.2" r="0.9" fill="#1e293b"/>
      <!-- Arms -->
      <path d="M12.6 15.6L7.5 12.5M23.4 15.6L28.5 12.5" stroke="#92623a" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `,

  decorate: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M6 12C12 17 24 17 30 12" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="10.5" cy="15.6" r="2.8" fill="#fbbf24" stroke="#fff7d6" stroke-width="0.9"/>
      <circle cx="18" cy="17.8" r="3.1" fill="#f43f5e" stroke="#ffe4e6" stroke-width="0.9"/>
      <circle cx="25.5" cy="15.6" r="2.8" fill="#34d399" stroke="#d1fae5" stroke-width="0.9"/>
      <!-- Sparkles -->
      <path d="M18 5L19.1 8.1L22.2 9.2L19.1 10.3L18 13.4L16.9 10.3L13.8 9.2L16.9 8.1L18 5Z" fill="#fde047"/>
      <!-- Mini scarf strip -->
      <path d="M10 26.5C15 24 21 29 26 26.5" stroke="#ef4444" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M10 26.5C15 24 21 29 26 26.5" stroke="#fecaca" stroke-width="1.1" stroke-dasharray="3 4" stroke-linecap="round"/>
    </svg>
  `,

  clearGround: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Wooden broom handle -->
      <path d="M25.5 5.5L15.5 21.5" stroke="#d6a56d" stroke-width="3" stroke-linecap="round"/>
      <!-- Ferrule -->
      <path d="M12.5 19.5L18.5 23.2L17 25.5L11 21.8L12.5 19.5Z" fill="#f59e0b" stroke="#fde68a" stroke-width="0.8"/>
      <!-- Bristles -->
      <path d="M11 21.8L17 25.5L14 31.8L5.5 27.2L11 21.8Z" fill="#fcd34d" stroke="#fff3c4" stroke-width="1" stroke-linejoin="round"/>
      <path d="M11.6 24.5L8.2 28.6M13.6 25.7L10.6 30M15.4 26.8L12.8 31.1" stroke="#b45309" stroke-width="1.1" stroke-linecap="round"/>
      <!-- Sweep lines -->
      <path d="M21 30.5H29.5M23 26.8H30.5" stroke="#bae6fd" stroke-width="1.8" stroke-linecap="round" opacity="0.88"/>
    </svg>
  `,

  clearAir: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M5 13C11 13 13 9 17 9C19.8 9 21 10.6 21 12.2" stroke="#bae6fd" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M4 19.5H25C28 19.5 30 17.7 30 15.6C30 13.5 28.2 12 26 12" stroke="#7dd3fc" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M7 25.5H20C22.2 25.5 23.8 27 23.8 28.8C23.8 30.4 22.4 31.5 20.8 31.5" stroke="#e0f2fe" stroke-width="2" stroke-linecap="round"/>
      <circle cx="28" cy="24" r="1.4" fill="#fff" opacity="0.85"/>
      <circle cx="29.5" cy="9.5" r="1.2" fill="#e0f2fe" opacity="0.8"/>
      <path d="M12 6.5L13 8.8L15.3 9.8L13 10.8L12 13.1L11 10.8L8.7 9.8L11 8.8L12 6.5Z" fill="#ffffff" opacity="0.85"/>
    </svg>
  `,

  scarf: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M4 9C8 6.5 16 6.5 20 9V13C16 10.5 8 10.5 4 13V9Z" fill="#ef4444" stroke="#fecaca" stroke-width="0.9"/>
      <path d="M14.5 10.6L16.2 19.5L19.5 18.8L17.8 10.3" fill="#dc2626" stroke="#fecaca" stroke-width="0.8"/>
      <path d="M6.5 8.2V11.8M10.5 7.5V11.2M14.5 7.7V11.3" stroke="#fbbf24" stroke-width="1.3"/>
    </svg>
  `,

  carrot: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M4 18.5L15.5 6.8L18.2 9.5L4 18.5Z" fill="#f97316" stroke="#fed7aa" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M11 11.4L12.5 12.9M13.3 9.1L14.7 10.5" stroke="#c2410c" stroke-width="1" stroke-linecap="round"/>
      <path d="M16.8 8.2L19.2 4.5M17.2 8.4L20.8 6.8M16.2 7.2L16.6 3.5" stroke="#22c55e" stroke-width="1.6" stroke-linecap="round"/>
    </svg>
  `,

  lights: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M2 8C7 14 17 14 22 8" stroke="#cbd5e1" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="6.2" cy="12.2" r="2.3" fill="#fbbf24"/>
      <circle cx="12" cy="13.8" r="2.4" fill="#fb7185"/>
      <circle cx="17.8" cy="12.2" r="2.3" fill="#34d399"/>
    </svg>
  `,

  snowflake: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12 2.5V21.5M3.8 7.2L20.2 16.8M20.2 7.2L3.8 16.8" stroke="#bae6fd" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M9.6 4.8L12 7L14.4 4.8M9.6 19.2L12 17L14.4 19.2M5.5 10.8L7.2 8.3L4.4 7.7M18.5 13.2L16.8 15.7L19.6 16.3" stroke="#e0f2fe" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  sun: `
    <svg viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="4.8" fill="#fde047" stroke="#fef08a" stroke-width="1"/>
      <path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `,

  snowPile: `
    <svg viewBox="0 0 26 26" fill="none">
      <path d="M3 19.5C3.6 14.5 7.4 12.2 10.3 12.2C11.4 9.2 14.2 7.5 17 8.4C19.6 9.2 21.1 11.7 21.3 14C22.9 14.6 23.6 16.8 23.3 19.5C23.2 20.5 22.4 21 21.4 21H4.6C3.6 21 2.9 20.4 3 19.5Z" fill="#e8f5ff" stroke="#bae6fd" stroke-width="1.2"/>
      <path d="M7.5 15.5C9 14.2 11 14 12.6 14.5" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
    </svg>
  `,

  settings: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12 15.2a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z" stroke="currentColor" stroke-width="1.9"/>
      <path d="M19.4 13.4c.1-.5.1-.9.1-1.4s0-.9-.1-1.4l1.9-1.5c.2-.1.2-.4.1-.6l-1.8-3.1c-.1-.2-.4-.3-.6-.2l-2.2.9c-.5-.4-1-.7-1.6-.9l-.3-2.3c0-.2-.2-.4-.5-.4h-3.6c-.2 0-.4.2-.5.4l-.3 2.3c-.6.2-1.1.5-1.6.9l-2.2-.9c-.2-.1-.5 0-.6.2L2.6 8.5c-.1.2-.1.5.1.6l1.9 1.5c-.1.5-.1.9-.1 1.4s0 .9.1 1.4l-1.9 1.5c-.2.1-.2.4-.1.6l1.8 3.1c.1.2.4.3.6.2l2.2-.9c.5.4 1 .7 1.6.9l.3 2.3c0 .2.2.4.5.4h3.6c.2 0 .4-.2.5-.4l.3-2.3c.6-.2 1.1-.5 1.6-.9l2.2.9c.2.1.5 0 .6-.2l1.8-3.1c.1-.2.1-.5-.1-.6l-1.9-1.5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    </svg>
  `,

  chevronDown: `
    <svg viewBox="0 0 16 16" fill="none">
      <path d="M3.5 6L8 10.5L12.5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  star: `
    <svg viewBox="0 0 24 24" fill="none">
      <path d="M12 2.2l2.92 5.91 6.53.95-4.73 4.6 1.12 6.5L12 17.09l-5.84 3.07 1.12-6.5-4.73-4.6 6.53-.95L12 2.2z" fill="#ffc837" stroke="#fff6cf" stroke-width="1" stroke-linejoin="round"/>
    </svg>
  `,

  // Detailed Pickaxe (Kazma) for Summer stone mining
  pickaxe: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Wooden handle -->
      <path d="M9.5 29.5L24.5 11.5" stroke="#c8925c" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M9.5 29.5L24.5 11.5" stroke="#f3d5b2" stroke-width="1" stroke-linecap="round" opacity="0.72"/>
      <!-- Curved forged steel head -->
      <path d="M11.5 9.2C17.8 6.4 25.5 7.4 30.2 12.2C27.2 13.8 24.4 13.6 22.2 12.2L21.1 13.5C20.2 14.5 18.6 13.2 19.5 12.1L20.5 10.9C17.6 9.8 14.4 10.2 11.5 12.5C10.5 11.9 10.5 9.8 11.5 9.2Z" fill="url(#pickHead)" stroke="#e2e8f0" stroke-width="1.1" stroke-linejoin="round"/>
      <!-- Sharp tip glints -->
      <path d="M11.6 10.2L15.4 9.2" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/>
      <path d="M25.2 9.4L29.1 11.8" stroke="#f8fafc" stroke-width="1" stroke-linecap="round" opacity="0.7"/>
      <!-- Small stone chip spark -->
      <path d="M7.5 24.5L9.2 23.2L10 25.1L8.1 26L7.5 24.5Z" fill="#cbd5e1"/>
      <defs>
        <linearGradient id="pickHead" x1="11" y1="8" x2="30" y2="14" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#cbd5e1"/>
          <stop offset="50%" stop-color="#64748b"/>
          <stop offset="100%" stop-color="#94a3b8"/>
        </linearGradient>
      </defs>
    </svg>
  `,

  // Detailed faceted Stone (Taş) for Summer throwing
  stone: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="stoneGrad" x1="10" y1="8" x2="27" y2="27" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#cbd5e1"/>
          <stop offset="50%" stop-color="#7b8794"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <path d="M12.2 11.5L20.5 7.8L27.8 12.2L29.8 20.4L23.8 27.6L14.2 26.8L8.4 20.2L12.2 11.5Z" fill="url(#stoneGrad)" stroke="#e2e8f0" stroke-width="1.1" stroke-linejoin="round"/>
      <!-- Facet highlights -->
      <path d="M12.2 11.5L19.2 14.8L27.8 12.2" stroke="#f1f5f9" stroke-width="1" stroke-linejoin="round" opacity="0.72"/>
      <path d="M19.2 14.8L18.4 22.8L23.8 27.6" stroke="#334155" stroke-width="1" opacity="0.55"/>
      <path d="M18.4 22.8L8.4 20.2" stroke="#334155" stroke-width="1" opacity="0.45"/>
      <!-- Motion lines -->
      <path d="M2.8 23.5L6.8 21.5M3.8 17.2L7 16.8M4.8 27.5L9.2 25" stroke="#fde68a" stroke-width="1.5" stroke-linecap="round" opacity="0.85"/>
    </svg>
  `,

  // Compact stone pile badge for top HUD in Summer
  stonePile: `
    <svg viewBox="0 0 26 26" fill="none">
      <path d="M3.5 18.5L7.5 13.5L13.5 14L15 19.5L8.2 21L3.5 18.5Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1" stroke-linejoin="round"/>
      <path d="M10.8 14.5L15.2 9L21.5 11.2L22.5 17.8L16.2 20.8L11.5 18.5L10.8 14.5Z" fill="#64748b" stroke="#cbd5e1" stroke-width="1" stroke-linejoin="round"/>
      <path d="M12.5 14L16 12.5L20 13.8" stroke="#e2e8f0" stroke-width="0.9" opacity="0.75"/>
    </svg>
  `,

  // Triple Dig / 3x Kazı icon for Summer (replaces "Kar temizle" at lvl 50)
  pickaxe3x: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Crossed pickaxe handle -->
      <path d="M9 28.5L22.5 12" stroke="#c8925c" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M9 28.5L22.5 12" stroke="#f3d5b2" stroke-width="0.9" stroke-linecap="round" opacity="0.7"/>
      <!-- Curved forged steel head -->
      <path d="M10.5 10.2C16.2 7.4 23.4 8.2 27.8 12.6C25 14.1 22.4 13.9 20.4 12.6L19.4 13.8C18.5 14.7 17.1 13.5 18 12.5L18.9 11.4C16.2 10.4 13.2 10.8 10.5 13C9.6 12.4 9.6 10.8 10.5 10.2Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1" stroke-linejoin="round"/>
      <!-- Stone chips flying out -->
      <path d="M6.5 23.5L8.2 22L9.2 24.1L7.1 25L6.5 23.5Z" fill="#fde047"/>
      <path d="M12.5 27.5L14.2 26.2L15.1 28.2L13 29L12.5 27.5Z" fill="#cbd5e1"/>
      <!-- Bold 3x badge -->
      <rect x="17" y="18.5" width="16.5" height="12" rx="4" fill="#f59e0b" stroke="#fff3c4" stroke-width="1"/>
      <text x="25.2" y="27.4" text-anchor="middle" font-size="9.2" font-weight="900" font-family="system-ui, sans-serif" fill="#0f172a">3x</text>
    </svg>
  `,

  // Detailed stacked Stone Tower (Taş kule) for Summer (replaces "Kardan adam")
  stoneTower: `
    <svg viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Battlement crown -->
      <path d="M9.5 6.5H13.5V10H16V6.5H20V10H22.5V6.5H26.5V12.5H9.5V6.5Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1" stroke-linejoin="round"/>
      <!-- Upper tier -->
      <path d="M10.5 12.5H25.5L26.8 20H9.2L10.5 12.5Z" fill="#7c8a99" stroke="#cbd5e1" stroke-width="1" stroke-linejoin="round"/>
      <!-- Base wide tier -->
      <path d="M8.5 20H27.5L29 30.5H7L8.5 20Z" fill="#64748b" stroke="#cbd5e1" stroke-width="1" stroke-linejoin="round"/>
      <!-- Masonry lines -->
      <path d="M10 16.2H26M18 12.5V16.2M14 16.2V20M22 16.2V20M8 25H28M15 20V25M21 20V25M12 25V30.5M24 25V30.5" stroke="#334155" stroke-width="0.95" opacity="0.72"/>
      <!-- Arched stone window -->
      <path d="M15.8 23.2C15.8 21.8 16.8 20.8 18 20.8C19.2 20.8 20.2 21.8 20.2 23.2V27H15.8V23.2Z" fill="#1e293b" stroke="#cbd5e1" stroke-width="0.8"/>
      <!-- Subtle moss highlight -->
      <path d="M8.2 30.2C10 28.8 11.8 29 12.8 30.2" stroke="#4ade80" stroke-width="1.5" stroke-linecap="round" opacity="0.75"/>
    </svg>
  `,
};
