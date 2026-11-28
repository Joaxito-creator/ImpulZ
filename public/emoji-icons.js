/* IMPULZ - Iconos de línea en lugar de emojis.
   El resto de IMPULZ no usa emojis (todos son iconos SVG que heredan el color del texto). El Centro de oportunidades y la Academia
   traen textos con emojis (también los que escribe el administrador): este script los cambia por iconos SVG al aparecer en pantalla.
   Uso: se activa solo. window.EmojiIcons.apply(elemento) convierte un bloque a la vez. */
(function () {
  const I = {
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M5.8 16c.6-1.8 5.8-1.8 6.4 0M14 10h4M14 13.5h3"/>',
    bag: '<path d="M6 8h12l1 12H5z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    cart: '<path d="M3 4h2l2.2 11h10.3l2-8H6.2"/><circle cx="9" cy="19" r="1.2"/><circle cx="16" cy="19" r="1.2"/>',
    hash: '<path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16"/>',
    note: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h4"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
    book: '<path d="M5 4h13v15H7a2 2 0 0 0-2 2z"/><path d="M5 4v17M9 8h5"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18h2"/>',
    camera: '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2c-.4-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.7-2.5 1.7s1 1.4 2.5 1.8 2.5.8 2.5 1.8-1 1.7-2.5 1.7c-1.1 0-2.1-.4-2.5-1.2M12 6.5V8M12 16v1.5"/>',
    card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
    bank: '<path d="M3 20h18M4 9l8-5 8 5M6 9v8M10 9v8M14 9v8M18 9v8"/>',
    building: '<path d="M4 21V4h10v17M14 9h6v12M3 21h18M8 8h2M8 12h2M8 16h2M17 13h.01M17 17h.01"/>',
    school: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.3 1 2.2h5.2c0-.9.4-1.7 1-2.2A6 6 0 0 0 12 3z"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.2 6-5.2s6 1.9 6 5.2"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.6c2.8 0 4.5 1.5 4.5 4.4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
    ear: '<path d="M7 10a5 5 0 0 1 10 0c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-5 0"/><path d="M10 10a2 2 0 0 1 4 0"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    gift: '<rect x="3" y="9" width="18" height="12" rx="1.5"/><path d="M2.5 9h19v-3h-19zM12 6v15M12 6c-1-3-5-3.5-5-1.5C7 6 9 6 12 6zm0 0c1-3 5-3.5 5-1.5C17 6 15 6 12 6z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    pin: '<path d="M12 21s-6-5.4-6-11a6 6 0 0 1 12 0c0 5.6-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>',
    home: '<path d="M3 11l9-8 9 8M5 9.5V20h14V9.5M10 20v-6h4v6"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 3v4M17 5h4M5 17v4M3 19h4"/>',
    hand: '<path d="M9 11V5.5a1.8 1.8 0 0 1 3.6 0V11M12.6 10a1.8 1.8 0 0 1 3.6 0v1.5a1.8 1.8 0 0 1 3.4 1V15a6.5 6.5 0 0 1-6.5 6.5h-1.6a5 5 0 0 1-4-2L5 15.5a1.7 1.7 0 0 1 2.7-2L9 15"/>',
    eye: '<path d="M2 12c1.5-3 5-7 10-7s8.5 4 10 7c-1.5 3-5 7-10 7S3.5 15 2 12z"/><circle cx="12" cy="12" r="3"/>',
    route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 18h6a3.5 3.5 0 0 0 0-7h-4a3.5 3.5 0 0 1 0-7h5.5"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    pen: '<path d="M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    plant: '<path d="M12 21v-9"/><path d="M12 12c0-4 3-7 8-7 0 5-3 7-8 7zM12 16c0-3-2-5-6-5 0 4 2 5 6 5z"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M10 17h4"/>',
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.6-1-1.7-1-3s1-2 2.4-2H19a2 2 0 0 0 2-2 9 9 0 0 0-9-9z"/><path d="M7.5 11h.01M10 7.5h.01M14.5 7.5h.01"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5.1 5.1L3 18l3 3 6.6-6.6a4 4 0 0 0 5.1-5.1l-2.5 2.5-2.7-.6-.6-2.7z"/>',
    party: '<path d="M4 20l4-12 8 8z"/><path d="M14 4v2M19 8h-2M18 3l-1 1M20 13l-1.5-.5M10 5.5l.5 1.5"/>',
    handshake: '<path d="M2 12l5-4 4 2 3-2 4 3 4-1"/><path d="M7 8l-5 4 7 7 3-2 2 1 2-1.5M9.5 17l-2-2M12 15.5l-1.5-1.5"/>',
    rocket: '<path d="M12 3c4 2 6 6 5 11l-3 3h-4l-3-3C6 9 8 5 12 3z"/><circle cx="12" cy="10" r="1.6"/><path d="M9 17l-3 4M15 17l3 4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.3 21.5h11.4a2 2 0 0 0 1.8-3L14 9V3"/><path d="M7.5 15h9"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1 1-1.1 1.7M12 17h.01"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5M22 9v6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 7l9 6 9-6"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    dot: '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>'
  };
  // emoji -> nombre del icono
  const M = {
    '⭐': 'star', '🌟': 'star', '🪪': 'id', '🛍': 'bag', '🛒': 'cart', '🔢': 'hash', '📝': 'note', '✍': 'pen', '📄': 'note', '📋': 'note', '🏷': 'tag',
    '📚': 'book', '📖': 'book', '📱': 'phone', '📷': 'camera', '📸': 'camera', '🧾': 'receipt', '💰': 'coin', '💵': 'coin', '💸': 'coin', '🪙': 'coin', '💳': 'card',
    '🏦': 'bank', '🏢': 'building', '🏭': 'building', '🏫': 'school', '🎓': 'cap', '💡': 'bulb', '👥': 'people', '🤝': 'handshake', '🧑': 'user', '👤': 'user',
    '👷': 'user', '👩': 'user', '👨': 'user', '🔑': 'key', '🗣': 'chat', '💬': 'chat', '👂': 'ear', '📦': 'box', '🎁': 'gift', '🎯': 'target',
    '📌': 'pin', '📍': 'pin', '🏠': 'home', '✨': 'sparkle', '🎪': 'party', '🎉': 'party', '👆': 'hand', '👉': 'hand', '👀': 'eye', '🚶': 'route', '🧭': 'compass',
    '📅': 'calendar', '🗓': 'calendar', '⏰': 'clock', '⏱': 'clock', '🌱': 'plant', '🌾': 'plant', '🏆': 'trophy', '🎨': 'palette', '🔍': 'search',
    '📶': 'wifi', '🛠': 'tools', '🔧': 'tools', '🚀': 'rocket', '📊': 'chart', '📈': 'chart', '🧮': 'calc', '🧪': 'flask', '❓': 'help', '❔': 'help',
    '🖼': 'image', '🌐': 'globe', '✓': 'check', '✔': 'check', '✅': 'check', '✕': 'x', '✖': 'x', '❌': 'x', '✉': 'mail', '📧': 'mail', '🚩': 'flag',
    '🎮': 'play', '🕹': 'play', '🔒': 'lock', '⚡': 'bolt',
    '🟢': 'dot g', '🟡': 'dot y', '🔴': 'dot r', '🔵': 'dot b'
  };
  // Emojis y símbolos (con variante de color opcional). No incluye texto normal ni números.
  const RE = /(?:[\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F2FF}☀-➿⭐⬆⏰⏱✅✨❌❓❔])️?(?:‍(?:[\u{1F300}-\u{1FAFF}☀-➿])️?)*/gu;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SVG', 'NOSCRIPT']);

  function svg(name, cls) {
    const [key, tone] = name.split(' ');
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 24 24'); el.setAttribute('class', 'ic emo' + (tone ? ' emo-' + tone : '') + (cls ? ' ' + cls : ''));
    el.setAttribute('aria-hidden', 'true'); el.setAttribute('focusable', 'false');
    el.innerHTML = I[key] || I.dot;
    return el;
  }
  function convert(node) {
    const text = node.nodeValue;
    if (!text || !RE.test(text)) { RE.lastIndex = 0; return; }
    RE.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0, m;
    while ((m = RE.exec(text))) {
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      const base = m[0].replace(/️/g, '');
      const key = M[base] || M[[...base][0]] || 'dot';
      frag.appendChild(svg(key));
      last = m.index + m[0].length;
    }
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    RE.lastIndex = 0;
    node.parentNode.replaceChild(frag, node);
  }
  function apply(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (root.parentNode && !SKIP.has(root.parentNode.nodeName.toUpperCase())) convert(root); return; }
    if (root.nodeType !== 1 || SKIP.has(root.nodeName.toUpperCase())) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentNode && SKIP.has(n.parentNode.nodeName.toUpperCase()) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)
    });
    const list = []; let n; while ((n = w.nextNode())) if (n.nodeValue && /[^\u0000- ]/.test(n.nodeValue)) list.push(n);
    list.forEach(convert);
  }
  window.EmojiIcons = { apply, icons: I, svg };

  function start() {
    apply(document.body);
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) apply(n);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
