/* Caption engine: প্রিভিউ আর export দুটোই এই একই code দিয়ে canvas-এ আঁকে */
const FONTS = {
  CsmHind: 'Hind Siliguri', CsmBaloo: 'Baloo', CsmSerif: 'Serif', CsmAnek: 'Anek Bold', CsmAtma: 'Atma', CsmGalada: 'হাতের লেখা', CsmTiro: 'Tiro Classic',
};
const fontStr = (family, px) => `700 ${px}px ${family}, 'Noto Sans Bengali', sans-serif`;

// name, font, color, hi(ghlight), এবং look; mode: line | word | reveal
const TEMPLATES = {
  capcut: { name: 'CapCut স্টাইল', group: 'Special', font: 'CsmGalada', color: '#ffffff', hi: '#ffffff', soft: true, scale: 1.1, anim: 'fade', spaced: 0.5 },
  hormozi: { name: 'Hormozi', group: 'Viral', font: 'CsmAnek', color: '#ffffff', hi: '#ffe100', stroke: ['#000', 0.2], drop: ['#000', 0.09], anim: 'pop' },
  beast: { name: 'Beast', group: 'Viral', font: 'CsmBaloo', color: '#ffffff', hi: '#39ff5a', stroke: ['#000', 0.26], drop: ['#000', 0.12], anim: 'bounce', tilt: -0.04 },
  boxpop: { name: 'Box Pop', group: 'Viral', font: 'CsmHind', color: '#ffffff', hi: '#ffffff', wordBox: ['#7c3aed', '#ec4899'], stroke: ['#000', 0.1], anim: 'pop' },
  oneword: { name: 'One Word', group: 'Viral', font: 'CsmAnek', color: '#ffffff', hi: '#ffffff', stroke: ['#000', 0.18], mode: 'word', scale: 1.45, anim: 'pop' },
  cinema: { name: 'Cinema', group: 'Cinematic', font: 'CsmTiro', color: '#f5efe2', hi: '#f5efe2', soft: true, scale: 0.82, anim: 'fade' },
  elegant: { name: 'Elegant', group: 'Cinematic', font: 'CsmSerif', color: '#ffffffb0', hi: '#ffffff', soft: true, scale: 0.85, anim: 'slide' },
  clean: { name: 'Clean', group: 'Cinematic', font: 'CsmHind', color: '#ffffff', hi: '#ffffff', panel: 'soft', scale: 0.78, anim: 'fade' },
  lower: { name: 'Lower Bar', group: 'Cinematic', font: 'CsmHind', color: '#ffffff', hi: '#fbbf24', panel: 'bar', scale: 0.78, anim: 'slide' },
  gold: { name: 'Gold', group: 'Texture', font: 'CsmSerif', color: ['#fff6c2', '#f2c14e', '#a86b0c', '#ffe9a0', '#b97d14'], hi: ['#ffffff', '#ffe27a', '#e0a21b', '#fff7cf', '#e0a21b'], stroke: ['#3b2200', 0.13], drop: ['#000', 0.09], spark: true, anim: 'pop' },
  chrome: { name: 'Chrome', group: 'Texture', font: 'CsmAnek', color: ['#ffffff', '#b9c6d8', '#56657c', '#eef4ff', '#8796ad'], hi: ['#ffffff', '#9be7ff', '#1f7fb8', '#e8fbff', '#44a9dc'], stroke: ['#0b1220', 0.14], drop: ['#000', 0.08], anim: 'slide' },
  fire: { name: 'Fire', group: 'Texture', font: 'CsmBaloo', color: ['#fff7ae', '#ffb300', '#ff5a00', '#d40000'], hi: ['#ffffff', '#fff176', '#ffab00', '#ff3d00'], stroke: ['#2a0500', 0.15], glow: '#ff6a00', anim: 'bounce' },
  sunset: { name: 'Sunset', group: 'Texture', font: 'CsmHind', color: ['#ffd86f', '#fc6262', '#c850c0'], hi: ['#ffffff', '#ffe29f'], stroke: ['#2b0a3d', 0.16], drop: ['#000', 0.07], anim: 'pop' },
  ocean: { name: 'Ocean', group: 'Texture', font: 'CsmAnek', color: ['#e0fbff', '#43e0f8', '#1d6fe0'], hi: ['#ffffff', '#7dffcb'], stroke: ['#021a3a', 0.16], drop: ['#000', 0.07], anim: 'slide' },
  candy: { name: 'Candy', group: 'Texture', font: 'CsmAtma', color: ['#ffffff', '#ffc2e2', '#ff5fa2'], hi: ['#ffffff', '#b8fff1', '#2dd4bf'], stroke: ['#6b0f3f', 0.2], drop: ['#ffffff', 0.05], spark: true, anim: 'bounce' },
  holo: { name: 'Hologram', group: 'Texture', font: 'CsmAnek', color: ['#a5f3fc', '#c4b5fd', '#f9a8d4', '#fde68a', '#a7f3d0'], hi: ['#ffffff', '#ffffff'], stroke: ['#1e1b4b', 0.12], glow: '#a78bfa', anim: 'fade' },
  glass: { name: 'Glass', group: 'Glass & Neon', font: 'CsmHind', color: '#ffffff', hi: '#7df9ff', panel: 'glass', scale: 0.86, anim: 'slide' },
  neon: { name: 'Neon', group: 'Glass & Neon', font: 'CsmBaloo', color: '#ffffff', hi: '#ffffff', glow: '#ff2bd6', hiGlow: '#22e7ff', anim: 'fade' },
  cyber: { name: 'Cyber', group: 'Glass & Neon', font: 'CsmAnek', color: '#ffffff', hi: '#f8ff00', glitch: true, stroke: ['#07070d', 0.1], anim: 'typewriter' },
  comic: { name: 'Comic 3D', group: 'Special', font: 'CsmBaloo', color: '#ffffff', hi: '#ffdd00', extrude: '#e11d48', stroke: ['#111', 0.14], anim: 'bounce', tilt: -0.05 },
  paper: { name: 'Paper', group: 'Special', font: 'CsmAtma', color: '#1c1917', hi: '#dc2626', panel: 'paper', scale: 0.88, anim: 'pop' },
  brush: { name: 'Marker', group: 'Special', font: 'CsmHind', color: '#ffffff', hi: '#111111', brush: '#facc15', stroke: ['#000', 0.12], anim: 'pop' },
  script: { name: 'Script', group: 'Special', font: 'CsmGalada', color: '#ffffff', hi: '#ffb4c8', drop: ['#000', 0.07], soft: true, scale: 1.1, anim: 'karaoke' },
  royal24k: { name: '24K Royal', group: 'Signature', font: 'CsmSerif', color: ['#fffbe0', '#ffd76a', '#b8790f', '#ffe9a3'], hi: ['#ffffff', '#fff1b0', '#ffc531'], stroke: ['#2a1800', 0.12], outer: ['#e8b94a', 0.24], drop: ['#000', 0.1], spark: true, anim: 'pop' },
  platinum: { name: 'Platinum Edge', group: 'Signature', font: 'CsmAnek', color: ['#ffffff', '#dfe6ee', '#8d99a8', '#f4f7fa'], hi: ['#ffffff', '#d9fbff', '#5fc9e8'], stroke: ['#10141b', 0.15], long: ['#2b3442', 0.14], anim: 'slide' },
  diamond: { name: 'Diamond Ice', group: 'Signature', font: 'CsmBaloo', color: ['#ffffff', '#d4f4ff', '#79c9ff'], hi: ['#ffffff', '#f3d9ff', '#b48cff'], stroke: ['#0a2350', 0.16], glow: '#5ab8ff', spark: true, anim: 'pop' },
  rosegold: { name: 'Rose Gold', group: 'Signature', font: 'CsmTiro', color: ['#fff1ec', '#f3bfae', '#c47c6c', '#ffd9cc'], hi: ['#ffffff', '#ffe3da'], stroke: ['#3a1714', 0.11], drop: ['#000', 0.09], line: '#f3bfae', anim: 'fade' },
  emerald: { name: 'Emerald Crown', group: 'Signature', font: 'CsmSerif', color: ['#fdf6d8', '#e6c66b'], hi: ['#d8fff0', '#2ee59d', '#078a57'], stroke: ['#03291b', 0.15], outer: ['#caa64a', 0.22], anim: 'pop' },
  velvetbox: { name: 'Velvet Box', group: 'Signature', font: 'CsmSerif', color: '#fff6e0', hi: '#ffe28a', wordBox: ['#5b0a1e', '#9f1239'], stroke: ['#1a0309', 0.1], drop: ['#000', 0.08], anim: 'pop' },
  midnight: { name: 'Midnight Tube', group: 'Signature', font: 'CsmAtma', color: '#ff4fd8', hi: '#4ff2ff', hollow: true, anim: 'fade' },
  laser: { name: 'Laser Lime', group: 'Signature', font: 'CsmAnek', color: '#f4fff0', hi: '#caff33', stroke: ['#0b1400', 0.14], glow: '#3cff7a', hiGlow: '#caff33', line: '#caff33', anim: 'pop' },
  aurora: { name: 'Aurora Flow', group: 'Signature', font: 'CsmHind', color: ['#7dffd4', '#6ec8ff', '#b79bff'], hi: ['#ffffff', '#fff3a8'], stroke: ['#0b1030', 0.16], glow: '#5566ff', anim: 'slide' },
  retro3d: { name: 'Retro 3D', group: 'Signature', font: 'CsmBaloo', color: '#fff3c9', hi: '#ffcf33', stroke: ['#3a1236', 0.14], long: ['#e4456b', 0.22], anim: 'bounce' },
  blockbuster: { name: 'Blockbuster', group: 'Signature', font: 'CsmAnek', color: ['#ffffff', '#c9ced6'], hi: ['#fff3a0', '#ff9d00'], stroke: ['#000', 0.12], long: ['#000000', 0.2], scale: 1.1, anim: 'pop' },
  sticker: { name: 'Premium Sticker', group: 'Signature', font: 'CsmAtma', color: '#16121f', hi: '#e11d74', stroke: ['#ffffff', 0.26], outer: ['#16121f', 0.34], anim: 'bounce' },
  underline: { name: 'Executive', group: 'Signature', font: 'CsmHind', color: '#ffffff', hi: '#ffd166', line: '#ffd166', soft: true, stroke: ['#000', 0.07], anim: 'slide' },
  ivory: { name: 'Ivory Film', group: 'Signature', font: 'CsmTiro', color: '#d9d0bd', hi: '#fff8e6', soft: true, panel: 'soft', scale: 0.85, anim: 'fade' },
  signature: { name: 'Signature Gold', group: 'Signature', font: 'CsmGalada', color: '#fffaf0', hi: ['#fff3b0', '#f0b429'], drop: ['#000', 0.09], soft: true, line: '#f0b429', scale: 1.1, anim: 'fade' },
  crimsonpro: { name: 'Crimson Pro', group: 'Signature', font: 'CsmAnek', color: '#ffffff', hi: '#ffffff', wordBox: ['#e50914', '#ff4d2e'], stroke: ['#000', 0.13], long: ['#000000', 0.1], anim: 'pop' },
  sapphirebox: { name: 'Sapphire Pill', group: 'Signature', font: 'CsmHind', color: '#eaf2ff', hi: '#ffffff', wordBox: ['#1d4ed8', '#06b6d4'], panel: 'glass', anim: 'slide' },
  sunburst: { name: 'Sunburst', group: 'Signature', font: 'CsmBaloo', color: ['#fffef0', '#ffe45c'], hi: ['#ffffff', '#ffb000', '#ff5400'], stroke: ['#1c0a00', 0.18], outer: ['#ffffff', 0.27], anim: 'bounce' },
  lavender: { name: 'Lavender Dream', group: 'Signature', font: 'CsmGalada', color: '#f3eaff', hi: ['#ffffff', '#ffc6ec'], stroke: ['#3b2268', 0.1], glow: '#a87bff', anim: 'karaoke' },
  mono: { name: 'Mono Luxe', group: 'Signature', font: 'CsmAnek', color: '#ffffff', hi: '#0b0b0f', wordBox: ['#ffffff', '#e8e8ee'], soft: true, anim: 'fade' },
  neonpink: { name: 'Neon Pink Pro', group: 'Neon Pro', font: 'CsmBaloo', color: '#fff0fa', hi: '#ffffff', stroke: ['#ff2fa8', 0.1], glow: '#ff008c', hiGlow: '#ff4fd0', anim: 'pop' },
  neonblue: { name: 'Electric Blue', group: 'Neon Pro', font: 'CsmAnek', color: '#2fd8ff', hi: '#8f7bff', hollow: true, anim: 'fade' },
  neonframe: { name: 'Neon Frame', group: 'Neon Pro', font: 'CsmHind', color: '#ffffff', hi: '#eaffff', frame: '#00f5ff', glow: '#0090ff', anim: 'pop' },
  neonsunset: { name: 'Synthwave', group: 'Neon Pro', font: 'CsmBaloo', color: ['#fff27a', '#ff8a3d', '#ff2fa0'], hi: ['#ffffff', '#7df9ff'], stroke: ['#2a0845', 0.14], glow: '#c13cff', line: '#00e5ff', anim: 'slide' },
  neontoxic: { name: 'Toxic Green', group: 'Neon Pro', font: 'CsmAnek', color: '#0b1a05', hi: '#0b1a05', stroke: ['#7dff1f', 0.16], glow: '#39ff14', hiGlow: '#d4ff00', anim: 'bounce' },
  neonred: { name: 'Red Alert', group: 'Neon Pro', font: 'CsmAnek', color: '#ff3b4d', hi: '#ffd23f', hollow: true, line: '#ff3b4d', anim: 'pop' },
  neonultra: { name: 'Ultraviolet', group: 'Neon Pro', font: 'CsmAtma', color: '#efe3ff', hi: '#ffffff', frame: '#b14bff', stroke: ['#240046', 0.1], glow: '#8a2bff', anim: 'fade' },
  neongold: { name: 'Neon Gold', group: 'Neon Pro', font: 'CsmSerif', color: '#fff4c2', hi: '#ffffff', stroke: ['#d99100', 0.08], glow: '#ffb300', hiGlow: '#ffdd55', spark: true, anim: 'pop' },
  neonduo: { name: 'Cyber Duo', group: 'Neon Pro', font: 'CsmAnek', color: '#ffffff', hi: '#fff95b', glitch: true, glow: '#7a00ff', hiGlow: '#00f0ff', anim: 'typewriter' },
  neonscript: { name: 'Neon Script', group: 'Neon Pro', font: 'CsmGalada', color: '#ffb3e6', hi: '#a6fff2', hollow: true, scale: 1.15, anim: 'karaoke' },
  neonaqua: { name: 'Aqua Wave', group: 'Neon Pro', font: 'CsmHind', color: ['#e0fffb', '#3dffe0', '#00a6ff'], hi: ['#ffffff', '#b6fff4'], stroke: ['#00213a', 0.13], glow: '#00d5ff', line: '#3dffe0', anim: 'slide' },
  neonlava: { name: 'Lava Glow', group: 'Neon Pro', font: 'CsmBaloo', color: ['#fff3a0', '#ff7a00', '#ff1500'], hi: ['#ffffff', '#ffd000'], stroke: ['#2b0300', 0.15], glow: '#ff3d00', long: ['#5a0a00', 0.1], anim: 'bounce' },
  neonice: { name: 'Ice Neon', group: 'Neon Pro', font: 'CsmTiro', color: '#f4fdff', hi: '#ffffff', stroke: ['#7fdcff', 0.07], glow: '#49bfff', hiGlow: '#c9f4ff', spark: true, anim: 'fade' },
  neonsign: { name: 'Club Sign', group: 'Neon Pro', font: 'CsmAtma', color: '#ffe95c', hi: '#ff5cf0', hollow: true, panel: 'soft', anim: 'pop' },
  neondouble: { name: 'Double Neon', group: 'Neon Pro', font: 'CsmBaloo', color: '#14001f', hi: '#14001f', stroke: ['#ff3df2', 0.14], outer: ['#33f6ff', 0.28], glow: '#33f6ff', hiGlow: '#ff3df2', anim: 'pop' },
  neonpill: { name: 'Neon Pill', group: 'Neon Pro', font: 'CsmAnek', color: '#ffffff', hi: '#ffffff', wordBox: ['#ff007a', '#7a00ff'], glow: '#d400ff', stroke: ['#25003d', 0.08], anim: 'pop' },
  neonmint: { name: 'Mint Frame', group: 'Neon Pro', font: 'CsmHind', color: '#eafff4', hi: '#7dffbd', frame: '#2dffa0', glow: '#00a86b', panel: 'soft', anim: 'slide' },
  neoncandy: { name: 'Candy Neon', group: 'Neon Pro', font: 'CsmGalada', color: ['#ffd1ec', '#ff8fd0'], hi: ['#d9fffb', '#69f0e0'], stroke: ['#4a0a38', 0.12], glow: '#ff69c8', hiGlow: '#40ffe6', scale: 1.1, anim: 'karaoke' },
  neonmatrix: { name: 'Matrix', group: 'Neon Pro', font: 'CsmAnek', color: '#39ff6a', hi: '#eaffea', stroke: ['#001a06', 0.12], glow: '#00c83c', panel: 'soft', anim: 'typewriter' },
  neonroyal: { name: 'Royal Laser', group: 'Neon Pro', font: 'CsmSerif', color: '#dfe6ff', hi: '#ffe27a', stroke: ['#1a1f8f', 0.14], glow: '#3d4bff', hiGlow: '#ffb800', line: '#ffe27a', anim: 'slide' },
  fxbulb: { name: 'Marquee Bulbs', group: 'Neon FX', font: 'CsmBaloo', color: '#5a1200', hi: '#7a0030', fx: 'bulb', anim: 'pop' },
  fxecho: { name: 'Echo Trail', group: 'Neon FX', font: 'CsmAnek', color: '#ffffff', hi: '#fff35c', fx: 'echo', anim: 'pop' },
  fxmirror: { name: 'Wet Floor', group: 'Neon FX', font: 'CsmHind', color: '#7df9ff', hi: '#ff7be5', fx: 'mirror', anim: 'fade' },
  fxstripe: { name: 'Retro Sun', group: 'Neon FX', font: 'CsmAnek', color: ['#fff36b', '#ff8a2b', '#ff1f8f'], hi: ['#ffffff', '#5cf4ff', '#7b4dff'], fx: 'stripe', anim: 'slide' },
  fxsplit: { name: 'Half Light', group: 'Neon FX', font: 'CsmAtma', color: '#ffffff', hi: '#ffe600', fx: 'split', anim: 'bounce' },
  fxhud: { name: 'Target HUD', group: 'Neon FX', font: 'CsmHind', color: '#c9ffe9', hi: '#ffffff', fx: 'hud', anim: 'typewriter' },
  fxspeed: { name: 'Speed Light', group: 'Neon FX', font: 'CsmBaloo', color: '#ffffff', hi: '#ffffff', fx: 'speed', tilt: -0.05, anim: 'slide' },
  fxrainbow: { name: 'Rainbow Tube', group: 'Neon FX', font: 'CsmAtma', color: '#ffffff', hi: '#ffffff', fx: 'rainbow', anim: 'karaoke' },
  fxtube: { name: 'Sign Board', group: 'Neon FX', font: 'CsmGalada', color: '#ffe9fb', hi: '#7dfcff', panel: 'tube', glow: '#ff3dbb', hiGlow: '#00e5ff', scale: 1.1, anim: 'fade' },
  fxstamp: { name: 'Laser Stamp', group: 'Neon FX', font: 'CsmAnek', color: '#ffffff', hi: '#0a0a12', fx: 'stamp', anim: 'pop' },
  bgnews: { name: 'News Lower Third', group: 'Production', font: 'CsmHind', color: '#121417', hi: '#c1121f', panel: 'news', anim: 'slide' },
  bgbroadcast: { name: 'Breaking Bar', group: 'Production', font: 'CsmAnek', color: '#ffffff', hi: '#ffe66d', panel: 'breaking', anim: 'slide' },
  bgcorporate: { name: 'Corporate Card', group: 'Production', font: 'CsmHind', color: '#14213d', hi: '#1d4ed8', panel: 'corporate', anim: 'fade' },
  bgclassic: { name: 'Classic Subtitle', group: 'Production', font: 'CsmHind', color: '#ffffff', hi: '#ffd60a', panel: 'solid', anim: 'none' },
  bgpodcast: { name: 'Podcast Pill', group: 'Production', font: 'CsmAnek', color: '#d7dbe6', hi: '#5eead4', panel: 'pill', anim: 'fade' },
  bglearn: { name: 'Classroom', group: 'Production', font: 'CsmHind', color: '#f4fff8', hi: '#fde047', panel: 'board', anim: 'fade' },
  bgheadline: { name: 'Yellow Headline', group: 'Production', font: 'CsmAnek', color: '#111111', hi: '#b00020', panel: 'headline', anim: 'pop' },
  bgbrand: { name: 'Brand Gradient', group: 'Production', font: 'CsmBaloo', color: '#ffffff', hi: '#fff3a3', panel: 'brand', anim: 'slide' },
  bgluxe: { name: 'Gold Border', group: 'Production', font: 'CsmSerif', color: '#f7f1e1', hi: '#f1c76a', panel: 'luxe', anim: 'fade' },
  bgminimal: { name: 'White Minimal', group: 'Production', font: 'CsmHind', color: '#3f3f46', hi: '#e11d48', panel: 'white', anim: 'fade' },
  artcut: { name: 'Paper Cut', group: 'Art Background', font: 'CsmBaloo', color: '#3d1f52', hi: '#d6336c', panel: 'papercut', anim: 'pop' },
  artboard: { name: 'Broken Board', group: 'Art Background', font: 'CsmAnek', color: '#fff1d6', hi: '#ffd23f', panel: 'broken', drop: ['#000', 0.08], anim: 'bounce' },
  arttorn: { name: 'Torn Paper', group: 'Art Background', font: 'CsmAtma', color: '#27211c', hi: '#b3261e', panel: 'torn', anim: 'slide' },
  artsticky: { name: 'Sticky Note', group: 'Art Background', font: 'CsmGalada', color: '#3b3305', hi: '#c2185b', panel: 'sticky', scale: 1.1, anim: 'pop' },
  artbubble: { name: 'Comic Bubble', group: 'Art Background', font: 'CsmBaloo', color: '#111111', hi: '#e11d48', panel: 'bubble', anim: 'pop' },
  artfilm: { name: 'Film Strip', group: 'Art Background', font: 'CsmTiro', color: '#f5ecd7', hi: '#ffb347', panel: 'film', anim: 'fade' },
  artticket: { name: 'Cinema Ticket', group: 'Art Background', font: 'CsmSerif', color: '#4a1c12', hi: '#c0392b', panel: 'ticket', anim: 'slide' },
  artmetal: { name: 'Riveted Metal', group: 'Art Background', font: 'CsmAnek', color: '#151a21', hi: '#8a3b00', panel: 'metal', anim: 'fade' },
  artsplash: { name: 'Paint Splash', group: 'Art Background', font: 'CsmBaloo', color: '#ffffff', hi: '#fff35c', panel: 'splash', drop: ['#000', 0.08], anim: 'bounce' },
  artscroll: { name: 'Old Scroll', group: 'Art Background', font: 'CsmSerif', color: '#3f2a12', hi: '#8b1e0f', panel: 'scroll', anim: 'fade' },
  art2burn: { name: 'Burnt Paper', group: 'Art Background', font: 'CsmSerif', color: '#2a1608', hi: '#a4161a', panel: 'burnt', anim: 'fade' },
  art2slime: { name: 'Slime Drip', group: 'Art Background', font: 'CsmBaloo', color: '#0f2e00', hi: '#ffffff', panel: 'slime', anim: 'bounce' },
  art2glass: { name: 'Shattered Glass', group: 'Art Background', font: 'CsmAnek', color: '#ffffff', hi: '#ffe45c', panel: 'shatter', drop: ['#000', 0.09], anim: 'pop' },
  art2stone: { name: 'Stone Tablet', group: 'Art Background', font: 'CsmTiro', color: '#23211d', hi: '#7a1f0f', panel: 'stone', anim: 'fade' },
  art2chain: { name: 'Hanging Sign', group: 'Art Background', font: 'CsmAtma', color: '#fff3d6', hi: '#ffd23f', panel: 'hanging', drop: ['#000', 0.08], anim: 'slide' },
  art2hole: { name: 'Wall Breakout', group: 'Art Background', font: 'CsmAnek', color: '#ffffff', hi: '#ffdd00', panel: 'breakout', stroke: ['#000', 0.12], anim: 'pop' },
  art2ribbon: { name: '3D Ribbon', group: 'Art Background', font: 'CsmHind', color: '#fff8e8', hi: '#ffe066', panel: 'ribbon', drop: ['#000', 0.07], anim: 'slide' },
  art2denim: { name: 'Stitched Patch', group: 'Art Background', font: 'CsmBaloo', color: '#ffffff', hi: '#ffc857', panel: 'denim', drop: ['#000', 0.08], anim: 'pop' },
  art2puzzle: { name: 'Puzzle Piece', group: 'Art Background', font: 'CsmBaloo', color: '#ffffff', hi: '#fff35c', panel: 'puzzle', drop: ['#000', 0.08], anim: 'bounce' },
  art2brush: { name: 'Graffiti Spray', group: 'Art Background', font: 'CsmGalada', color: '#ffffff', hi: '#39ff14', panel: 'spray', stroke: ['#000', 0.14], scale: 1.1, anim: 'pop' },
  art3rickshaw: { name: 'Rickshaw Art', group: 'Art Background', font: 'CsmBaloo', color: '#ffffff', hi: '#fff200', panel: 'rickshaw', stroke: ['#3a0050', 0.13], anim: 'pop' },
  art3kite: { name: 'Flying Kite', group: 'Art Background', font: 'CsmAtma', color: '#ffffff', hi: '#fff35c', panel: 'kite', drop: ['#000', 0.08], anim: 'pop' },
  art3boat: { name: 'Paper Boat', group: 'Art Background', font: 'CsmHind', color: '#3a2208', hi: '#b3261e', panel: 'boat', anim: 'pop' },
  art3fanush: { name: 'Fanush Night', group: 'Art Background', font: 'CsmGalada', color: '#fff4d6', hi: '#ffb627', panel: 'fanush', drop: ['#000', 0.08], anim: 'pop' },
  art3leaf: { name: 'Banana Leaf', group: 'Art Background', font: 'CsmAtma', color: '#ffffff', hi: '#fff08a', panel: 'leaf', drop: ['#000', 0.08], anim: 'pop' },
  art3alpana: { name: 'Alpana', group: 'Art Background', font: 'CsmSerif', color: '#ffffff', hi: '#ffe066', panel: 'alpana', drop: ['#000', 0.08], anim: 'pop' },
  art3balloon: { name: 'Balloon Lift', group: 'Art Background', font: 'CsmBaloo', color: '#2b1b4a', hi: '#e0245e', panel: 'balloon', anim: 'pop' },
  art3plane: { name: 'Sky Banner', group: 'Art Background', font: 'CsmAnek', color: '#14213d', hi: '#d62828', panel: 'plane', anim: 'pop' },
  art3clap: { name: 'Clapperboard', group: 'Art Background', font: 'CsmAnek', color: '#ffffff', hi: '#ffd60a', panel: 'clap', anim: 'pop' },
  art3cassette: { name: 'Cassette Tape', group: 'Art Background', font: 'CsmAtma', color: '#2b1d12', hi: '#c0392b', panel: 'cassette', anim: 'pop' },
  art3window: { name: 'Retro Window', group: 'Art Background', font: 'CsmHind', color: '#101010', hi: '#0a36c9', panel: 'window', anim: 'pop' },
  art3pixel: { name: 'Game Dialog', group: 'Art Background', font: 'CsmHind', color: '#ffffff', hi: '#ffe600', panel: 'pixel', anim: 'pop' },
  art3chat: { name: 'Chat Message', group: 'Art Background', font: 'CsmHind', color: '#0b1a12', hi: '#00695c', panel: 'chat', anim: 'pop' },
  art3police: { name: 'Caution Tape', group: 'Art Background', font: 'CsmAnek', color: '#101010', hi: '#c1121f', panel: 'police', anim: 'pop' },
  art3road: { name: 'Highway Sign', group: 'Art Background', font: 'CsmAnek', color: '#ffffff', hi: '#ffe066', panel: 'road', anim: 'pop' },
  art3letter: { name: 'Love Letter', group: 'Art Background', font: 'CsmGalada', color: '#4a2a2a', hi: '#c2185b', panel: 'letter', anim: 'pop' },
  art3ice: { name: 'Frozen', group: 'Art Background', font: 'CsmBaloo', color: '#06345e', hi: '#0057b8', panel: 'ice', anim: 'pop' },
  art3garden: { name: 'Spring Garden', group: 'Art Background', font: 'CsmAtma', color: '#3b2a10', hi: '#c2185b', panel: 'garden', anim: 'pop' },
  art3rain: { name: 'Rain Cloud', group: 'Art Background', font: 'CsmHind', color: '#1d2b45', hi: '#0067c0', panel: 'rain', anim: 'pop' },
  art3crt: { name: 'Old TV', group: 'Art Background', font: 'CsmAnek', color: '#d7ffe0', hi: '#fff35c', panel: 'crt', anim: 'pop' },
};
const ANIMS = { auto: 'Template অনুযায়ী', pop: 'Pop', bounce: 'Bounce', slide: 'Slide', fade: 'Fade', karaoke: 'Karaoke fill', typewriter: 'Typewriter', none: 'বন্ধ' };

