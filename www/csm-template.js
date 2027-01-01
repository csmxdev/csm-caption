const CSM_PACKAGE_FORMAT = 'csm-caption-template';
const CSM_PACKAGE_VERSION = 1;
const CSM_PACKAGE_MAX_BYTES = 8 * 1024 * 1024;
const CSM_PACKAGE_MAX_ENTRIES = 32;

const zipCrcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < table.length; n++) {
    let c = n;
    for (let bit = 0; bit < 8; bit++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function zipCrc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = zipCrcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
const zipU16 = (view, offset, value) => view.setUint16(offset, value, true);
const zipU32 = (view, offset, value) => view.setUint32(offset, value, true);
const zipRead16 = (view, offset) => view.getUint16(offset, true);
const zipRead32 = (view, offset) => view.getUint32(offset, true);
function zipConcat(chunks) {
  const length = chunks.reduce((sum, item) => sum + item.length, 0), joined = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { joined.set(chunk, offset); offset += chunk.length; }
  return joined;
}
function zipBytesToBase64(bytes) {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  return btoa(binary);
}
function zipBase64ToBytes(text) {
  const binary = atob(text), bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
function zipMime(name) {
  const extension = name.split('.').at(-1).toLowerCase();
  return ({
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
    woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf',
  })[extension] || '';
}
function zipSafeName(name) {
  const value = String(name || '').replaceAll('\\', '/');
  return value && value.length <= 120 && !value.startsWith('/') && value.split('/').every((part) => part && part !== '.' && part !== '..' && !/[\u0000-\u001f]/.test(part));
}
function csmSafeHtml(source, assets, preserveAssetPaths = false) {
  if (typeof DOMParser !== 'function') throw new Error('HTML template validation unavailable');
  if (/<\s*(?:script|iframe|object|embed|svg|math|link|meta|base|form|input|textarea|video|audio|canvas)\b|\son[a-z]+\s*=/i.test(source))
    throw new Error('caption.html-এ script, active tag বা event handler রাখা যাবে না');
  const document_ = new DOMParser().parseFromString(`<body>${source}</body>`, 'text/html');
  const allowed = new Set(['div', 'span', 'p', 'section', 'article', 'strong', 'b', 'em', 'i', 'u', 'small', 'sup', 'sub', 'br', 'img', 'h1', 'h2', 'h3', 'mark']);
  const escape = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
  const visit = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const tag = node.tagName.toLowerCase();
    if (!allowed.has(tag)) throw new Error(`caption.html-এ <${tag}> সমর্থিত নয়`);
    const attributes = [];
    for (const attr of node.attributes) {
      const key = attr.name.toLowerCase(), value = attr.value.trim();
      if (!['class', 'id', 'title', 'role', 'aria-label', 'alt', 'src', 'width', 'height'].includes(key)) throw new Error(`caption.html attribute ${key} সমর্থিত নয়`);
      if (key === 'src' && (!/^assets\/[\w.-]+$/i.test(value) || !assets[value])) throw new Error(`caption.html image asset পাওয়া যায়নি: ${value}`);
      if (key === 'width' || key === 'height') {
        if (!/^\d{1,4}$/.test(value)) throw new Error(`${key} attribute invalid`);
      }
      attributes.push(`${key}="${escape(key === 'src' && !preserveAssetPaths ? assets[value] : value)}"`);
    }
    const attrs = attributes.length ? ` ${attributes.join(' ')}` : '';
    if (tag === 'br' || tag === 'img') return `<${tag}${attrs}>`;
    return `<${tag}${attrs}>${[...node.childNodes].map(visit).join('')}</${tag}>`;
  };
  return [...document_.body.childNodes].map(visit).join('');
}
function csmSafeCss(source, assets) {
  if (typeof source !== 'string' || source.length > 48 * 1024) throw new Error('style.css সর্বোচ্চ ৪৮KB হতে পারবে');
  const css = source.replace(/\/\*[\s\S]*?\*\//g, ' ');
  if (/<\/style\b|\\|@import\b|expression\s*\(|javascript\s*:|https?\s*:|file\s*:/i.test(css))
    throw new Error('style.css-এ external URL, CSS escape বা active CSS নিষিদ্ধ');
  const urls = [...css.matchAll(/\burl\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi)];
  const withoutUrls = css.replace(/\burl\s*\(\s*(['"]?)([^'")]+)\1\s*\)/gi, '');
  if (/\burl\s*\(/i.test(withoutUrls)) throw new Error('style.css-এ malformed URL নিষিদ্ধ');
  for (const match of urls) {
    const path = match[2].trim();
    if (!/^assets\/[\w.-]+$/i.test(path) || !assets[path]) throw new Error(`style.css asset invalid: ${path}`);
  }
}
/** built-in look-এর আসল style; এটা থাকলে app নিজের renderer দিয়ে আঁকে, তাই design হুবহু থাকে */
function csmSafeBuiltin(value) {
  const source = value?.style;
  if (!source || !Object.hasOwn(TEMPLATES, source.template)) return null;
  const text = (item) => typeof item === 'string' && item.length <= 64;
  const style = {};
  for (const [key, fallback] of Object.entries(DEFAULT_STYLE)) {
    const item = source[key];
    if (item === undefined) continue;
    if (typeof fallback === 'number' ? Number.isFinite(item) && Math.abs(item) <= 100
      : item === null || text(item) || Number.isFinite(item) || Array.isArray(item) && item.length <= 8 && item.every(text)) style[key] = item;
  }
  return { style };
}
function normalizeCsmTemplate(manifest, files) {
  if (!manifest || manifest.format !== CSM_PACKAGE_FORMAT || manifest.version !== CSM_PACKAGE_VERSION) throw new Error('CSM manifest format/version unsupported');
  if (typeof manifest.name !== 'string' || !manifest.name.trim() || manifest.name.trim().length > 32) throw new Error('Template name ১–৩২ অক্ষরের হতে হবে');
  if (!['music', 'long-music', 'short', 'status'].includes(manifest.category)) throw new Error('Template category invalid');
  const html = files.get('caption.html'), css = files.get('style.css');
  if (!html || !css) throw new Error('CSM archive-এ caption.html ও style.css দুটোই লাগবে');
  const decoder = new TextDecoder(), htmlText = decoder.decode(html), cssText = decoder.decode(css);
  if (html.length > 48 * 1024 || css.length > 48 * 1024) throw new Error('HTML/CSS file সর্বোচ্চ ৪৮KB করে হতে পারবে');
  if (!htmlText.includes('{{words}}') && !htmlText.includes('{{text}}')) throw new Error('caption.html-এ {{words}} অথবা {{text}} placeholder লাগবে');
  const assets = {};
  let totalAssetBytes = 0;
  for (const [name, bytes] of files) {
    if (name === 'manifest.json' || name === 'caption.html' || name === 'style.css') continue;
    if (!name.startsWith('assets/') || !/^assets\/[\w.-]+$/i.test(name) || !zipMime(name)) throw new Error(`Unsupported CSM asset: ${name}`);
    totalAssetBytes += bytes.length;
    if (Object.keys(assets).length >= 24 || totalAssetBytes > 600 * 1024) throw new Error('CSM assets সর্বোচ্চ ২৪টি/৬০০KB হতে পারবে');
    assets[name] = `data:${zipMime(name)};base64,${zipBytesToBase64(bytes)}`;
  }
  csmSafeCss(cssText, assets);
  let htmlWithAssetPaths = htmlText;
  for (const [path, dataUrl] of Object.entries(assets)) htmlWithAssetPaths = htmlWithAssetPaths.replaceAll(dataUrl, path);
  const safeHtml = csmSafeHtml(htmlWithAssetPaths, assets, true);
  return {
    runtime: 'html-css',
    name: manifest.name.trim(),
    description: typeof manifest.description === 'string' ? manifest.description.trim().slice(0, 100) : '',
    category: manifest.category,
    html: safeHtml,
    css: cssText,
    assets,
    ...(csmSafeBuiltin(manifest.builtin) ? { builtin: csmSafeBuiltin(manifest.builtin) } : {}),
  };
}
async function csmReadPackage(file) {
  const files = await csmReadZip(await file.arrayBuffer());
  const manifestBytes = files.get('manifest.json');
  if (!manifestBytes) throw new Error('CSM archive-এ manifest.json নেই');
  let manifest;
  try { manifest = JSON.parse(new TextDecoder().decode(manifestBytes)); }
  catch { throw new Error('CSM manifest JSON invalid'); }
  return normalizeCsmTemplate(manifest, files);
}
function csmPackageFiles(template) {
  const encoder = new TextEncoder();
  if (!template || typeof template.name !== 'string' || !template.name.trim() || template.name.trim().length > 32
    || !['music', 'long-music', 'short', 'status'].includes(template.category)) throw new Error('CSM template metadata invalid');
  if (typeof template.html !== 'string' || typeof template.css !== 'string'
    || !template.html.includes('{{words}}') && !template.html.includes('{{text}}')
    || encoder.encode(template.html).length > 48 * 1024 || encoder.encode(template.css).length > 48 * 1024)
    throw new Error('CSM HTML/CSS placeholder বা size invalid');
  const assets = template.assets || {};
  if (!assets || typeof assets !== 'object' || Array.isArray(assets) || Object.keys(assets).length > 24)
    throw new Error('CSM asset count invalid');
  csmSafeCss(template.css, assets);
  const manifest = JSON.stringify({
    format: CSM_PACKAGE_FORMAT, version: CSM_PACKAGE_VERSION,
    name: template.name, description: template.description || '', category: template.category,
    ...(template.builtin ? { builtin: template.builtin } : {}),
  }, null, 2);
  let html = template.html;
  const assetFiles = {};
  let totalAssetBytes = 0;
  for (const [path, dataUrl] of Object.entries(assets)) {
    if (!/^assets\/[\w.-]+$/i.test(path) || !zipMime(path)) throw new Error(`CSM asset invalid: ${path}`);
    const match = /^data:([^;,]+);base64,([a-z0-9+/=]+)$/i.exec(dataUrl);
    if (!match || match[1] !== zipMime(path)) throw new Error(`CSM asset invalid: ${path}`);
    const bytes = zipBase64ToBytes(match[2]);
    totalAssetBytes += bytes.length;
    if (totalAssetBytes > 600 * 1024) throw new Error('CSM assets সর্বোচ্চ ৬০০KB হতে পারবে');
    assetFiles[path] = bytes;
    html = html.replaceAll(dataUrl, path);
  }
  const files = { 'manifest.json': encoder.encode(manifest), 'caption.html': encoder.encode(html), 'style.css': encoder.encode(template.css) };
  Object.assign(files, assetFiles);
  return files;
}
function csmCloudRecord(template) {
  return {
    runtime: 'html-css',
    name: template.name,
    description: template.description || '',
    category: template.category,
    html: template.html,
    css: template.css,
    assets: { ...(template.assets || {}) },
    ...(template.builtin ? { builtin: template.builtin } : {}),
  };
}
function csmTemplateFromCloud(record) {
  if (!record || record.runtime !== 'html-css' || !record.assets || typeof record.assets !== 'object') throw new Error('Cloud CSM template format invalid');
  const files = new Map([
    ['manifest.json', new TextEncoder().encode(JSON.stringify({
      format: CSM_PACKAGE_FORMAT, version: CSM_PACKAGE_VERSION, name: record.name,
      description: record.description || '', category: record.category, builtin: record.builtin,
    }))],
    ['caption.html', new TextEncoder().encode(record.html || '')],
    ['style.css', new TextEncoder().encode(record.css || '')],
  ]);
  for (const [path, dataUrl] of Object.entries(record.assets)) {
    const match = /^data:([^;,]+);base64,([a-z0-9+/=]+)$/i.exec(dataUrl || '');
    if (!match || !path.startsWith('assets/') || !zipMime(path)) throw new Error(`Cloud CSM asset invalid: ${path}`);
    files.set(path, zipBase64ToBytes(match[2]));
  }
  return normalizeCsmTemplate(JSON.parse(new TextDecoder().decode(files.get('manifest.json'))), files);
}
function csmXmlEscape(text) {
  return String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
function csmHtmlEscape(text) {
  return csmXmlEscape(text);
}
function csmRenderMarkup(template, line, time, width, height) {
  const words = line.filter((word) => word.w !== '|');
  const lineStart = line[0]?.s || 0, lineEnd = line.at(-1)?.e || lineStart + 0.1;
  const activeIndex = words.findIndex((word) => time >= word.s && time <= word.e);
  const active = words[activeIndex]?.w || '';
  const progress = Math.min(1, Math.max(0, (time - lineStart) / Math.max(0.001, lineEnd - lineStart)));
  const wordsHtml = line.map((word) => {
    if (word.w === '|') return '<br class="csm-line-break">';
    const index = words.indexOf(word);
    const classes = `csm-word${index === activeIndex ? ' is-active' : ''}`;
    const wordElapsed = Math.max(0, Math.round((time - word.s) * 1000));
    return `<span class="${classes}" data-index="${index}" data-start-ms="${Math.round(word.s * 1000)}" data-end-ms="${Math.round(word.e * 1000)}" style="--csm-word-time:${wordElapsed}ms">${csmHtmlEscape(word.w)}</span>`;
  }).join(' ');
  const tokenValues = {
    '{{text}}': line.map((word) => word.w === '|' ? '\n' : word.w).join(' '),
    '{{activeWord}}': active,
    '{{activeIndex}}': String(activeIndex),
    '{{progress}}': progress.toFixed(5),
    '{{timeMs}}': String(Math.round(time * 1000)),
    '{{lineTimeMs}}': String(Math.max(0, Math.round((time - lineStart) * 1000))),
    '{{lineDurationMs}}': String(Math.max(1, Math.round((lineEnd - lineStart) * 1000))),
  };
  let html = template.html.replaceAll('{{words}}', '<!--CSM_WORDS-->').replace(/\{\{(?:text|activeWord|activeIndex|progress|timeMs|lineTimeMs|lineDurationMs)\}\}/g, (token) => csmHtmlEscape(tokenValues[token]));
  html = html.replaceAll('<!--CSM_WORDS-->', wordsHtml);
  for (const [path, dataUrl] of Object.entries(template.assets || {})) html = html.replaceAll(`src="${path}"`, `src="${dataUrl}"`);
  let css = template.css.replace(/\{\{(progress|timeMs|lineTimeMs|lineDurationMs|activeIndex)\}\}/g, (_, key) => tokenValues[`{{${key}}}`]);
  css = css.replace(/url\(\s*(['"]?)(assets\/[\w.-]+)\1\s*\)/gi, (whole, quote, path) => {
    const dataUrl = template.assets?.[path];
    if (!dataUrl) throw new Error(`CSS image asset missing: ${path}`);
    return `url("${dataUrl}")`;
  });
  css += '\n.csm-template-root,.csm-template-root *,.csm-template-root *::before,.csm-template-root *::after{animation-play-state:paused!important;}';
  const rootStyle = `width:${width}px;height:${height}px;overflow:hidden;position:relative;--csm-width:${width}px;--csm-height:${height}px;--csm-vmin:${Math.min(width, height) / 100}px;--csm-time-ms:${tokenValues['{{timeMs}}']};--csm-line-time-ms:${tokenValues['{{lineTimeMs}}']};--csm-progress:${tokenValues['{{progress}}']};`;
  return {
    css,
    html: `<div class="csm-template-root" style="${rootStyle}">${html}</div>`,
  };
}
function csmRenderDocument(template, line, time, width, height) {
  const frame = csmRenderMarkup(template, line, time, width, height);
  return `<!doctype html><html><head><meta name="viewport" content="width=${width},height=${height},initial-scale=1,maximum-scale=1,user-scalable=no"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'none'; object-src 'none'; frame-src 'none'; connect-src 'none'; form-action 'none'; base-uri 'none'"><style id="csm-document-style">html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}${frame.css}</style></head><body>${frame.html}</body></html>`;
}
async function csmReadZip(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 22 || buffer.byteLength > CSM_PACKAGE_MAX_BYTES) throw new Error('CSM archive size/format invalid');
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  const min = Math.max(0, bytes.length - 65557);
  let end = -1;
  for (let offset = bytes.length - 22; offset >= min; offset--) {
    if (zipRead32(view, offset) === 0x06054b50) { end = offset; break; }
  }
  if (end < 0) throw new Error('CSM ZIP directory পাওয়া যায়নি');
  const count = zipRead16(view, end + 10), directorySize = zipRead32(view, end + 12), directoryOffset = zipRead32(view, end + 16);
  if (!count || count > CSM_PACKAGE_MAX_ENTRIES || directoryOffset + directorySize > end) throw new Error('CSM archive-এ entry সংখ্যা/size invalid');
  const decoder = new TextDecoder(), files = new Map();
  let cursor = directoryOffset, totalSize = 0;
  for (let index = 0; index < count; index++) {
    if (zipRead32(view, cursor) !== 0x02014b50 || cursor + 46 > bytes.length) throw new Error('CSM ZIP entry ভুল');
    const flags = zipRead16(view, cursor + 8), method = zipRead16(view, cursor + 10), crc = zipRead32(view, cursor + 16);
    const compressedSize = zipRead32(view, cursor + 20), size = zipRead32(view, cursor + 24);
    const nameLength = zipRead16(view, cursor + 28), extraLength = zipRead16(view, cursor + 30), commentLength = zipRead16(view, cursor + 32);
    const localOffset = zipRead32(view, cursor + 42), name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    const directory = name.endsWith('/');
    totalSize += size;
    if (!zipSafeName(directory ? name.slice(0, -1) : name) || files.has(name) || flags & 1 || size > CSM_PACKAGE_MAX_BYTES || totalSize > CSM_PACKAGE_MAX_BYTES) throw new Error('CSM ZIP entry name/size/safety invalid');
    if (directory) continue;
    if (zipRead32(view, localOffset) !== 0x04034b50) throw new Error('CSM ZIP local header ভুল');
    const localNameLength = zipRead16(view, localOffset + 26), localExtraLength = zipRead16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength, compressed = bytes.slice(dataStart, dataStart + compressedSize);
    if (dataStart + compressedSize > directoryOffset) throw new Error('CSM ZIP data range invalid');
    let content;
    if (method === 0) content = compressed;
    else if (method === 8 && typeof DecompressionStream === 'function') {
      try {
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        content = new Uint8Array(await new Response(stream).arrayBuffer());
      } catch { throw new Error('CSM ZIP deflate entry খুলতে পারল না'); }
    } else throw new Error('CSM ZIP compression method support করা হয়নি');
    if (content.length !== size || zipCrc32(content) !== crc) throw new Error('CSM ZIP entry checksum/size mismatch');
    files.set(name, content);
  }
  return files;
}
function csmCreateZip(files) {
  const encoder = new TextEncoder(), local = [], central = [];
  let localOffset = 0;
  const entries = Object.entries(files);
  if (!entries.length || entries.length > CSM_PACKAGE_MAX_ENTRIES) throw new Error('CSM file count invalid');
  for (const [name, source] of entries) {
    if (!zipSafeName(name)) throw new Error('CSM filename invalid');
    const filename = encoder.encode(name), content = source instanceof Uint8Array ? source : encoder.encode(String(source));
    if (content.length > CSM_PACKAGE_MAX_BYTES) throw new Error('CSM file too large');
    const crc = zipCrc32(content), header = new Uint8Array(30 + filename.length), data = new DataView(header.buffer);
    zipU32(data, 0, 0x04034b50); zipU16(data, 4, 20); zipU16(data, 6, 0x0800); zipU16(data, 8, 0); zipU16(data, 10, 0); zipU16(data, 12, 0x21);
    zipU32(data, 14, crc); zipU32(data, 18, content.length); zipU32(data, 22, content.length); zipU16(data, 26, filename.length); zipU16(data, 28, 0); header.set(filename, 30);
    const record = new Uint8Array(46 + filename.length), centralData = new DataView(record.buffer);
    zipU32(centralData, 0, 0x02014b50); zipU16(centralData, 4, 20); zipU16(centralData, 6, 20); zipU16(centralData, 8, 0x0800); zipU16(centralData, 10, 0); zipU16(centralData, 12, 0); zipU16(centralData, 14, 0x21);
    zipU32(centralData, 16, crc); zipU32(centralData, 20, content.length); zipU32(centralData, 24, content.length); zipU16(centralData, 28, filename.length); zipU16(centralData, 30, 0); zipU16(centralData, 32, 0); zipU16(centralData, 34, 0); zipU16(centralData, 36, 0); zipU32(centralData, 38, 0); zipU32(centralData, 42, localOffset); record.set(filename, 46);
    local.push(header, content); central.push(record); localOffset += header.length + content.length;
  }
  const centralBytes = zipConcat(central), end = new Uint8Array(22), endView = new DataView(end.buffer);
  zipU32(endView, 0, 0x06054b50); zipU16(endView, 4, 0); zipU16(endView, 6, 0); zipU16(endView, 8, entries.length); zipU16(endView, 10, entries.length); zipU32(endView, 12, centralBytes.length); zipU32(endView, 16, localOffset); zipU16(endView, 20, 0);
  const output = zipConcat([...local, centralBytes, end]);
  if (output.length > CSM_PACKAGE_MAX_BYTES) throw new Error('CSM archive সর্বোচ্চ ৮MB হতে পারবে');
  return output;
}
