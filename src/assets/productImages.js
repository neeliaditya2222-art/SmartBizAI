// Distinct inline SVG product illustrations so every product has a unique,
// relevant visual with zero external network dependencies.

function svgToDataUri(svg) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

export const PRODUCT_IMAGES = {
  'PRD-1001': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#EFF6FF"/>
      <path d="M22 44C22 33.5066 30.0589 25 40 25C49.9411 25 58 33.5066 58 44" stroke="#2563EB" stroke-width="4" stroke-linecap="round"/>
      <rect x="18" y="42" width="10" height="18" rx="5" fill="#1E40AF"/>
      <rect x="52" y="42" width="10" height="18" rx="5" fill="#1E40AF"/>
      <circle cx="40" cy="40" r="6" fill="#93C5FD" opacity="0.5"/>
    </svg>
  `),
  'PRD-1002': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#F0FDF4"/>
      <rect x="14" y="28" width="52" height="26" rx="5" fill="#16A34A"/>
      <rect x="18" y="33" width="6" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="26" y="33" width="6" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="34" y="33" width="6" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="42" y="33" width="6" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="50" y="33" width="12" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="18" y="41" width="8" height="5" rx="1.5" fill="#DCFCE7"/>
      <rect x="28" y="41" width="24" height="5" rx="1.5" fill="#BBF7D0"/>
      <rect x="54" y="41" width="8" height="5" rx="1.5" fill="#DCFCE7"/>
    </svg>
  `),
  'PRD-1003': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#FEF3C7"/>
      <rect x="31" y="14" width="18" height="10" rx="2" fill="#D97706"/>
      <rect x="31" y="56" width="18" height="10" rx="2" fill="#D97706"/>
      <rect x="25" y="22" width="30" height="36" rx="9" fill="#0F172A"/>
      <circle cx="40" cy="40" r="9" stroke="#F59E0B" stroke-width="2.5"/>
      <path d="M40 35V40L43 42" stroke="#F59E0B" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),
  'PRD-1004': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#F1F5F9"/>
      <path d="M22 52L34 30H48L58 52" stroke="#334155" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M18 54H62" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>
      <rect x="26" y="24" width="28" height="4" rx="2" fill="#2563EB"/>
    </svg>
  `),
  'PRD-1005': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#EEF2FF"/>
      <rect x="28" y="18" width="24" height="44" rx="12" fill="#4F46E5"/>
      <path d="M28 36H52" stroke="#E0E7FF" stroke-width="2"/>
      <rect x="38" y="23" width="4" height="8" rx="2" fill="#E0E7FF"/>
    </svg>
  `),
  'PRD-1006': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#FEE2E2"/>
      <rect x="18" y="30" width="44" height="20" rx="4" fill="#DC2626"/>
      <rect x="24" y="37" width="8" height="6" rx="1" fill="#FEF2F2"/>
      <rect x="36" y="37" width="8" height="6" rx="1" fill="#FEF2F2"/>
      <rect x="48" y="37" width="8" height="6" rx="1" fill="#FEF2F2"/>
      <path d="M10 40H18" stroke="#991B1B" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `),
  'PRD-1007': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#FFFBEB"/>
      <path d="M24 58H56" stroke="#0F172A" stroke-width="4" stroke-linecap="round"/>
      <path d="M40 58V28L54 22" stroke="#475569" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="46" y="18" width="16" height="8" rx="3" fill="#F59E0B"/>
      <path d="M50 30L46 36M56 30L56 37M62 30L66 36" stroke="#FBBF24" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `),
  'PRD-1008': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#ECFEFF"/>
      <rect x="20" y="24" width="40" height="24" rx="6" fill="#0891B2"/>
      <circle cx="40" cy="36" r="7" fill="#0F172A" stroke="#CFFAFE" stroke-width="2.5"/>
      <circle cx="40" cy="36" r="2.5" fill="#22D3EE"/>
      <path d="M32 48L28 56H52L48 48" fill="#155E75"/>
    </svg>
  `),
  'PRD-1009': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#F3E8FF"/>
      <rect x="24" y="28" width="26" height="30" rx="4" fill="#7C3AED"/>
      <path d="M50 34H55C57.2091 34 59 35.7909 59 38V44C59 46.2091 57.2091 48 55 48H50" stroke="#7C3AED" stroke-width="3"/>
      <path d="M31 20C31 20 33 23 31 25M37 19C37 19 39 22 37 24M43 20C43 20 45 23 43 25" stroke="#A78BFA" stroke-width="2" stroke-linecap="round"/>
    </svg>
  `),
  'PRD-1010': svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" fill="none">
      <rect width="80" height="80" rx="16" fill="#F0F9FF"/>
      <rect x="24" y="22" width="32" height="38" rx="8" fill="#0284C7"/>
      <path d="M32 22V18C32 15.7909 33.7909 14 36 14H44C46.2091 14 48 15.7909 48 18V22" stroke="#0369A1" stroke-width="3"/>
      <rect x="29" y="34" width="22" height="14" rx="3" fill="#BAE6FD"/>
    </svg>
  `),
}