const clamp01 = (v) => Math.min(Math.max(v, 0), 1);
const easeOut = (p) => 1 - (1 - p) ** 3;
const backOut = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
const bounceOut = (p) => {
  const n1 = 7.5625, d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
};
const graphemes = (s) => (Intl.Segmenter ? [...new Intl.Segmenter('bn').segment(s)].map((g) => g.segment) : [...s]);

// নিজের মতো caption entry animation বানানোর engine: direction + motion মিলিয়ে offset/scale/rotate/alpha বের করে
const ENTRY_DURATION = { fade: 0.35, slide: 0.3, fall: 0.6, fly: 0.18, spin: 0.4, pop: 0.25 };
function entryStep(dir, motion, p) {
  const e = motion === 'fall' ? bounceOut(p) : motion === 'pop' ? backOut(p) : easeOut(p);
  let dx = 0, dy = 0, scale = 1, rot = 0;
  const alpha = motion === 'fly' || motion === 'spin' || motion === 'pop' ? 1 : clamp01(p * 1.8);
  if (dir === 'up') dy = -(1 - e);
  else if (dir === 'down') dy = 1 - e;
  else if (dir === 'left') dx = -(1 - e);
  else if (dir === 'right') dx = 1 - e;
  else if (dir === 'zoom') scale = 0.35 + 0.65 * e;
  if (motion === 'pop' && dir !== 'zoom') scale = 0.6 + 0.4 * e;
  if (motion === 'spin') rot = (dir === 'left' ? -1 : 1) * Math.PI * 0.6 * (1 - e);
  return { dx, dy, scale, rot, alpha };
}

