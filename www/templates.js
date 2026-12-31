const TEMPLATE_CATEGORIES = [
  { id: 'music', title: 'Music Reel', detail: 'গানের সঙ্গে ছোট lyric edit' },
  { id: 'long-music', title: 'Long Music Video', detail: 'লম্বা গান ও cinematic caption' },
  { id: 'short', title: 'Short / Reel', detail: 'দ্রুত, চোখে পড়ে এমন caption' },
  { id: 'status', title: 'Status', detail: 'পরিষ্কার mobile status style' },
  { id: 'community', title: 'আমার ও Community', detail: 'নিজের cloud template ও সবার design' },
  { id: 'viral', title: 'Viral', detail: 'হুক caption, বড় bold হাইলাইট' },
  { id: 'color', title: 'রং / Color', detail: 'রঙিন gradient ও texture caption' },
  { id: 'paper', title: 'Paper', detail: 'হাতে লেখা ও কাগজের টেক্সচার' },
  { id: 'normal', title: 'Normal', detail: 'সাধারণ, সিনেমাটিক ও পরিষ্কার caption' },
  { id: 'neon', title: 'Neon & Glass', detail: 'নিয়ন গ্লো ও স্বচ্ছ গ্লাস লুক' },
];

const STARTER_TEMPLATES = [
  { id: 'preset-music-pulse', category: 'music', name: 'Lyric Pulse', description: 'প্রতি শব্দে bold highlight', style: { template: 'oneword', font: 'CsmAnek', size: 10, x: 0.5, y: 0.76, per: 2, anim: 'pop', stroke: 0.18, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-music-glow', category: 'music', name: 'Neon Lyrics', description: 'রঙিন music-reel look', style: { template: 'neon', font: 'CsmBaloo', size: 9, x: 0.5, y: 0.78, per: 3, anim: 'fade', stroke: 0.1, strokeColor: '#17102c' }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-long-cinema', category: 'long-music', name: 'Cinema Lyrics', description: 'শান্ত, পড়তে আরামদায়ক caption', style: { template: 'cinema', font: 'CsmTiro', size: 7, x: 0.5, y: 0.8, per: 5, anim: 'fade', stroke: 0.08, strokeColor: '#000000' }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-long-elegant', category: 'long-music', name: 'Soft Story', description: 'soft font ও smooth transition', style: { template: 'elegant', font: 'CsmSerif', size: 7, x: 0.5, y: 0.78, per: 5, anim: 'slide', stroke: 0.04, strokeColor: '#000000' }, edit: { ratio: 'original', intro: 'white', outro: 'black' } },
  { id: 'preset-short-bold', category: 'short', name: 'Bold Hook', description: 'ঝটপট short-form caption', style: { template: 'hormozi', font: 'CsmAnek', size: 11, x: 0.5, y: 0.76, per: 3, anim: 'pop', stroke: 0.2, strokeColor: '#000000' }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-short-beast', category: 'short', name: 'Bright Energy', description: 'উজ্জ্বল রং ও bounce animation', style: { template: 'beast', font: 'CsmBaloo', size: 10, x: 0.5, y: 0.74, per: 3, anim: 'bounce', stroke: 0.24, strokeColor: '#000000' }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-status-clean', category: 'status', name: 'Clean Status', description: 'সহজে পড়া যায়, screen-safe placement', style: { template: 'clean', font: 'CsmHind', size: 8, x: 0.5, y: 0.72, per: 4, anim: 'fade', stroke: 0.06, strokeColor: '#000000' }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-status-paper', category: 'status', name: 'Paper Note', description: 'নরম রংয়ের status caption', style: { template: 'paper', font: 'CsmAtma', size: 8, x: 0.5, y: 0.75, per: 4, anim: 'pop', stroke: 0.04, strokeColor: '#ffffff' }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-viral-01', category: 'viral', name: 'Viral Punch', description: 'হলুদ হাইলাইট, হুক লাইনের জন্য সেরা', style: { template: 'hormozi', font: 'CsmAnek', size: 11, x: 0.5, y: 0.74, per: 3, anim: 'pop', stroke: 0.22, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-02', category: 'viral', name: 'Mega Bold', description: 'বড় bold বাক্য, attention grabber', style: { template: 'hormozi', font: 'CsmAnek', size: 12, x: 0.5, y: 0.72, per: 3, anim: 'pop', stroke: 0.26, strokeColor: '#000000', shadow: 0.12 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-03', category: 'viral', name: 'Energy Bounce', description: 'উজ্জ্বল green highlight, bounce move', style: { template: 'beast', font: 'CsmBaloo', size: 10, x: 0.5, y: 0.75, per: 3, anim: 'bounce', stroke: 0.24, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-04', category: 'viral', name: 'Reaction Pop', description: 'দ্রুত reaction video উপযোগী', style: { template: 'beast', font: 'CsmBaloo', size: 10.5, x: 0.5, y: 0.73, per: 3, anim: 'bounce', stroke: 0.2, strokeColor: '#000000', shadow: 0.09 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-viral-05', category: 'viral', name: 'Highlight Box', description: 'রঙিন বক্সে শব্দ, viral reel', style: { template: 'boxpop', font: 'CsmHind', size: 9.5, x: 0.5, y: 0.76, per: 3, anim: 'pop', stroke: 0.12, strokeColor: '#000000', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-06', category: 'viral', name: 'Box Pop Duo', description: 'ডুয়াল কালার বক্স হাইলাইট', style: { template: 'boxpop', font: 'CsmHind', size: 10, x: 0.5, y: 0.74, per: 3, anim: 'pop', stroke: 0.14, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-07', category: 'viral', name: 'One Word Max', description: 'এক শব্দ করে বড় করে দেখায়', style: { template: 'oneword', font: 'CsmAnek', size: 13, x: 0.5, y: 0.76, per: 2, anim: 'pop', stroke: 0.2, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-viral-08', category: 'viral', name: 'One Word Flash', description: 'দ্রুত এক-শব্দ ফ্ল্যাশ ক্যাপশন', style: { template: 'oneword', font: 'CsmAnek', size: 12.5, x: 0.5, y: 0.78, per: 2, anim: 'pop', stroke: 0.18, strokeColor: '#000000', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-viral-09', category: 'viral', name: 'CapCut Classic', description: 'CapCut-এর জনপ্রিয় সাধারণ স্টাইল', style: { template: 'capcut', font: 'CsmGalada', size: 9, x: 0.5, y: 0.8, per: 3, anim: 'fade', stroke: 0.08, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-viral-10', category: 'viral', name: 'CapCut Soft Pop', description: 'হালকা pop animation সহ CapCut লুক', style: { template: 'capcut', font: 'CsmGalada', size: 9.5, x: 0.5, y: 0.78, per: 3, anim: 'pop', stroke: 0.1, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-color-01', category: 'color', name: 'Royal Gold', description: 'সোনালি গ্র্যাডিয়েন্ট ও চকচকে স্পার্ক', style: { template: 'gold', font: 'CsmSerif', size: 9, x: 0.5, y: 0.78, per: 3, anim: 'pop', stroke: 0.13, strokeColor: '#3b2200', shadow: 0.09 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-color-02', category: 'color', name: 'Gold Shine', description: 'প্রিমিয়াম সোনালি লুক, উৎসব পোস্টের জন্য', style: { template: 'gold', font: 'CsmSerif', size: 8.5, x: 0.5, y: 0.76, per: 3, anim: 'pop', stroke: 0.12, strokeColor: '#3b2200', shadow: 0.08 }, edit: { ratio: 'original', intro: 'white', outro: 'black' } },
  { id: 'preset-color-03', category: 'color', name: 'Silver Chrome', description: 'ধাতব রূপালি রঙের ক্যাপশন', style: { template: 'chrome', font: 'CsmAnek', size: 9, x: 0.5, y: 0.77, per: 3, anim: 'slide', stroke: 0.14, strokeColor: '#0b1220', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-color-04', category: 'color', name: 'Fire Blast', description: 'আগুনের মতো লাল-কমলা রং, bounce effect', style: { template: 'fire', font: 'CsmBaloo', size: 10, x: 0.5, y: 0.75, per: 3, anim: 'bounce', stroke: 0.15, strokeColor: '#2a0500', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-color-05', category: 'color', name: 'Sunset Glow', description: 'গোধূলির রঙে নরম গ্র্যাডিয়েন্ট', style: { template: 'sunset', font: 'CsmHind', size: 9, x: 0.5, y: 0.78, per: 3, anim: 'pop', stroke: 0.16, strokeColor: '#2b0a3d', shadow: 0.07 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-color-06', category: 'color', name: 'Ocean Blue', description: 'সমুদ্রের নীল রঙের শান্ত ক্যাপশন', style: { template: 'ocean', font: 'CsmAnek', size: 9, x: 0.5, y: 0.78, per: 3, anim: 'slide', stroke: 0.16, strokeColor: '#021a3a', shadow: 0.07 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-color-07', category: 'color', name: 'Candy Pop', description: 'গোলাপি-সাদা মিষ্টি রঙের ক্যাপশন', style: { template: 'candy', font: 'CsmAtma', size: 9.5, x: 0.5, y: 0.77, per: 3, anim: 'bounce', stroke: 0.2, strokeColor: '#6b0f3f', shadow: 0.05 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-color-08', category: 'color', name: 'Hologram Shift', description: 'রংধনু হলোগ্রাম এফেক্ট', style: { template: 'holo', font: 'CsmAnek', size: 9, x: 0.5, y: 0.78, per: 3, anim: 'fade', stroke: 0.12, strokeColor: '#1e1b4b', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-color-09', category: 'color', name: 'Festive Gold', description: 'উৎসবমুখর পোস্টের জন্য সোনালি হাইলাইট', style: { template: 'gold', font: 'CsmSerif', size: 8.5, x: 0.5, y: 0.8, per: 3, anim: 'pop', stroke: 0.11, strokeColor: '#3b2200', shadow: 0.08 }, edit: { ratio: 'status', intro: 'white', outro: 'black' } },
  { id: 'preset-color-10', category: 'color', name: 'Fire Reel', description: 'রিল ভিডিওর জন্য উজ্জ্বল আগুন-রং', style: { template: 'fire', font: 'CsmBaloo', size: 10.5, x: 0.5, y: 0.73, per: 3, anim: 'bounce', stroke: 0.17, strokeColor: '#2a0500', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-paper-01', category: 'paper', name: 'Paper Note', description: 'হাতে লেখা কাগজের নোট স্টাইল', style: { template: 'paper', font: 'CsmAtma', size: 8.5, x: 0.5, y: 0.76, per: 4, anim: 'pop', stroke: 0.04, strokeColor: '#ffffff', shadow: 0.05 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-paper-02', category: 'paper', name: 'Soft Paper', description: 'হালকা রং, নরম কাগজের টেক্সচার', style: { template: 'paper', font: 'CsmAtma', size: 8, x: 0.5, y: 0.78, per: 4, anim: 'fade', stroke: 0.03, strokeColor: '#ffffff', shadow: 0.04 }, edit: { ratio: 'original', intro: 'white', outro: 'black' } },
  { id: 'preset-paper-03', category: 'paper', name: 'Marker Note', description: 'মার্কার কলমের মতো আন্ডারলাইন', style: { template: 'brush', font: 'CsmHind', size: 8.5, x: 0.5, y: 0.77, per: 4, anim: 'pop', stroke: 0.12, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-paper-04', category: 'paper', name: 'Script Letter', description: 'হাতের লেখার মতো script ফন্ট', style: { template: 'script', font: 'CsmGalada', size: 8.5, x: 0.5, y: 0.8, per: 4, anim: 'karaoke', stroke: 0, strokeColor: '#000000', shadow: 0.05 }, edit: { ratio: 'original', intro: 'white', outro: 'black' } },
  { id: 'preset-paper-05', category: 'paper', name: 'Diary Page', description: 'ডায়েরি পাতার অনুভূতি দেয়', style: { template: 'paper', font: 'CsmAtma', size: 8, x: 0.5, y: 0.79, per: 4, anim: 'pop', stroke: 0.04, strokeColor: '#ffffff', shadow: 0.04 }, edit: { ratio: 'status', intro: 'white', outro: 'black' } },
  { id: 'preset-paper-06', category: 'paper', name: 'Sticky Note', description: 'স্টিকি নোট স্টাইল হাইলাইট', style: { template: 'brush', font: 'CsmHind', size: 8.5, x: 0.5, y: 0.75, per: 4, anim: 'pop', stroke: 0.1, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-normal-01', category: 'normal', name: 'Clean Simple', description: 'সাধারণ, পরিষ্কার ও পড়তে সহজ', style: { template: 'clean', font: 'CsmHind', size: 8, x: 0.5, y: 0.78, per: 5, anim: 'fade', stroke: 0.06, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-02', category: 'normal', name: 'Everyday Clean', description: 'রোজকার ভিডিওর জন্য উপযোগী', style: { template: 'clean', font: 'CsmHind', size: 7.5, x: 0.5, y: 0.8, per: 5, anim: 'fade', stroke: 0.05, strokeColor: '#000000', shadow: 0.05 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-03', category: 'normal', name: 'Cinema Soft', description: 'সিনেমাটিক নরম সাদা রং', style: { template: 'cinema', font: 'CsmTiro', size: 7, x: 0.5, y: 0.8, per: 5, anim: 'fade', stroke: 0.08, strokeColor: '#000000', shadow: 0.07 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-04', category: 'normal', name: 'Cinema Wide', description: 'ওয়াইড স্ক্রিন সিনেমাটিক লুক', style: { template: 'cinema', font: 'CsmTiro', size: 6.5, x: 0.5, y: 0.82, per: 5, anim: 'fade', stroke: 0.07, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-05', category: 'normal', name: 'Elegant Serif', description: 'এলিগেন্ট সেরিফ ফন্টে caption', style: { template: 'elegant', font: 'CsmSerif', size: 7, x: 0.5, y: 0.78, per: 5, anim: 'slide', stroke: 0.04, strokeColor: '#000000', shadow: 0.05 }, edit: { ratio: 'original', intro: 'white', outro: 'black' } },
  { id: 'preset-normal-06', category: 'normal', name: 'Soft Story', description: 'ধীর, soft স্লাইড animation', style: { template: 'elegant', font: 'CsmSerif', size: 7.5, x: 0.5, y: 0.77, per: 5, anim: 'slide', stroke: 0.04, strokeColor: '#000000', shadow: 0.05 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-normal-07', category: 'normal', name: 'Lower Bar News', description: 'নিউজ-স্টাইল নিচের বার ক্যাপশন', style: { template: 'lower', font: 'CsmHind', size: 7.5, x: 0.5, y: 0.85, per: 5, anim: 'slide', stroke: 0, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-08', category: 'normal', name: 'Interview Bar', description: 'ইন্টারভিউ ভিডিওর জন্য উপযুক্ত', style: { template: 'lower', font: 'CsmHind', size: 7, x: 0.5, y: 0.86, per: 5, anim: 'slide', stroke: 0, strokeColor: '#000000', shadow: 0.05 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-09', category: 'normal', name: 'Vlog Clean', description: 'ভ্লগ ভিডিওর জন্য সহজ caption', style: { template: 'clean', font: 'CsmHind', size: 8, x: 0.5, y: 0.76, per: 5, anim: 'fade', stroke: 0.06, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-normal-10', category: 'normal', name: 'Travel Cinema', description: 'ট্রাভেল ভিডিওর জন্য সিনেমাটিক লুক', style: { template: 'cinema', font: 'CsmTiro', size: 7, x: 0.5, y: 0.79, per: 5, anim: 'fade', stroke: 0.08, strokeColor: '#000000', shadow: 0.07 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-neon-01', category: 'neon', name: 'Neon Nights', description: 'গোলাপি-নীল নিয়ন গ্লো', style: { template: 'neon', font: 'CsmBaloo', size: 9, x: 0.5, y: 0.77, per: 3, anim: 'fade', stroke: 0, strokeColor: '#000000', shadow: 0.1, glow: '#ff2bd6' }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-neon-02', category: 'neon', name: 'Glass Panel', description: 'স্বচ্ছ গ্লাস প্যানেল ব্যাকগ্রাউন্ড', style: { template: 'glass', font: 'CsmHind', size: 8.5, x: 0.5, y: 0.78, per: 3, anim: 'slide', stroke: 0, strokeColor: '#000000', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-neon-03', category: 'neon', name: 'Cyber Glitch', description: 'গ্লিচ এফেক্ট সহ সাইবার লুক', style: { template: 'cyber', font: 'CsmAnek', size: 9, x: 0.5, y: 0.76, per: 3, anim: 'typewriter', stroke: 0.1, strokeColor: '#07070d', shadow: 0.08, glow: '#f8ff00' }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-neon-04', category: 'neon', name: 'Comic 3D Pop', description: 'কমিক বইয়ের মতো 3D টেক্সট', style: { template: 'comic', font: 'CsmBaloo', size: 10, x: 0.5, y: 0.75, per: 3, anim: 'bounce', stroke: 0.14, strokeColor: '#111111', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-neon-05', category: 'neon', name: 'City Lights', description: 'রাতের শহরের নিয়ন ভাইব', style: { template: 'neon', font: 'CsmBaloo', size: 8.5, x: 0.5, y: 0.79, per: 3, anim: 'fade', stroke: 0, strokeColor: '#000000', shadow: 0.09, glow: '#22e7ff' }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-neon-06', category: 'neon', name: 'Frosted Glass', description: 'ফ্রস্টেড গ্লাস, নরম স্বচ্ছ লুক', style: { template: 'glass', font: 'CsmHind', size: 8, x: 0.5, y: 0.8, per: 3, anim: 'slide', stroke: 0, strokeColor: '#000000', shadow: 0.07 }, edit: { ratio: 'original', intro: 'black', outro: 'black' } },
  { id: 'preset-music-extra-01', category: 'music', name: 'Lyric Flash', description: 'গানের প্রতিটি শব্দ আলাদা করে দেখায়', style: { template: 'oneword', font: 'CsmAnek', size: 10, x: 0.5, y: 0.76, per: 2, anim: 'pop', stroke: 0.18, strokeColor: '#000000', shadow: 0.1 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-music-extra-02', category: 'music', name: 'Lyric Neon', description: 'নিয়ন লুকে গানের কথা', style: { template: 'neon', font: 'CsmBaloo', size: 9, x: 0.5, y: 0.78, per: 2, anim: 'fade', stroke: 0, strokeColor: '#000000', shadow: 0.1, glow: '#ff2bd6' }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-music-extra-03', category: 'music', name: 'Lyric Candy', description: 'মিষ্টি রঙে গানের caption', style: { template: 'candy', font: 'CsmAtma', size: 9, x: 0.5, y: 0.77, per: 2, anim: 'bounce', stroke: 0.18, strokeColor: '#6b0f3f', shadow: 0.05 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-music-extra-04', category: 'music', name: 'Lyric Gold', description: 'প্রিমিয়াম সোনালি গানের ক্যাপশন', style: { template: 'gold', font: 'CsmSerif', size: 8.5, x: 0.5, y: 0.78, per: 2, anim: 'pop', stroke: 0.12, strokeColor: '#3b2200', shadow: 0.08 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-status-extra-01', category: 'status', name: 'Status Minimal', description: 'মিনিমাল, সহজ স্ট্যাটাস caption', style: { template: 'clean', font: 'CsmHind', size: 8, x: 0.5, y: 0.72, per: 4, anim: 'fade', stroke: 0.06, strokeColor: '#000000', shadow: 0.06 }, edit: { ratio: '9:16', intro: 'black', outro: 'black' } },
  { id: 'preset-status-extra-02', category: 'status', name: 'Status Paper', description: 'কাগজের টেক্সচারে স্ট্যাটাস caption', style: { template: 'paper', font: 'CsmAtma', size: 8, x: 0.5, y: 0.74, per: 4, anim: 'pop', stroke: 0.04, strokeColor: '#ffffff', shadow: 0.05 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
  { id: 'preset-status-extra-03', category: 'status', name: 'Status Highlight', description: 'রঙিন বক্সে স্ট্যাটাস টেক্সট', style: { template: 'boxpop', font: 'CsmHind', size: 8.5, x: 0.5, y: 0.73, per: 4, anim: 'pop', stroke: 0.1, strokeColor: '#000000', shadow: 0.07 }, edit: { ratio: '9:16', intro: 'zoom', outro: 'black' } },
  { id: 'preset-status-extra-04', category: 'status', name: 'Status Gold', description: 'প্রিমিয়াম সোনালি স্ট্যাটাস', style: { template: 'gold', font: 'CsmSerif', size: 8, x: 0.5, y: 0.73, per: 4, anim: 'pop', stroke: 0.1, strokeColor: '#3b2200', shadow: 0.07 }, edit: { ratio: '9:16', intro: 'white', outro: 'black' } },
];

const TEMPLATE_JSON_FORMAT = 'csm-caption-template';
const TEMPLATE_JSON_VERSION = 1;
const TEMPLATE_STORAGE_KEY = 'csm-caption-imported-templates-v1';
const TEMPLATE_STYLE_FIELDS = [
  'template', 'font', 'color', 'highlight', 'anim', 'size', 'x', 'y', 'per', 'letter', 'word', 'lineGap',
  'stroke', 'strokeColor', 'shadow', 'shadowColor', 'panel', 'mode', 'glow', 'wordBox',
  'entryDir', 'entryMotion', 'entryStagger', 'entrySpeed',
];
const TEMPLATE_CATEGORIES_BY_ID = new Set(TEMPLATE_CATEGORIES.map(({ id }) => id));
const TEMPLATE_PANELS = new Set(['auto', 'none', 'soft', 'bar', 'glass', 'paper']);
const TEMPLATE_MODES = new Set(['auto', 'line', 'word', 'reveal']);
const TEMPLATE_ENTRY_DIRS = new Set(['none', 'up', 'down', 'left', 'right', 'zoom']);
const TEMPLATE_ENTRY_MOTIONS = new Set(['', 'fade', 'slide', 'fall', 'fly', 'spin', 'pop']);
const TEMPLATE_ENTRY_STAGGERS = new Set(['line', 'word']);
const TEMPLATE_TRANSITIONS = new Set(['none', 'black', 'white', 'zoom']);
const isTemplateColor = (value) => typeof value === 'string' && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value);

function normalizeTemplateJson(value) {
  const source = value?.template;
  if (value?.format !== TEMPLATE_JSON_FORMAT || value?.version !== TEMPLATE_JSON_VERSION || !source || typeof source !== 'object' || Array.isArray(source))
    throw new Error('JSON format/version সমর্থিত নয়');
  if (!TEMPLATE_CATEGORIES_BY_ID.has(source.category)) throw new Error('Template category সঠিক নয়');
  if (typeof source.name !== 'string' || !source.name.trim() || source.name.trim().length > 32) throw new Error('Template name ১–৩২ অক্ষরের হতে হবে');
  const style = source.style;
  if (!style || typeof style !== 'object' || Array.isArray(style) || !TEMPLATES[style.template]) throw new Error('Caption style সঠিক নয়');
  if (!['auto', ...Object.keys(FONTS)].includes(style.font) && !/^CsmUploaded[a-f0-9]{32}$/.test(style.font || '')) throw new Error('Font সমর্থিত নয়');
  if (!Object.hasOwn(ANIMS, style.anim)) throw new Error('Animation সমর্থিত নয়');
  const numberRanges = {
    size: [4, 16], x: [0.05, 0.95], y: [0.05, 0.95], per: [1, 8], letter: [0, 0.8],
    word: [0, 1.2], lineGap: [0.9, 2.5], stroke: [0, 0.4], shadow: [0, 0.8], entrySpeed: [0.5, 2],
  };
  const cleanStyle = {};
  for (const [key, val] of Object.entries(style)) {
    if (!TEMPLATE_STYLE_FIELDS.includes(key)) throw new Error(`অজানা style option: ${key}`);
    if (['color', 'highlight', 'strokeColor', 'shadowColor', 'glow'].includes(key)) {
      if (val !== '' && !isTemplateColor(val)) throw new Error(`${key} রংটি সঠিক নয়`);
      cleanStyle[key] = val;
    } else if (key === 'wordBox') {
      if (val !== '' && (!Array.isArray(val) || val.length !== 2 || !val.every(isTemplateColor))) throw new Error('wordBox-এ দুইটি hex color দিতে হবে');
      cleanStyle[key] = val;
    } else if (numberRanges[key]) {
      const [min, max] = numberRanges[key];
      if (val == null && (key === 'stroke' || key === 'shadow')) {
        cleanStyle[key] = null;
        continue;
      }
      if (typeof val !== 'number' || !Number.isFinite(val) || val < min || val > max) throw new Error(`${key} মান ${min}–${max} এর মধ্যে হতে হবে`);
      cleanStyle[key] = key === 'per' ? Math.round(val) : val;
    } else if (key === 'panel') {
      if (!TEMPLATE_PANELS.has(val)) throw new Error('Panel option সমর্থিত নয়');
      cleanStyle[key] = val;
    } else if (key === 'mode') {
      if (!TEMPLATE_MODES.has(val)) throw new Error('Caption mode সমর্থিত নয়');
      cleanStyle[key] = val;
    } else if (key === 'entryDir') {
      if (!TEMPLATE_ENTRY_DIRS.has(val)) throw new Error('Entry direction সমর্থিত নয়');
      cleanStyle[key] = val;
    } else if (key === 'entryMotion') {
      if (!TEMPLATE_ENTRY_MOTIONS.has(val)) throw new Error('Entry motion সমর্থিত নয়');
      cleanStyle[key] = val;
    } else if (key === 'entryStagger') {
      if (!TEMPLATE_ENTRY_STAGGERS.has(val)) throw new Error('Entry stagger সমর্থিত নয়');
      cleanStyle[key] = val;
    } else {
      cleanStyle[key] = val;
    }
  }
  const edit = source.edit || {};
  if (!edit || typeof edit !== 'object' || Array.isArray(edit)) throw new Error('Video settings সঠিক নয়');
  if (edit.ratio != null && !['original', '9:16', '1:1', '4:5', '16:9', 'status'].includes(edit.ratio)) throw new Error('Video ratio সমর্থিত নয়');
  if (edit.intro != null && !TEMPLATE_TRANSITIONS.has(edit.intro)) throw new Error('Intro transition সমর্থিত নয়');
  if (edit.outro != null && !['none', 'black', 'white'].includes(edit.outro)) throw new Error('Outro transition সমর্থিত নয়');
  return {
    category: source.category,
    name: source.name.trim(),
    description: typeof source.description === 'string' ? source.description.trim().slice(0, 100) : '',
    style: cleanStyle,
    edit: {
      ...(edit.ratio ? { ratio: edit.ratio } : {}),
      ...(edit.intro ? { intro: edit.intro } : {}),
      ...(edit.outro ? { outro: edit.outro } : {}),
    },
  };
}

function templateJsonFile(template) {
  return {
    format: TEMPLATE_JSON_FORMAT,
    version: TEMPLATE_JSON_VERSION,
    template: {
      name: template.name,
      description: template.description || '',
      category: template.category,
      style: Object.fromEntries(TEMPLATE_STYLE_FIELDS.filter((key) => template.style?.[key] !== undefined).map((key) => [key, template.style[key]])),
      edit: { ...(template.edit || {}) },
    },
  };
}
