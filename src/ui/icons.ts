/** Original inline SVG icons (24x24, currentColor). */
const s = (body: string, vb = '0 0 24 24') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const icons = {
  back: s('<path d="M15 5l-7 7 7 7"/>'),
  close: s('<path d="M6 6l12 12M18 6L6 18"/>'),
  gear: s(
    '<path d="M10.3 3h3.4l.5 2.4 1.7.8 2.1-1.3 2.4 2.4-1.3 2.1.8 1.7 2.4.5v3.4l-2.4.5-.8 1.7 1.3 2.1-2.4 2.4-2.1-1.3-1.7.8-.5 2.4h-3.4l-.5-2.4-1.7-.8-2.1 1.3-2.4-2.4 1.3-2.1-.8-1.7L3 13.7v-3.4l2.4-.5.8-1.7-1.3-2.1 2.4-2.4 2.1 1.3 1.7-.8z"/><circle cx="12" cy="12" r="3"/>',
  ),
  pause: s(
    '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  ),
  play: s('<path d="M8 5l11 7-11 7z" fill="currentColor"/>'),
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  camera: s('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  image: s(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  ),
  eye: s(
    '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ),
  ghost: s(
    '<rect x="3" y="4" width="18" height="16" rx="2" stroke-dasharray="3 2.5"/><path d="M7 15l3-3 3 3 2-2 3 3" opacity=".6"/>',
  ),
  edges: s(
    '<rect x="3" y="3" width="18" height="18" rx="1.5"/><rect x="8" y="8" width="8" height="8" rx="1" opacity=".35" fill="currentColor" stroke="none"/>',
  ),
  tidy: s(
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  ),
  fit: s('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  sound: s(
    '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>',
  ),
  mute: s('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>'),
  rotate: s('<path d="M20 12a8 8 0 11-2.3-5.6"/><path d="M20 4v5h-5"/>'),
  tools: s(
    '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  ),
  trash: s('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  home: s('<path d="M3 11l9-7 9 7"/><path d="M6 10v10h12V10"/>'),
  restart: s('<path d="M4 12a8 8 0 102.3-5.6"/><path d="M4 4v5h5"/>'),
  star: s(
    '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" fill="currentColor"/>',
  ),
  trophy: s(
    '<path d="M8 4h8v5a4 4 0 01-8 0z"/><path d="M8 6H5a3 3 0 003 4M16 6h3a3 3 0 01-3 4M12 13v4M8 20h8M10 17h4"/>',
  ),
  info: s('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>'),
  check: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  up: s('<path d="M6 15l6-6 6 6"/>'),
  download: s('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  harder: s('<path d="M5 18l5-6 4 3 5-8"/><path d="M15 7h4v4"/>'),
  grid: s(
    '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
  ),
  piece: s(
    '<path d="M5 8h4c0-2 1-3 3-3s3 1 3 3h4v4c-2 0-3 1-3 3s1 3 3 3v2H5z" fill="currentColor" stroke="none"/>',
  ),
  share: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 9H6.5A1.5 1.5 0 005 10.5v9A1.5 1.5 0 006.5 21h11a1.5 1.5 0 001.5-1.5v-9A1.5 1.5 0 0017.5 9H16"/><path d="M12 15V3M8.5 6.5L12 3l3.5 3.5"/></svg>`,
  addSquare: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`,
  hand: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M17 26V9.5a3 3 0 016 0V22l.2-3.2a3 3 0 016 .2V23l.3-2.3a3 3 0 015.9.6V25l.4-1.4a3 3 0 015.8 1.2l-1.4 9.4C39 41 34 45 27.5 45h-1.8c-4.5 0-7.4-1.8-10-5.3l-6.4-8.8a3 3 0 014.6-3.8z" fill="#fff" stroke="#3b2a1e" stroke-width="2.4" stroke-linejoin="round"/></svg>`,
};
export type IconName = keyof typeof icons;