function look(style) {
  const t = TEMPLATES[style.template] || TEMPLATES.hormozi;
  return {
    ...t,
    font: style.font && style.font !== 'auto' ? style.font : t.font,
    color: style.color || t.color,
    hi: style.highlight || t.hi,
    anim: style.anim && style.anim !== 'auto' ? style.anim : t.anim,
    stroke: style.stroke == null ? t.stroke : style.stroke > 0 ? [style.strokeColor || '#000000', style.stroke] : null,
    shadow: style.shadow, shadowColor: style.shadowColor || '#000000',
    soft: style.shadow == null && t.soft,
    letter: style.letter || 0, word: style.word ?? 0.3, lineGap: style.lineGap || 1.45,
    panel: !style.panel || style.panel === 'auto' ? t.panel : style.panel === 'none' ? null : style.panel,
    mode: !style.mode || style.mode === 'auto' ? t.mode : style.mode,
    glow: style.glow === undefined ? t.glow : style.glow === '' ? null : style.glow,
    wordBox: style.wordBox === undefined ? t.wordBox : style.wordBox === '' ? null : style.wordBox,
    entryDir: style.entryDir || 'none', entryMotion: style.entryMotion || '', entryStagger: style.entryStagger || 'line', entrySpeed: style.entrySpeed || 1,
  };
}
const captionPx = (style, L, w, h) => (Math.min(w, h) * style.size * (L.scale || 1)) / 100;

function paint(ctx, fill, px) {
  if (!Array.isArray(fill)) return fill;
  const g = ctx.createLinearGradient(0, -px * 0.6, 0, px * 0.6);
  fill.forEach((c, i) => g.addColorStop(i / (fill.length - 1), c));
  return g;
}
const solid = (c) => (Array.isArray(c) ? c[1] : c);

// ইংরেজি শব্দের প্রথম অক্ষর বড় হাতের (প্রিভিউ ও export দুটোতেই)
const capFirst = (s) => s.replace(/^([^\p{L}\p{N}]*)([a-z])/u, (_, a, b) => a + b.toUpperCase());

/** শব্দগুলোকে সারিতে ভাগ করে (ctx.font আগে সেট থাকতে হবে); "|" দিলে নতুন সারি */
function layout(ctx, words, px, max, L) {
  const parts = [[]];
  for (const word of words) word.w === '|' ? parts.push([]) : parts[parts.length - 1].push(word);
  const rows = [];
  for (const part of parts.filter((p) => p.length)) {
    // বাড়তি ফাঁক শুধু ইংরেজি সারিতে
    const spaced = L.spaced && !part.some((w) => /[\u0980-\u09ff]/.test(w.w));
    const ls = px * (L.letter + (spaced ? L.spaced : 0)), gap = px * L.word + ls * 2;
    ctx.letterSpacing = `${ls}px`;
    let row = null;
    for (const word of part) {
      const width = ctx.measureText(capFirst(word.w)).width;
      if (!row || row.width + gap + width > max) rows.push((row = { items: [], width: 0, gap, ls }));
      row.width += (row.items.length ? gap : 0) + width;
      row.items.push({ word, width });
    }
  }
  ctx.letterSpacing = '0px';
  if (!rows.length) rows.push({ items: [], width: 0, gap: 0, ls: 0 });
  return { rows };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
}
/* production background: (x,y,w,h) = caption box */
const box = (ctx, x, y, w, h, r, fill) => { roundRect(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); };
const lift = (ctx, px) => { ctx.shadowColor = 'rgba(0,0,0,.32)'; ctx.shadowBlur = px * 0.35; ctx.shadowOffsetY = px * 0.12; };
const flat = (ctx) => { ctx.shadowColor = 'transparent'; };
// একই frame-এ সবসময় একই আকার (random নয়, তাই video কাঁপবে না)
const noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const shape = (ctx, points, fill) => {
  ctx.beginPath(); points.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
};
const dot = (ctx, x, y, r, fill) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
// চার ধার আঁকাবাঁকা আয়তক্ষেত্র
const ragged = (x, y, w, h, amp, seed, n = 22) => {
  const out = [], j = (i) => (noise(i + seed) - 0.5) * amp * 2;
  for (let i = 0; i <= n; i++) out.push([x + (w * i) / n, y + j(i)]);
  for (let i = 1; i < 6; i++) out.push([x + w + j(i + 40), y + (h * i) / 6]);
  for (let i = n; i >= 0; i--) out.push([x + (w * i) / n, y + h + j(i + 60)]);
  for (let i = 5; i > 0; i--) out.push([x + j(i + 90), y + (h * i) / 6]);
  return out;
};
const oval = (ctx, x, y, rx, ry, fill, rot = 0) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); };
const path = (ctx, points, color, width) => {
  ctx.beginPath(); points.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
};
const flower = (ctx, x, y, r, petal, core = '#ffd60a') => {
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; dot(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.7, petal); }
  dot(ctx, x, y, r * 0.65, core);
};
const PANELS = {
  rickshaw(ctx, x, y, w, h, px) {
    lift(ctx, px);
    [['#ffd100', 0.34], ['#009b55', 0.24], ['#e1146a', 0.13], ['#0a78c2', 0]].forEach(([c, g]) => { box(ctx, x - px * g, y - px * g, w + px * g * 2, h + px * g * 2, px * (0.3 + g), c); flat(ctx); });
    for (let a = x; a <= x + w; a += px * 0.32) { dot(ctx, a, y - px * 0.18, px * 0.055, '#fff'); dot(ctx, a, y + h + px * 0.18, px * 0.055, '#fff'); }
    for (const [fx, fy] of [[x - px * 0.25, y - px * 0.22], [x + w + px * 0.25, y - px * 0.22], [x - px * 0.25, y + h + px * 0.22], [x + w + px * 0.25, y + h + px * 0.22]]) flower(ctx, fx, fy, px * 0.17, '#ff3d7f');
  },
  kite(ctx, x, y, w, h, px) {
    const cx = x + w / 2, cy = y + h / 2, l = x - px * 0.75, r = x + w + px * 0.75, t = y - px * 0.6, b = y + h + px * 0.6;
    lift(ctx, px); shape(ctx, [[l, cy], [cx, t], [cx, cy]], '#e63946'); shape(ctx, [[cx, t], [r, cy], [cx, cy]], '#1d3fbf');
    shape(ctx, [[r, cy], [cx, b], [cx, cy]], '#e63946'); shape(ctx, [[cx, b], [l, cy], [cx, cy]], '#1d3fbf'); flat(ctx);
    box(ctx, x, y + px * 0.08, w, h - px * 0.16, px * 0.2, 'rgba(12,10,40,.62)');
    const tail = Array.from({ length: 14 }, (_, i) => [cx + i * px * 0.2, b + Math.sin(i * 0.9) * px * 0.17 + i * px * 0.02]);
    path(ctx, tail, '#ffffff', px * 0.035);
    for (let i = 2; i < 14; i += 3) { const [a, c] = tail[i]; shape(ctx, [[a - px * 0.14, c - px * 0.11], [a, c], [a - px * 0.14, c + px * 0.11]], '#ffd60a'); shape(ctx, [[a + px * 0.14, c - px * 0.11], [a, c], [a + px * 0.14, c + px * 0.11]], '#ffd60a'); }
  },
  boat(ctx, x, y, w, h, px) {
    const b = y + h;
    lift(ctx, px); shape(ctx, [[x - px * 0.8, y + h * 0.25], [x, y + px * 0.1], [x + w * 0.38, y], [x + w / 2, y - px * 0.75], [x + w * 0.62, y], [x + w, y + px * 0.1], [x + w + px * 0.8, y + h * 0.25], [x + w, b + px * 0.15], [x, b + px * 0.15]], '#fbf3dd'); flat(ctx);
    path(ctx, [[x + w / 2, y - px * 0.75], [x + w / 2, y]], '#c9b88f', px * 0.035); path(ctx, [[x - px * 0.8, y + h * 0.25], [x, b + px * 0.15]], '#c9b88f', px * 0.035);
    for (const [c, dy] of [['#3aa7e0', 0], ['#1d6fb8', 0.25]]) {
      const pts = Array.from({ length: 41 }, (_, i) => [x - px * 0.9 + ((w + px * 1.8) * i) / 40, b + px * (dy + 0.1) + Math.sin(i * 0.95 + dy * 12) * px * 0.1]);
      shape(ctx, [...pts, [x + w + px * 0.9, b + px * (dy + 0.4)], [x - px * 0.9, b + px * (dy + 0.4)]], c);
    }
  },
  fanush(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x - px * 0.4, y - px * 0.15, w + px * 0.8, h + px * 0.3, px * 0.5, '#17163f'); flat(ctx);
    for (let i = 0; i < 24; i++) dot(ctx, x + w * noise(i + 5), y + h * noise(i + 45), px * 0.018, '#fff');
    for (const [fx, fy, s] of [[x - px * 0.35, y - px * 0.35, 1], [x + w + px * 0.35, y - px * 0.55, 0.8], [x + w * 0.72, y - px * 0.75, 0.5], [x + w * 0.12, y + h + px * 0.45, 0.55]]) {
      const u = px * s; ctx.save(); ctx.shadowColor = '#ff9e2c'; ctx.shadowBlur = px * 0.6;
      shape(ctx, [[fx - u * 0.32, fy - u * 0.4], [fx, fy - u * 0.52], [fx + u * 0.32, fy - u * 0.4], [fx + u * 0.22, fy + u * 0.38], [fx - u * 0.22, fy + u * 0.38]], '#ff8c1a'); ctx.restore();
      oval(ctx, fx, fy + u * 0.18, u * 0.13, u * 0.2, '#fff3b0');
    }
  },
  leaf(ctx, x, y, w, h, px) {
    const l = x - px * 0.9, r = x + w + px * 0.9, m = y + h / 2;
    lift(ctx, px); ctx.beginPath(); ctx.moveTo(l, m); ctx.bezierCurveTo(x, y - px * 0.75, x + w * 0.75, y - px * 0.75, r, m); ctx.bezierCurveTo(x + w * 0.75, y + h + px * 0.75, x, y + h + px * 0.75, l, m);
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#3f9b2f'); g.addColorStop(1, '#17601f'); ctx.fillStyle = g; ctx.fill(); flat(ctx);
    ctx.save(); ctx.clip();
    path(ctx, [[l - px * 0.25, m + px * 0.08], [r - px * 0.2, m]], '#b7e36a', px * 0.06);
    for (let a = x; a < x + w; a += px * 0.4) { path(ctx, [[a, m], [a + px * 0.45, y - px * 0.18]], 'rgba(183,227,106,.4)', px * 0.028); path(ctx, [[a, m], [a + px * 0.45, y + h + px * 0.18]], 'rgba(183,227,106,.4)', px * 0.028); }
    ctx.restore();
  },
  alpana(ctx, x, y, w, h, px) {
    const m = y + h / 2;
    lift(ctx, px); box(ctx, x - px * 0.3, y, w + px * 0.6, h, h / 2, '#a4161a'); flat(ctx);
    for (const cx of [x - px * 0.3, x + w + px * 0.3]) {
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; oval(ctx, cx + Math.cos(a) * px * 0.55, m + Math.sin(a) * px * 0.55, px * 0.22, px * 0.09, '#fff', a); }
      dot(ctx, cx, m, px * 0.38, '#a4161a'); flower(ctx, cx, m, px * 0.15, '#fff');
    }
    for (let a = x + px * 0.3; a < x + w - px * 0.2; a += px * 0.3) for (const e of [y - px * 0.14, y + h + px * 0.14]) dot(ctx, a, e, px * 0.065, '#fff');
  },
  balloon(ctx, x, y, w, h, px) {
    const colors = ['#ff4d6d', '#ffd60a', '#4cc9f0', '#80ed99'];
    [0.04, 0.2, 0.8, 0.96].forEach((f, i) => {
      const bx = x + w * f + (i < 2 ? -px * 0.3 : px * 0.3), by = y - px * (i % 2 ? 0.95 : 0.65);
      path(ctx, [[bx, by + px * 0.35], [x + w * f, y + px * 0.1]], '#e8e8e8', px * 0.025);
      oval(ctx, bx, by, px * 0.3, px * 0.37, colors[i]); oval(ctx, bx - px * 0.1, by - px * 0.13, px * 0.07, px * 0.11, 'rgba(255,255,255,.7)', 0.5);
    });
    lift(ctx, px); box(ctx, x - px * 0.15, y, w + px * 0.3, h, px * 0.22, '#fff8ef');
  },
  plane(ctx, x, y, w, h, px) {
    const m = y + h / 2, nose = x + w + px * 1.25;
    lift(ctx, px); shape(ctx, [[x - px * 0.5, y], [x + w, y], [x + w, y + h], [x - px * 0.5, y + h], [x - px * 0.12, m]], '#fefae0'); flat(ctx);
    path(ctx, [[x + w, y], [nose - px * 0.5, m], [x + w, y + h]], '#ffffff', px * 0.03);
    oval(ctx, nose, m, px * 0.55, px * 0.19, '#e63946'); shape(ctx, [[nose - px * 0.1, m], [nose - px * 0.35, m - px * 0.65], [nose + px * 0.18, m]], '#f1faee');
    shape(ctx, [[nose - px * 0.42, m], [nose - px * 0.62, m - px * 0.4], [nose - px * 0.25, m]], '#f1faee'); oval(ctx, nose + px * 0.57, m, px * 0.04, px * 0.34, '#dfe6ee');
  },
  clap(ctx, x, y, w, h, px) {
    const l = x - px * 0.25, fw = w + px * 0.5;
    lift(ctx, px); box(ctx, l, y, fw, h + px * 0.15, px * 0.1, '#16171b'); flat(ctx);
    const bar = (top, tilt) => {
      ctx.save(); ctx.translate(l, top); ctx.rotate(tilt); box(ctx, 0, -px * 0.34, fw, px * 0.34, px * 0.04, '#f4f4f4');
      ctx.beginPath(); ctx.rect(0, -px * 0.34, fw, px * 0.34); ctx.clip();
      for (let a = 0; a < fw; a += px * 0.65) shape(ctx, [[a, -px * 0.34], [a + px * 0.32, -px * 0.34], [a + px * 0.52, 0], [a + px * 0.2, 0]], '#16171b');
      ctx.restore();
    };
    bar(y, 0); bar(y - px * 0.38, -0.07); dot(ctx, l + px * 0.14, y - px * 0.33, px * 0.09, '#9aa0a8');
  },
  cassette(ctx, x, y, w, h, px) {
    const l = x - px * 0.75, fw = w + px * 1.5, m = y + h / 2;
    lift(ctx, px); box(ctx, l, y - px * 0.45, fw, h + px * 1.05, px * 0.22, '#2f3542'); flat(ctx);
    box(ctx, l + px * 0.14, y - px * 0.3, fw - px * 0.28, h + px * 0.4, px * 0.1, '#f6d7a7'); ctx.fillStyle = '#e4572e'; ctx.fillRect(l + px * 0.14, y - px * 0.3, fw - px * 0.28, px * 0.17);
    for (const cx of [x - px * 0.28, x + w + px * 0.28]) { dot(ctx, cx, m, px * 0.28, '#1b1e26'); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; path(ctx, [[cx + Math.cos(a) * px * 0.1, m + Math.sin(a) * px * 0.1], [cx + Math.cos(a) * px * 0.25, m + Math.sin(a) * px * 0.25]], '#fff', px * 0.06); } }
    shape(ctx, [[x + w * 0.22, y + h + px * 0.25], [x + w * 0.78, y + h + px * 0.25], [x + w * 0.83, y + h + px * 0.6], [x + w * 0.17, y + h + px * 0.6]], '#1b1e26');
  },
  window(ctx, x, y, w, h, px) {
    const l = x - px * 0.25, fw = w + px * 0.5, t = y - px * 0.55;
    lift(ctx, px); box(ctx, l, t, fw, h + px * 0.75, 0, '#c3c7cb'); flat(ctx);
    path(ctx, [[l, t + h + px * 0.75], [l, t], [l + fw, t]], '#fff', px * 0.07); path(ctx, [[l + fw, t], [l + fw, t + h + px * 0.75], [l, t + h + px * 0.75]], '#404040', px * 0.07);
    ctx.fillStyle = '#0a246a'; ctx.fillRect(l + px * 0.09, t + px * 0.09, fw - px * 0.18, px * 0.38);
    for (let i = 0; i < 3; i++) { const bx = l + fw - px * (0.43 + i * 0.34); ctx.fillStyle = '#d4d0c8'; ctx.fillRect(bx, t + px * 0.13, px * 0.28, px * 0.28); }
    path(ctx, [[l + fw - px * 0.36, t + px * 0.2], [l + fw - px * 0.22, t + px * 0.34]], '#000', px * 0.04); path(ctx, [[l + fw - px * 0.22, t + px * 0.2], [l + fw - px * 0.36, t + px * 0.34]], '#000', px * 0.04);
    ctx.fillStyle = '#fff'; ctx.fillRect(l + px * 0.12, y + px * 0.03, fw - px * 0.24, h);
  },
  pixel(ctx, x, y, w, h, px) {
    const u = px * 0.11, step = (g, c) => { ctx.fillStyle = c; ctx.fillRect(x - px * 0.2 - g + u, y - g, w + px * 0.4 + g * 2 - u * 2, h + g * 2); ctx.fillRect(x - px * 0.2 - g, y - g + u, w + px * 0.4 + g * 2, h + g * 2 - u * 2); };
    step(u * 2, '#000'); step(u, '#fff'); step(0, '#1b2a8a');
    const hx = x - px * 0.25, hy = y - px * 0.5;
    ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'].forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') { ctx.fillStyle = '#ff2e4d'; ctx.fillRect(hx + i * u, hy + j * u, u + 0.5, u + 0.5); } }));
    shape(ctx, [[x + w - px * 0.2, y + h + u * 3], [x + w + px * 0.2, y + h + u * 3], [x + w, y + h + u * 5]], '#fff');
  },
  chat(ctx, x, y, w, h, px) {
    const l = x - px * 0.3, r = x + w + px * 0.3;
    lift(ctx, px); box(ctx, l, y - px * 0.08, r - l, h + px * 0.45, px * 0.4, '#d9fdd3'); shape(ctx, [[r - px * 0.4, y - px * 0.08], [r + px * 0.35, y - px * 0.08], [r, y + px * 0.4]], '#d9fdd3'); flat(ctx);
    for (const dx of [0, 0.17]) path(ctx, [[r - px * (0.7 - dx), y + h + px * 0.13], [r - px * (0.62 - dx), y + h + px * 0.22], [r - px * (0.44 - dx), y + h]], '#34b7f1', px * 0.05);
  },
  police(ctx, x, y, w, h, px) {
    const l = x - px * 0.9, fw = w + px * 1.8;
    const tape = (cy, tilt, th) => {
      ctx.save(); ctx.translate(x + w / 2, cy); ctx.rotate(tilt); ctx.fillStyle = '#ffd60a'; ctx.fillRect(-fw / 2, -th / 2, fw, th);
      ctx.beginPath(); ctx.rect(-fw / 2, -th / 2, fw, th); ctx.clip();
      for (let a = -fw / 2; a < fw / 2; a += px * 0.45) shape(ctx, [[a, -th / 2], [a + px * 0.22, -th / 2], [a + px * 0.08, -th / 2 + px * 0.18], [a - px * 0.14, -th / 2 + px * 0.18]], '#111');
      for (let a = -fw / 2; a < fw / 2; a += px * 0.45) shape(ctx, [[a, th / 2 - px * 0.18], [a + px * 0.22, th / 2 - px * 0.18], [a + px * 0.08, th / 2], [a - px * 0.14, th / 2]], '#111');
      ctx.restore();
    };
    lift(ctx, px); tape(y + h / 2, 0.09, px * 0.7); tape(y + h / 2, -0.025, h + px * 0.15);
  },
  road(ctx, x, y, w, h, px) {
    ctx.fillStyle = '#9aa2ab'; for (const a of [x + w * 0.18, x + w * 0.82]) ctx.fillRect(a - px * 0.09, y + h, px * 0.18, px * 1.05);
    lift(ctx, px); shape(ctx, [[x - px * 0.4, y - px * 0.25], [x + w + px * 0.3, y - px * 0.25], [x + w + px * 1.05, y + h / 2], [x + w + px * 0.3, y + h + px * 0.25], [x - px * 0.4, y + h + px * 0.25]], '#0b6e3f'); flat(ctx);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = px * 0.06; ctx.beginPath(); ctx.moveTo(x - px * 0.27, y - px * 0.12); ctx.lineTo(x + w + px * 0.25, y - px * 0.12); ctx.lineTo(x + w + px * 0.86, y + h / 2); ctx.lineTo(x + w + px * 0.25, y + h + px * 0.12); ctx.lineTo(x - px * 0.27, y + h + px * 0.12); ctx.closePath(); ctx.stroke();
  },
  letter(ctx, x, y, w, h, px) {
    const l = x - px * 0.55, r = x + w + px * 0.55, b = y + h + px * 0.75, m = x + w / 2;
    lift(ctx, px); shape(ctx, [[l, y + h * 0.5], [m, y - px * 0.8], [r, y + h * 0.5], [r, b], [l, b]], '#b9545f'); flat(ctx);
    box(ctx, x - px * 0.2, y - px * 0.15, w + px * 0.4, h + px * 0.5, px * 0.08, '#fffaf0');
    shape(ctx, [[l, y + h * 0.65], [m, b - px * 0.2], [r, y + h * 0.65], [r, b], [l, b]], '#e8858d'); path(ctx, [[l, b], [m, b - px * 0.45], [r, b]], '#c9636d', px * 0.04);
    const hx = m, hy = b - px * 0.2; dot(ctx, hx - px * 0.1, hy, px * 0.13, '#c1121f'); dot(ctx, hx + px * 0.1, hy, px * 0.13, '#c1121f'); shape(ctx, [[hx - px * 0.22, hy + px * 0.05], [hx + px * 0.22, hy + px * 0.05], [hx, hy + px * 0.3]], '#c1121f');
  },
  ice(ctx, x, y, w, h, px) {
    const l = x - px * 0.3, fw = w + px * 0.6, g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8fd3ff');
    for (let i = 0, a = l + px * 0.1; a < l + fw - px * 0.25; i++, a += px * 0.34) shape(ctx, [[a, y + h - px * 0.1], [a + px * 0.24, y + h - px * 0.1], [a + px * 0.11, y + h + px * (0.2 + noise(i + 3) * 0.75)]], 'rgba(170,222,255,.95)');
    lift(ctx, px); box(ctx, l, y, fw, h, px * 0.16, g); flat(ctx); ctx.strokeStyle = '#fff'; ctx.lineWidth = px * 0.07; ctx.stroke();
    for (let i = 0, a = l + px * 0.2; a < l + fw - px * 0.1; i++, a += px * 0.45) oval(ctx, a, y, px * 0.34, px * (0.14 + noise(i) * 0.14), '#fff');
  },
  garden(ctx, x, y, w, h, px) {
    const l = x - px * 0.4, fw = w + px * 0.8;
    lift(ctx, px); box(ctx, l, y - px * 0.05, fw, h, px * 0.3, '#fdf6e3'); flat(ctx);
    for (let i = 0, a = l; a < l + fw; i++, a += px * 0.14) shape(ctx, [[a - px * 0.1, y + h + px * 0.35], [a + (noise(i) - 0.5) * px * 0.35, y + h - px * (0.05 + noise(i + 9) * 0.3)], [a + px * 0.1, y + h + px * 0.35]], i % 2 ? '#2d8a34' : '#63b832');
    ['#ff5d8f', '#ffffff', '#b06cff', '#ff7b00'].forEach((c, i) => flower(ctx, l + fw * (0.06 + i * 0.29), y + h + px * 0.18, px * 0.14, c));
    flower(ctx, l + px * 0.05, y, px * 0.2, '#ff5d8f'); flower(ctx, l + fw - px * 0.05, y, px * 0.2, '#b06cff');
  },
  rain(ctx, x, y, w, h, px) {
    for (let i = 0, a = x; a < x + w; i++, a += px * 0.36) { const t = y + h + px * (0.28 + noise(i + 2) * 0.45); path(ctx, [[a, t], [a - px * 0.1, t + px * 0.28]], '#4cc9f0', px * 0.065); }
    const puff = (c, g) => {
      box(ctx, x - px * 0.45 - g, y - g, w + px * 0.9 + g * 2, h + g * 2, h / 2 + g, c);
      for (let i = 0; i < 5; i++) dot(ctx, x + (w * i) / 4, y + px * 0.14, px * (i % 2 ? 0.72 : 0.5) + g, c);
    };
    lift(ctx, px); puff('#8fa6c4', px * 0.08); flat(ctx); puff('#eef4fc', 0);
  },
  crt(ctx, x, y, w, h, px) {
    const l = x - px * 0.35, fw = w + px * 1.25, m = x + w / 2;
    path(ctx, [[m - px * 0.8, y - px * 1.05], [m, y - px * 0.35], [m + px * 0.8, y - px * 1.05]], '#cfd3da', px * 0.06);
    for (const a of [l + fw * 0.18, l + fw * 0.82]) shape(ctx, [[a - px * 0.16, y + h + px * 0.3], [a + px * 0.16, y + h + px * 0.3], [a, y + h + px * 0.75]], '#3a2314');
    lift(ctx, px); box(ctx, l, y - px * 0.4, fw, h + px * 0.8, px * 0.35, '#8b5a2b'); flat(ctx);
    box(ctx, x - px * 0.18, y - px * 0.18, w + px * 0.36, h + px * 0.36, px * 0.3, '#0c1f16');
    ctx.fillStyle = 'rgba(120,255,160,.09)'; for (let a = y - px * 0.1; a < y + h + px * 0.1; a += px * 0.13) ctx.fillRect(x - px * 0.15, a, w + px * 0.3, px * 0.05);
    for (const dy of [0.25, 0.75]) { dot(ctx, x + w + px * 0.54, y + h * dy, px * 0.2, '#e6d3a8'); path(ctx, [[x + w + px * 0.54, y + h * dy], [x + w + px * 0.54, y + h * dy - px * 0.18]], '#3a2314', px * 0.05); }
  },
  burnt(ctx, x, y, w, h, px) {
    lift(ctx, px);
    [['#1a0d05', 0.22, 3], ['#6b2f0c', 0.15, 9], ['#c98b3c', 0.08, 15], ['#f1dcae', 0, 21]].forEach(([c, g, seed]) => {
      shape(ctx, ragged(x - px * g, y - px * g * 0.6, w + px * g * 2, h + px * g * 1.2, px * 0.13, seed, 26), c); flat(ctx);
    });
    for (let i = 0; i < 18; i++) {
      ctx.save(); ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = px * 0.25;
      dot(ctx, x + w * noise(i + 4), (i % 2 ? y - px * 0.18 : y + h + px * 0.18) + (noise(i + 30) - 0.5) * px * 0.3, px * (0.02 + noise(i + 60) * 0.045), '#ffa01c'); ctx.restore();
    }
  },
  slime(ctx, x, y, w, h, px) {
    const l = x - px * 0.25, fw = w + px * 0.5, n = Math.max(4, Math.round(fw / (px * 0.75))), s = fw / n;
    const path = () => {
      ctx.beginPath(); ctx.moveTo(l, y + px * 0.1); ctx.quadraticCurveTo(l + fw * 0.25, y - px * 0.3, l + fw * 0.5, y - px * 0.08); ctx.quadraticCurveTo(l + fw * 0.8, y - px * 0.32, l + fw, y + px * 0.08);
      ctx.lineTo(l + fw, y + h - px * 0.15);
      for (let i = n - 1; i >= 0; i--) {
        const a = l + s * i, d = px * (0.12 + noise(i + 2) * 0.62);
        ctx.bezierCurveTo(a + s, y + h, a + s * 0.72, y + h - px * 0.1, a + s * 0.68, y + h + d * 0.6);
        ctx.bezierCurveTo(a + s * 0.75, y + h + d + px * 0.2, a + s * 0.25, y + h + d + px * 0.2, a + s * 0.32, y + h + d * 0.6);
        ctx.bezierCurveTo(a + s * 0.28, y + h - px * 0.1, a, y + h, a, y + h - px * 0.15);
      }
      ctx.closePath();
    };
    lift(ctx, px); path(); ctx.fillStyle = '#76d72e'; ctx.fill(); flat(ctx);
    ctx.lineWidth = px * 0.08; ctx.strokeStyle = '#2f7d0c'; ctx.stroke();
    ctx.lineWidth = px * 0.09; ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(l + px * 0.25, y + px * 0.18); ctx.quadraticCurveTo(l + fw * 0.2, y - px * 0.08, l + fw * 0.4, y + px * 0.04); ctx.stroke();
  },
  shatter(ctx, x, y, w, h, px) {
    const cx = x + w * 0.58, cy = y + h / 2, n = 14;
    const rim = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, k = i % 2 ? 0.82 + noise(i) * 0.1 : 1.05 + noise(i + 7) * 0.2;
      return [x + w / 2 + Math.cos(a) * (w / 2 + px * 0.55) * k, cy + Math.sin(a) * (h / 2 + px * 0.28) * k];
    });
    rim.forEach((a, i) => {
      const b = rim[(i + 1) % n], push = px * 0.05, mx = (a[0] + b[0]) / 2 - cx, my = (a[1] + b[1]) / 2 - cy, len = Math.hypot(mx, my) || 1;
      ctx.save(); ctx.translate((mx / len) * push, (my / len) * push);
      shape(ctx, [[cx, cy], a, b], `rgba(${20 + Math.round(noise(i + 3) * 40)},${90 + Math.round(noise(i + 5) * 80)},${150 + Math.round(noise(i + 9) * 70)},.9)`);
      ctx.lineWidth = px * 0.035; ctx.strokeStyle = 'rgba(225,248,255,.9)'; ctx.stroke(); ctx.restore();
    });
  },
  stone(ctx, x, y, w, h, px) {
    const pts = ragged(x - px * 0.3, y - px * 0.06, w + px * 0.6, h + px * 0.08, px * 0.12, 33, 12);
    lift(ctx, px); shape(ctx, pts.map(([a, b]) => [a + px * 0.2, b + px * 0.26]), '#4b473f'); flat(ctx);
    const g = ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#d8d3c7'); g.addColorStop(1, '#9b958a'); shape(ctx, pts, g);
    for (let i = 0; i < 70; i++) dot(ctx, x + w * noise(i + 100), y + h * noise(i + 300), px * (0.012 + noise(i) * 0.03), i % 3 ? 'rgba(60,54,44,.35)' : 'rgba(255,255,255,.45)');
    ctx.strokeStyle = '#3d3930'; ctx.lineWidth = px * 0.045; ctx.beginPath();
    ctx.moveTo(x - px * 0.3, y + h * 0.3); ctx.lineTo(x - px * 0.02, y + h * 0.42); ctx.lineTo(x - px * 0.1, y + h * 0.62); ctx.lineTo(x + px * 0.18, y + h * 0.8);
    ctx.moveTo(x + w * 0.82, y - px * 0.08); ctx.lineTo(x + w * 0.8, y + h * 0.14); ctx.lineTo(x + w * 0.86, y + h * 0.22); ctx.stroke();
  },
  hanging(ctx, x, y, w, h, px) {
    ctx.lineWidth = px * 0.07; ctx.strokeStyle = '#c9ced6';
    for (const cx of [x + w * 0.14, x + w * 0.86]) for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.ellipse(cx, y - px * (0.14 + i * 0.22), i % 2 ? px * 0.05 : px * 0.11, px * 0.15, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.save(); ctx.rotate(-0.018); lift(ctx, px);
    box(ctx, x - px * 0.3, y, w + px * 0.6, h, px * 0.2, '#3b2212'); flat(ctx);
    ['#8a562c', '#a06a38', '#7c4a24'].forEach((c, i) => box(ctx, x - px * 0.2, y + px * 0.1 + ((h - px * 0.2) / 3) * i, w + px * 0.4, (h - px * 0.2) / 3 - px * 0.04, px * 0.07, c));
    for (const cx of [x + w * 0.14, x + w * 0.86]) { dot(ctx, cx, y + px * 0.08, px * 0.13, '#e9edf2'); dot(ctx, cx, y + px * 0.08, px * 0.055, '#3b4048'); }
    ctx.restore();
  },
  breakout(ctx, x, y, w, h, px) {
    const cx = x + w / 2, cy = y + h / 2;
    const star = (rx, ry, seed, fill) => shape(ctx, Array.from({ length: 22 }, (_, i) => {
      const a = (i / 22) * Math.PI * 2, k = i % 2 ? 0.88 + noise(i + seed) * 0.1 : 1.08 + noise(i + seed) * 0.16;
      return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
    }), fill);
    const rx = w / 2 + px * 0.65, ry = h / 2 + px * 0.5;
    lift(ctx, px); star(rx * 1.06, ry * 1.12, 5, '#b5472f'); flat(ctx);
    ctx.save(); ctx.clip(); ctx.strokeStyle = '#f0d2bd'; ctx.lineWidth = px * 0.035;
    const bh = px * 0.34, bw = px * 0.8;
    for (let r = 0, by = cy - ry * 1.5; by < cy + ry * 1.5; by += bh, r++) {
      ctx.beginPath(); ctx.moveTo(cx - rx * 1.5, by); ctx.lineTo(cx + rx * 1.5, by);
      for (let bx = cx - rx * 1.5 + (r % 2 ? bw / 2 : 0); bx < cx + rx * 1.5; bx += bw) { ctx.moveTo(bx, by); ctx.lineTo(bx, by + bh); }
      ctx.stroke();
    }
    ctx.restore();
    star(rx * 0.92, ry * 0.9, 40, '#efe6d8'); star(rx * 0.86, ry * 0.82, 40, '#16121c');
    for (let i = 0; i < 9; i++) {
      const a = noise(i + 11) * Math.PI * 2, ox = cx + Math.cos(a) * rx * 1.2, oy = cy + Math.sin(a) * ry * 1.2, s = px * (0.08 + noise(i) * 0.12);
      shape(ctx, [[ox - s, oy], [ox, oy - s * 0.8], [ox + s, oy + s * 0.3], [ox - s * 0.2, oy + s]], '#c65a3c');
    }
  },
  ribbon(ctx, x, y, w, h, px) {
    const l = x - px * 0.15, r = x + w + px * 0.15, d = px * 0.42;
    lift(ctx, px);
    shape(ctx, [[l + d, y + d], [l - px * 0.75, y + d], [l - px * 0.35, y + d + h / 2], [l - px * 0.75, y + d + h], [l + d, y + d + h]], '#8f1226');
    shape(ctx, [[r - d, y + d], [r + px * 0.75, y + d], [r + px * 0.35, y + d + h / 2], [r + px * 0.75, y + d + h], [r - d, y + d + h]], '#8f1226'); flat(ctx);
    shape(ctx, [[l, y + h], [l + d, y + h], [l + d, y + h + d]], '#4d0813'); shape(ctx, [[r, y + h], [r - d, y + h], [r - d, y + h + d]], '#4d0813');
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#e63950'); g.addColorStop(1, '#b5152f');
    lift(ctx, px); box(ctx, l, y, r - l, h, 0, g); flat(ctx);
    ctx.fillStyle = '#ffd166'; ctx.fillRect(l, y + px * 0.09, r - l, px * 0.04); ctx.fillRect(l, y + h - px * 0.13, r - l, px * 0.04);
  },
  denim(ctx, x, y, w, h, px) {
    const pts = ragged(x - px * 0.35, y - px * 0.1, w + px * 0.7, h + px * 0.2, px * 0.05, 51, 40);
    lift(ctx, px); shape(ctx, pts, '#2d5b8c'); flat(ctx);
    ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = px * 0.025;
    for (let i = x - h - px; i < x + w + px; i += px * 0.11) { ctx.beginPath(); ctx.moveTo(i, y + h + px * 0.3); ctx.lineTo(i + h + px * 0.6, y - px * 0.3); ctx.stroke(); }
    ctx.restore();
    ctx.setLineDash([px * 0.17, px * 0.1]); ctx.strokeStyle = '#ffb454'; ctx.lineWidth = px * 0.055; ctx.lineCap = 'round';
    roundRect(ctx, x - px * 0.18, y + px * 0.06, w + px * 0.36, h - px * 0.12, px * 0.22); ctx.stroke(); ctx.setLineDash([]);
  },
  puzzle(ctx, x, y, w, h, px) {
    const l = x - px * 0.2, r = x + w + px * 0.2, m = y + h / 2, k = px * 0.34, cx = x + w / 2;
    const path = () => {
      ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(cx - k * 0.6, y); ctx.bezierCurveTo(cx - k * 1.6, y - k * 1.5, cx + k * 1.6, y - k * 1.5, cx + k * 0.6, y); ctx.lineTo(r, y);
      ctx.lineTo(r, m - k * 0.6); ctx.bezierCurveTo(r + k * 1.5, m - k * 1.6, r + k * 1.5, m + k * 1.6, r, m + k * 0.6); ctx.lineTo(r, y + h);
      ctx.lineTo(cx + k * 0.6, y + h); ctx.bezierCurveTo(cx + k * 1.6, y + h - k * 1.5, cx - k * 1.6, y + h - k * 1.5, cx - k * 0.6, y + h); ctx.lineTo(l, y + h);
      ctx.lineTo(l, m + k * 0.6); ctx.bezierCurveTo(l + k * 1.5, m + k * 1.6, l + k * 1.5, m - k * 1.6, l, m - k * 0.6); ctx.closePath();
    };
    ctx.save(); ctx.translate(px * 0.14, px * 0.18); lift(ctx, px); path(); ctx.fillStyle = '#3b1e8f'; ctx.fill(); ctx.restore();
    path(); ctx.fillStyle = '#6c47ff'; ctx.fill(); ctx.lineWidth = px * 0.06; ctx.strokeStyle = '#b9a5ff'; ctx.stroke();
  },
  spray(ctx, x, y, w, h, px) {
    const m = y + h / 2;
    ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = '#ff2e88';
    for (let i = 0; i < 4; i++) {
      const by = y + h * (0.17 + i * 0.22);
      ctx.lineWidth = h * 0.3; ctx.beginPath(); ctx.moveTo(x - px * (0.1 + noise(i) * 0.4), by + px * 0.12);
      ctx.quadraticCurveTo(x + w / 2, by - px * 0.22, x + w + px * (0.1 + noise(i + 4) * 0.4), by - px * 0.06); ctx.stroke();
    }
    for (let i = 0; i < 90; i++) dot(ctx, x - px * 0.6 + (w + px * 1.2) * noise(i + 70), m + (noise(i + 170) - 0.5) * (h + px * 0.9), px * (0.012 + noise(i) * 0.035), '#ff2e88');
    for (let i = 0; i < 6; i++) {
      const dx = x + w * (0.06 + i * 0.17), len = px * (0.2 + noise(i + 8) * 0.55);
      ctx.lineWidth = px * 0.11; ctx.beginPath(); ctx.moveTo(dx, y + h - px * 0.15); ctx.lineTo(dx, y + h + len); ctx.stroke(); dot(ctx, dx, y + h + len, px * 0.09, '#ff2e88');
    }
    ctx.restore();
  },
  papercut(ctx, x, y, w, h, px) {
    [['#5f3dc4', 0.42, 3], ['#f06595', 0.27, 17], ['#ffd43b', 0.13, 31], ['#fff9ef', 0, 47]].forEach(([c, g, seed]) => {
      lift(ctx, px); shape(ctx, ragged(x - px * g, y - px * g * 0.7, w + px * g * 2, h + px * g * 1.4, px * 0.09, seed, 12), c);
    });
  },
  broken(ctx, x, y, w, h, px) {
    const l = x - px * 0.35, r = x + w + px * 0.35;
    lift(ctx, px);
    shape(ctx, [[l, y], [x + w * 0.3, y - px * 0.08], [x + w * 0.62, y + px * 0.04], [r - px * 0.25, y - px * 0.05], [r, y + h * 0.22], [r - px * 0.4, y + h * 0.4], [r + px * 0.08, y + h * 0.58], [r - px * 0.2, y + h],
      [x + w * 0.55, y + h + px * 0.08], [x + w * 0.2, y + h - px * 0.03], [l + px * 0.2, y + h + px * 0.05], [l - px * 0.08, y + h * 0.68], [l + px * 0.34, y + h * 0.52], [l - px * 0.05, y + h * 0.3]], '#7a4a24');
    flat(ctx);
    ctx.lineWidth = px * 0.025; ctx.strokeStyle = 'rgba(40,18,4,.55)';
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(l + px * 0.4, y + (h * i) / 6);
      ctx.bezierCurveTo(x + w * 0.3, y + (h * i) / 6 + (noise(i) - 0.5) * px * 0.5, x + w * 0.7, y + (h * i) / 6 + (noise(i + 9) - 0.5) * px * 0.5, r - px * 0.5, y + (h * i) / 6);
      ctx.stroke();
    }
    ctx.lineWidth = px * 0.06; ctx.strokeStyle = '#1f0d02';
    for (const [sx, sy, d] of [[x + w * 0.78, y - px * 0.04, 1], [x + w * 0.2, y + h, -1]]) {
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - px * 0.22, sy + d * h * 0.18); ctx.lineTo(sx + px * 0.05, sy + d * h * 0.27); ctx.lineTo(sx - px * 0.14, sy + d * h * 0.42); ctx.stroke();
    }
    for (const nx of [l + px * 0.5, r - px * 0.6]) { dot(ctx, nx, y + px * 0.22, px * 0.09, '#b8bec6'); dot(ctx, nx, y + px * 0.22, px * 0.03, '#454b52'); }
  },
  torn(ctx, x, y, w, h, px) {
    lift(ctx, px); shape(ctx, ragged(x - px * 0.25, y - px * 0.05, w + px * 0.5, h + px * 0.1, px * 0.11, 5, 34), '#f4ecdc'); flat(ctx);
    for (const [tx, ty, a] of [[x - px * 0.1, y, -0.65], [x + w + px * 0.1, y + h, -0.65]]) {
      ctx.save(); ctx.translate(tx, ty); ctx.rotate(a); ctx.fillStyle = 'rgba(214,180,110,.82)'; ctx.fillRect(-px * 0.6, -px * 0.18, px * 1.2, px * 0.36); ctx.restore();
    }
  },
  sticky(ctx, x, y, w, h, px) {
    lift(ctx, px); shape(ctx, [[x - px * 0.2, y - px * 0.1], [x + w + px * 0.2, y - px * 0.1], [x + w + px * 0.2, y + h - px * 0.3], [x + w - px * 0.25, y + h + px * 0.15], [x - px * 0.2, y + h + px * 0.15]], '#ffe66d'); flat(ctx);
    shape(ctx, [[x + w + px * 0.2, y + h - px * 0.3], [x + w - px * 0.25, y + h + px * 0.15], [x + w - px * 0.18, y + h - px * 0.24]], '#d9b72b');
    lift(ctx, px * 0.5); dot(ctx, x + w / 2, y - px * 0.1, px * 0.18, '#e03131'); flat(ctx); dot(ctx, x + w / 2 - px * 0.05, y - px * 0.16, px * 0.05, '#ffc9c9');
  },
  bubble(ctx, x, y, w, h, px) {
    const tail = (ox, oy, c) => shape(ctx, [[x + w * 0.2 + ox, y + h - px * 0.1 + oy], [x + w * 0.12 + ox, y + h + px * 0.6 + oy], [x + w * 0.36 + ox, y + h - px * 0.1 + oy]], c);
    box(ctx, x - px * 0.25 + px * 0.14, y + px * 0.14, w + px * 0.5, h, px * 0.75, '#111111'); tail(px * 0.14, px * 0.14, '#111111');
    box(ctx, x - px * 0.25, y, w + px * 0.5, h, px * 0.75, '#ffffff'); ctx.lineWidth = px * 0.1; ctx.strokeStyle = '#111111'; ctx.stroke();
    tail(0, 0, '#ffffff'); ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h); ctx.lineTo(x + w * 0.12, y + h + px * 0.6); ctx.lineTo(x + w * 0.36, y + h); ctx.stroke();
  },
  film(ctx, x, y, w, h, px) {
    const l = x - px * 0.25, t = y - px * 0.38, fw = w + px * 0.5, fh = h + px * 0.76;
    lift(ctx, px); box(ctx, l, t, fw, fh, px * 0.08, '#0d0c0b'); flat(ctx);
    const n = Math.max(4, Math.floor(fw / (px * 0.5))), step = fw / n;
    for (let i = 0; i < n; i++) for (const hy of [t + px * 0.09, t + fh - px * 0.27]) box(ctx, l + step * i + step * 0.25, hy, step * 0.5, px * 0.18, px * 0.04, '#f5ecd7');
  },
  ticket(ctx, x, y, w, h, px) {
    const l = x - px * 0.6, r = x + w + px * 0.6, m = y + h / 2, n = px * 0.3;
    lift(ctx, px); ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.arc(r, m, n, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(r, y + h); ctx.lineTo(l, y + h); ctx.arc(l, m, n, Math.PI / 2, -Math.PI / 2, true); ctx.closePath();
    ctx.fillStyle = '#f7d794'; ctx.fill(); flat(ctx);
    ctx.setLineDash([px * 0.14, px * 0.1]); ctx.lineWidth = px * 0.04; ctx.strokeStyle = '#a8492f';
    for (const sx of [x - px * 0.08, x + w + px * 0.08]) { ctx.beginPath(); ctx.moveTo(sx, y + px * 0.12); ctx.lineTo(sx, y + h - px * 0.12); ctx.stroke(); }
    ctx.setLineDash([]);
  },
  metal(ctx, x, y, w, h, px) {
    const g = ctx.createLinearGradient(x, y, x + w * 0.35, y + h);
    ['#f1f4f7', '#9ba5b0', '#e3e8ed', '#848e99', '#cdd3d9'].forEach((c, i) => g.addColorStop(i / 4, c));
    lift(ctx, px); box(ctx, x - px * 0.4, y - px * 0.05, w + px * 0.8, h + px * 0.1, px * 0.2, g); flat(ctx);
    ctx.lineWidth = px * 0.06; ctx.strokeStyle = '#59626c'; ctx.stroke();
    for (const sx of [x - px * 0.18, x + w + px * 0.18]) for (const sy of [y + px * 0.18, y + h - px * 0.18]) {
      dot(ctx, sx, sy, px * 0.1, '#4b545e'); dot(ctx, sx - px * 0.02, sy - px * 0.02, px * 0.06, '#dde3e9');
    }
  },
  splash(ctx, x, y, w, h, px) {
    const cx = x + w / 2, cy = y + h / 2;
    const blob = (rx, ry, seed, c) => shape(ctx, Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2, k = 0.9 + noise(i + seed) * 0.28;
      return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
    }), c);
    blob(w * 0.66, h * 0.5 + px * 0.7, 13, '#00b8d9'); blob(w * 0.6, h * 0.5 + px * 0.5, 71, '#d6246e');
    for (let i = 0; i < 16; i++) {
      const a = noise(i + 200) * Math.PI * 2;
      dot(ctx, cx + Math.cos(a) * w * (0.62 + noise(i + 3) * 0.14), cy + Math.sin(a) * (h * 0.5 + px * (0.6 + noise(i + 5) * 0.4)), px * (0.05 + noise(i + 8) * 0.12), i % 2 ? '#d6246e' : '#00b8d9');
    }
  },
  scroll(ctx, x, y, w, h, px) {
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#d9b979'); g.addColorStop(0.18, '#f3e0b0'); g.addColorStop(0.82, '#f3e0b0'); g.addColorStop(1, '#d9b979');
    lift(ctx, px); box(ctx, x - px * 0.2, y, w + px * 0.4, h, 0, g);
    for (const sx of [x - px * 0.55, x + w + px * 0.1]) {
      box(ctx, sx, y - px * 0.22, px * 0.45, h + px * 0.44, px * 0.22, '#b88a46');
      flat(ctx); box(ctx, sx + px * 0.1, y - px * 0.18, px * 0.1, h + px * 0.36, px * 0.05, '#e3c283');
    }
  },
  news(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x, y, w, h, px * 0.06, '#ffffff'); flat(ctx);
    ctx.fillStyle = '#c1121f'; ctx.fillRect(x - px * 0.22, y, px * 0.22, h); ctx.fillRect(x - px * 0.22, y + h, w + px * 0.22, px * 0.1);
  },
  breaking(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x, y, w, h, 0, '#c1121f'); flat(ctx);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y - px * 0.14, w * 0.34, px * 0.14);
    ctx.fillStyle = '#111111'; ctx.fillRect(x, y + h, w, px * 0.16);
  },
  corporate(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x, y, w, h, px * 0.22, '#f8fafc'); flat(ctx);
    box(ctx, x + w * 0.35, y + h - px * 0.06, w * 0.3, px * 0.12, px * 0.06, '#1d4ed8');
  },
  solid(ctx, x, y, w, h, px) { box(ctx, x, y, w, h, px * 0.08, 'rgba(0,0,0,.86)'); },
  pill(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x - px * 0.35, y, w + px * 0.7, h, Math.min(h / 2, px), 'rgba(24,27,38,.94)'); flat(ctx);
    ctx.fillStyle = '#5eead4'; ctx.beginPath(); ctx.arc(x - px * 0.02, y + h / 2, px * 0.09, 0, Math.PI * 2); ctx.fill();
  },
  board(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x - px * 0.1, y, w + px * 0.2, h, px * 0.16, '#14532d'); flat(ctx);
    ctx.lineWidth = px * 0.07; ctx.strokeStyle = '#a16207'; ctx.stroke();
  },
  headline(ctx, x, y, w, h, px) {
    ctx.fillStyle = '#111111'; ctx.fillRect(x + px * 0.16, y + px * 0.16, w, h);
    ctx.fillStyle = '#ffd60a'; ctx.fillRect(x, y, w, h);
  },
  brand(ctx, x, y, w, h, px) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#4338ca'); g.addColorStop(0.55, '#7e22ce'); g.addColorStop(1, '#be185d');
    lift(ctx, px); box(ctx, x, y, w, h, px * 0.32, g);
  },
  luxe(ctx, x, y, w, h, px) {
    lift(ctx, px); box(ctx, x - px * 0.2, y, w + px * 0.4, h, px * 0.08, 'rgba(18,14,10,.92)'); flat(ctx);
    ctx.strokeStyle = '#c9a24b'; ctx.lineWidth = px * 0.05; ctx.stroke();
    roundRect(ctx, x - px * 0.08, y + px * 0.12, w + px * 0.16, h - px * 0.24, px * 0.04); ctx.lineWidth = px * 0.018; ctx.stroke();
  },
  white(ctx, x, y, w, h, px) { lift(ctx, px); box(ctx, x - px * 0.2, y, w + px * 0.4, h, Math.min(h / 2, px * 0.9), 'rgba(255,255,255,.95)'); },
};

function drawPanel(ctx, kind, w, h, px) {
  const x = -w / 2, y = -h / 2;
  ctx.save();
  if (kind === 'glass') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.34)'); g.addColorStop(0.5, 'rgba(40,44,70,.46)'); g.addColorStop(1, 'rgba(255,255,255,.18)');
    ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = px * 0.5; ctx.shadowOffsetY = px * 0.15;
    roundRect(ctx, x, y, w, h, px * 0.5); ctx.fillStyle = g; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.lineWidth = Math.max(1, px * 0.035); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
  } else if (kind === 'soft') {
    roundRect(ctx, x, y, w, h, px * 0.28); ctx.fillStyle = 'rgba(8,8,12,.62)'; ctx.fill();
  } else if (kind === 'bar') {
    roundRect(ctx, x, y, w, h, px * 0.12); ctx.fillStyle = 'rgba(10,10,16,.82)'; ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(x, y, px * 0.16, h);
  } else if (kind === 'tube') {
    roundRect(ctx, x, y, w, h, h * 0.45); ctx.fillStyle = 'rgba(12,4,24,.72)'; ctx.fill();
    ctx.lineWidth = px * 0.08; ctx.strokeStyle = '#ff3dbb'; ctx.shadowColor = '#ff3dbb'; ctx.shadowBlur = px * 0.5; ctx.stroke(); ctx.stroke();
    roundRect(ctx, x + px * 0.16, y + px * 0.16, w - px * 0.32, h - px * 0.32, h * 0.36);
    ctx.lineWidth = px * 0.035; ctx.strokeStyle = '#5cf4ff'; ctx.shadowColor = '#00e5ff'; ctx.stroke();
  } else if (PANELS[kind]) {
    PANELS[kind](ctx, x, y, w, h, px);
  } else if (kind === 'paper') {
    ctx.rotate(-0.025);
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = px * 0.3; ctx.shadowOffsetY = px * 0.12;
    ctx.beginPath(); ctx.moveTo(x, y);
    const teeth = 24;
    for (let i = 0; i <= teeth; i++) ctx.lineTo(x + (w * i) / teeth, y + (i % 2 ? px * 0.07 : 0));
    for (let i = teeth; i >= 0; i--) ctx.lineTo(x + (w * i) / teeth, y + h - (i % 2 ? px * 0.07 : 0));
    ctx.closePath(); ctx.fillStyle = '#fbf4e2'; ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(253,224,71,.75)'; ctx.fillRect(-px * 0.8, y - px * 0.18, px * 1.6, px * 0.36);
  }
  ctx.restore();
}

/** গঠনে আলাদা neon effect (0,0 = বাম-মাঝ) */
function drawTextFx(ctx, L, text, width, px, active) {
  const fill = paint(ctx, active ? L.hi : L.color, px), tone = solid(active ? L.hi : L.color);
  const glow = (color, blur = 0.45) => { ctx.shadowColor = color; ctx.shadowBlur = px * blur; };
  const line = (color, size, dx = 0, dy = 0) => { ctx.strokeStyle = color; ctx.lineWidth = px * size; ctx.strokeText(text, dx, dy); };
  const put = (color, dx = 0, dy = 0) => { ctx.fillStyle = color; ctx.fillText(text, dx, dy); };
  ctx.save();
  if (L.fx === 'bulb') {
    const main = active ? '#ff2f7d' : '#ff9d00';
    glow(main, 0.35); line(main, 0.28); ctx.shadowBlur = 0;
    ctx.setLineDash([0.1, px * 0.18]); ctx.lineCap = 'round'; glow('#fff7b0', 0.15); line('#fffbe0', 0.2);
    ctx.setLineDash([]); ctx.shadowBlur = 0; line(main, 0.08); put(active ? '#4a0022' : '#3d1500');
  } else if (L.fx === 'echo') {
    ['#3a2bff', '#b026ff', '#ff2e9a'].forEach((c, i) => line(c, 0.05, 0, -px * 0.17 * (3 - i)));
    line('#12002b', 0.2); glow('#ff2e9a', 0.3); put(fill);
  } else if (L.fx === 'mirror') {
    ctx.save(); ctx.translate(0, px * 1.12); ctx.scale(1, -0.65); ctx.globalAlpha *= 0.3; glow(tone, 0.5); put(fill); ctx.restore();
    glow(tone); line('#06121f', 0.1); put(fill); put(fill);
  } else if (L.fx === 'stripe') {
    glow('#ff1f8f', 0.4); line('#ff2e9a', 0.07); ctx.shadowBlur = 0; put('#12021f');
    ctx.beginPath();
    ctx.rect(-px, -px, width + px * 2, px * 1.04);
    for (let y = 0.02, gap = 0.07; y < 0.8; y += 0.18, gap += 0.015) ctx.rect(-px, px * (y + gap), width + px * 2, px * (0.18 - gap));
    ctx.clip(); put(fill);
  } else if (L.fx === 'split') {
    line('#0a0a14', 0.18);
    const half = (top, color, blur) => {
      ctx.save(); ctx.beginPath(); ctx.rect(-px, top ? -px * 1.5 : 0, width + px * 2, px * 1.5); ctx.clip();
      if (blur) glow(color, 0.5);
      put(color); ctx.restore();
    };
    half(true, active ? '#ffffff' : '#8b90a8'); half(false, active ? '#ffe600' : '#ffffff', true);
    ctx.fillStyle = active ? '#ff2e63' : '#5cf4ff'; glow(ctx.fillStyle, 0.3); ctx.fillRect(-px * 0.1, -px * 0.025, width + px * 0.2, px * 0.05);
  } else if (L.fx === 'hud') {
    if (active) {
      ctx.strokeStyle = '#2dffb0'; ctx.lineWidth = px * 0.09; glow('#2dffb0', 0.35);
      const x0 = -px * 0.2, x1 = width + px * 0.2, y = px * 0.74, n = px * 0.34;
      for (const [x, dx] of [[x0, n], [x1, -n]]) for (const [yy, dy] of [[-y, n], [y, -n]]) {
        ctx.beginPath(); ctx.moveTo(x + dx, yy); ctx.lineTo(x, yy); ctx.lineTo(x, yy + dy); ctx.stroke();
      }
    }
    line('#02140d', 0.14); glow('#00d084', 0.3); put(fill);
  } else if (L.fx === 'speed') {
    const color = active ? '#ff2e63' : '#00c2ff';
    for (let i = 7; i > 0; i--) { ctx.save(); ctx.globalAlpha *= 0.55 - i * 0.065; put(color, -px * 0.09 * i, 0); ctx.restore(); }
    line('#10061f', 0.13); glow(color, 0.25); put(fill);
  } else if (L.fx === 'rainbow') {
    const g = ctx.createLinearGradient(0, 0, width, 0);
    ['#ff3b6b', '#ffb300', '#f8ff4a', '#33ff99', '#29c5ff', '#b04dff'].forEach((c, i) => g.addColorStop(i / 5, c));
    glow(active ? '#ffffff' : '#7a4dff'); line(g, 0.2); ctx.shadowBlur = 0; put(active ? '#ffffff' : '#140a26');
  } else if (L.fx === 'stamp') {
    if (active) {
      ctx.translate(width / 2, 0); ctx.rotate(-0.07); ctx.translate(-width / 2, 0);
      const skew = px * 0.22;
      ctx.beginPath(); ctx.moveTo(-px * 0.1, -px * 0.72); ctx.lineTo(width + skew + px * 0.1, -px * 0.72);
      ctx.lineTo(width + px * 0.1, px * 0.72); ctx.lineTo(-skew - px * 0.1, px * 0.72); ctx.closePath();
      glow('#d6ff00', 0.6); ctx.fillStyle = '#d6ff00'; ctx.fill(); ctx.shadowBlur = 0;
    } else { glow('#d6ff00', 0.35); line('#101018', 0.15); }
    put(fill);
  }
  ctx.restore();
}

/** একটা শব্দ (0,0 = বাম-মাঝ) look অনুযায়ী আঁকে */
function drawWord(ctx, L, text, width, px, active) {
  const fill = paint(ctx, active ? L.hi : L.color, px);
  const text_ = (dx = 0, dy = 0) => ctx.fillText(text, dx, dy);
  if (active && L.wordBox) {
    const g = ctx.createLinearGradient(0, 0, width, 0);
    g.addColorStop(0, L.wordBox[0]); g.addColorStop(1, L.wordBox[1]);
    roundRect(ctx, -px * 0.14, -px * 0.68, width + px * 0.28, px * 1.36, px * 0.24); ctx.fillStyle = g; ctx.fill();
  }
  if (active && L.brush) {
    ctx.save(); ctx.fillStyle = L.brush; ctx.beginPath();
    ctx.moveTo(-px * 0.16, -px * 0.45); ctx.lineTo(width + px * 0.2, -px * 0.62);
    ctx.lineTo(width + px * 0.12, px * 0.56); ctx.lineTo(-px * 0.2, px * 0.66);
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  if (L.extrude) {
    ctx.fillStyle = L.extrude; ctx.strokeStyle = '#111'; ctx.lineWidth = px * 0.14;
    const d = Math.round(px * 0.13);
    ctx.strokeText(text, d, d);
    for (let i = d; i > 0; i -= 2) text_(i, i);
  }
  if (L.drop) { ctx.fillStyle = L.drop[0]; ctx.globalAlpha *= 0.65; text_(px * L.drop[1], px * L.drop[1]); ctx.globalAlpha /= 0.65; }
  if (L.fx) return drawTextFx(ctx, L, text, width, px, active);
  const marked = active && L.brush;
  if (L.long) {
    ctx.fillStyle = L.long[0];
    const d = Math.ceil(px * L.long[1]);
    for (let i = d; i > 0; i -= 2) text_(i, i);
  }
  if (L.outer) { ctx.strokeStyle = L.outer[0]; ctx.lineWidth = px * L.outer[1]; ctx.strokeText(text, 0, 0); }
  if (active && L.line) { ctx.fillStyle = L.line; roundRect(ctx, 0, px * 0.62, width, px * 0.1, px * 0.05); ctx.fill(); }
  if (active && L.frame) {
    ctx.save(); ctx.strokeStyle = L.frame; ctx.shadowColor = L.frame; ctx.shadowBlur = px * 0.5; ctx.lineWidth = px * 0.07;
    roundRect(ctx, -px * 0.14, -px * 0.7, width + px * 0.28, px * 1.4, px * 0.22); ctx.stroke(); ctx.stroke(); ctx.restore();
  }
  if (L.hollow) {
    ctx.save(); ctx.strokeStyle = fill; ctx.shadowColor = solid(active ? L.hi : L.color); ctx.shadowBlur = px * 0.4; ctx.lineWidth = px * 0.07;
    ctx.strokeText(text, 0, 0); ctx.strokeText(text, 0, 0);
    ctx.fillStyle = active ? 'rgba(255,255,255,.92)' : 'rgba(10,8,24,.55)'; ctx.shadowBlur = 0; ctx.fillText(text, 0, 0);
    ctx.restore(); return;
  }
  if (L.shadow > 0) {
    ctx.save(); ctx.shadowColor = L.shadowColor; ctx.shadowBlur = px * L.shadow; ctx.shadowOffsetX = ctx.shadowOffsetY = px * L.shadow * 0.2;
    ctx.fillStyle = L.shadowColor; text_(); ctx.restore();
  }
  if (L.stroke && !marked) { ctx.strokeStyle = L.stroke[0]; ctx.lineWidth = px * L.stroke[1]; ctx.strokeText(text, 0, 0); }
  if (L.glitch) {
    ctx.fillStyle = '#00f0ff'; text_(-px * 0.055, 0);
    ctx.fillStyle = '#ff0a6c'; text_(px * 0.055, px * 0.02);
  }
  ctx.save();
  const glow = active ? L.hiGlow || L.glow : L.glow;
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = px * 0.45; ctx.fillStyle = glow; text_(); text_(); }
  else if (L.soft && !(active && L.wordBox)) { ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = px * 0.22; ctx.shadowOffsetY = px * 0.04; }
  ctx.fillStyle = fill; text_();
  ctx.restore();
  if (L.spark && active) {
    for (const [fx, fy, r] of [[0.08, -0.5, 0.2], [0.93, -0.3, 0.14], [0.6, 0.5, 0.1]]) star(ctx, width * fx, px * fy, px * r, '#fff');
  }
}
function star(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = r;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, d = i % 2 ? r * 0.2 : r; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

/**
 * line = [{w,s,e}], t = ভিডিওর সময় (সেকেন্ড), (cx,cy) = caption-এর কেন্দ্র, w/h = পুরো frame
 * ফেরত: আঁকা অংশের box (drag করার জন্য)
 */
function drawCaption(ctx, style, line, t, cx, cy, w, h) {
  const L = look(style), px = captionPx(style, L, w, h);
  let at = 0;
  line.forEach((word, i) => { if (t >= word.s) at = i; });
  const word = line[at];
  const next = line[at + 1]?.s ?? line[line.length - 1].e;
  const sinceWord = Math.max(0, t - word.s), sinceLine = Math.max(0, t - line[0].s);
  const progress = clamp01(sinceWord / Math.max(0.08, Math.min(word.e, next) - word.s));
  const customEntry = !!L.entryMotion;
  const wordStagger = customEntry && L.entryStagger === 'word';
  const mode = wordStagger ? 'reveal' : L.mode || 'line';
  const entryDur = ENTRY_DURATION[L.entryMotion] / (L.entrySpeed || 1);

  ctx.save();
  ctx.font = fontStr(L.font, px);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  const full = mode === 'word' ? [word] : line;
  const { rows } = layout(ctx, full, px, w * 0.86, L);
  const lh = px * L.lineGap, boxW = Math.max(...rows.map((r) => r.width)) + px * 0.9, boxH = lh * rows.length + px * 0.35;

  ctx.translate(cx, cy);
  if (L.tilt) ctx.rotate(L.tilt);
  if (customEntry && !wordStagger) {
    const p = clamp01(sinceLine / entryDur);
    const en = entryStep(L.entryDir, L.entryMotion, p);
    ctx.translate(en.dx * w * 0.5, en.dy * h * 0.35); ctx.rotate(en.rot); ctx.scale(en.scale, en.scale); ctx.globalAlpha = en.alpha;
  } else if (!customEntry) {
    if (L.anim === 'slide') { const p = easeOut(clamp01(sinceLine / 0.24)); ctx.translate(0, (1 - p) * px * 0.9); ctx.globalAlpha = p; }
    if (L.anim === 'fade') ctx.globalAlpha = clamp01(sinceLine / 0.28);
  }
  if (L.panel) drawPanel(ctx, L.panel, boxW, boxH, px);

  let y = -(lh * (rows.length - 1)) / 2;
  for (const row of rows) {
    let x = -row.width / 2;
    ctx.letterSpacing = `${row.ls}px`;
    for (const item of row.items) {
      const i = line.indexOf(item.word), isAt = i === at;
      let text = capFirst(item.word.w), show = true;
      if (!customEntry && L.anim === 'typewriter') {
        if (i > at) show = false;
        else if (isAt) { const g = graphemes(text); text = g.slice(0, Math.max(1, Math.ceil(g.length * clamp01(progress * 1.6)))).join(''); }
      }
      if (mode === 'reveal' && i > at) show = false;
      if (show) {
        ctx.save();
        ctx.translate(x + item.width / 2, y);
        if (wordStagger) {
          const p = clamp01((t - item.word.s) / entryDur);
          const en = entryStep(L.entryDir, L.entryMotion, p);
          ctx.translate(en.dx * px * 4, en.dy * px * 4); ctx.rotate(en.rot); ctx.scale(en.scale, en.scale); ctx.globalAlpha *= en.alpha;
        }
        if (!customEntry && isAt && L.anim === 'pop') { const s = 0.72 + 0.4 * backOut(clamp01(sinceWord / 0.2)); ctx.scale(s, s); }
        if (!customEntry && isAt && L.anim === 'bounce') { ctx.translate(0, -Math.sin(clamp01(sinceWord / 0.26) * Math.PI) * px * 0.38); ctx.scale(1.08, 1.08); }
        ctx.translate(-item.width / 2, 0);
        if (!customEntry && L.anim === 'karaoke') {
          drawWord(ctx, L, text, item.width, px, i < at);
          if (isAt) {
            ctx.beginPath(); ctx.rect(-px * 0.3, -px, (item.width + px * 0.6) * progress, px * 2); ctx.clip();
            drawWord(ctx, L, text, item.width, px, true);
          }
        } else drawWord(ctx, L, text, item.width, px, isAt);
        ctx.restore();
      }
      x += item.width + row.gap;
    }
    y += lh;
  }
  ctx.restore();
  return { x: cx - boxW / 2, y: cy - boxH / 2, w: boxW, h: boxH };
}

/** export-এর জন্য caption strip-এর উচ্চতা: সবচেয়ে বেশি সারির লাইন ধরে */
function bandHeight(ctx, style, lines, w, h) {
  const L = look(style), px = captionPx(style, L, w, h);
  ctx.font = fontStr(L.font, px);
  const rows = Math.max(1, ...lines.map((l) => (L.mode === 'word' ? 1 : layout(ctx, l, px, w * 0.86, L).rows.length)));
  return Math.ceil((px * L.lineGap * rows + px * 3.2) / 2) * 2;
}

/** কোন কোন মুহূর্তে নতুন ছবি লাগবে: animation চলার সময় ঘন, বাকি সময় একটাই। fps আসল ভিডিওর সময়ে */
function captionFrames(style, lines, start, end, speed) {
  const L = look(style), out = [];
  const customEntry = !!L.entryMotion, entryDur = customEntry ? ENTRY_DURATION[L.entryMotion] / (L.entrySpeed || 1) : 0;
  for (const line of lines) {
    const lineEnd = line[line.length - 1].e;
    line.forEach((word, i) => {
      const from = word.s, to = i + 1 < line.length ? line[i + 1].s : lineEnd;
      const continuous = !customEntry && (L.anim === 'karaoke' || L.anim === 'typewriter');
      const moving = customEntry ? (L.entryStagger === 'word' ? entryDur : (i ? 0 : entryDur))
        : continuous ? to - from : L.anim === 'none' ? 0 : L.anim === 'slide' || L.anim === 'fade' ? (i ? 0 : 0.3) : 0.28;
      const step = speed / (continuous ? 18 : 30);
      const times = [from];
      for (let t = from + step; t < Math.min(from + moving, to) - 0.001; t += step) times.push(t);
      if (!continuous && moving && from + moving < to) times.push(from + moving);
      times.forEach((t, k) => {
        const s = Math.max(t, start), e = Math.min(times[k + 1] ?? to, end);
        if (e - s > 0.001) out.push({ line, t: Math.min(t + (continuous ? step / 2 : 0), to - 0.001), s: Math.round((s - start) * 1000), e: Math.round((e - start) * 1000) });
      });
    });
  }
  return out;
}
