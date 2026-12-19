/* Velora – app.js */

/* ======================================================================
   1. RULES – money, stock states, pricing, validation
   ====================================================================== */

/* Velora – business rules: money, stock states, pricing, validation. No DOM, no storage. */

const Rules = (() => {
  const SHIP = {
    standard: { label: 'Standard (3–5 days)', fee: 15000 },
    express:  { label: 'Express (1–2 days)',  fee: 30000 },
    pickup:   { label: 'Store pickup (Makati)', fee: 0 }
  };

  const FREE_SHIP_MIN = 300000;  // ₱3,000 → free standard shipping
  const PROMOS = { VELORA10: 10 };  // % off
  const PAYMENTS = {
    gcash: 'GCash',
    maya: 'Maya',
    card: 'Credit / Debit card',
    cod: 'Cash on delivery'
  };

  const peso = c => '₱' + (c / 100).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const stockState = n => (n <= 0 ? 'out' : n <= 5 ? 'low' : 'in');
  const clampQty = (q, stock) => Math.max(0, Math.min(Math.floor(Number(q)) || 0, stock));

  /* lines: [{unit (centavos), qty}] */
  function price(lines, method, promo) {
    const count = lines.reduce((a, l) => a + l.qty, 0);
    const subtotal = lines.reduce((a, l) => a + l.unit * l.qty, 0);
    const pct = PROMOS[(promo || '').trim().toUpperCase()] || 0;
    const discount = Math.round(subtotal * pct / 100);

    let shipping = lines.length ? (SHIP[method] || SHIP.standard).fee : 0;

    if (method === 'standard' && subtotal - discount >= FREE_SHIP_MIN) {
      shipping = 0;
    }

    const total = subtotal - discount + shipping;

    return {
      count,
      subtotal,
      discount,
      pct,
      promoValid: !promo || pct > 0,
      shipping,
      total,
      vat: Math.round(total * 12 / 112)
    };
  }

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE = /^(09|\+639)\d{9}$/;

  function validateCustomer(c, needAge) {
    const e = {};
    const v = k => (c[k] || '').trim();

    if (v('fullName').length < 2) e.fullName = 'Enter the recipient’s full name.';
    if (!EMAIL.test(v('email'))) e.email = 'Enter a valid email, e.g. juan@email.com.';
    if (!PHONE.test(v('phone').replace(/[\s-]/g, ''))) e.phone = 'Use a PH mobile number, e.g. 09171234567 or +639171234567.';
    if (v('address').length < 5) e.address = 'Enter your street address.';
    if (v('city').length < 2) e.city = 'Enter your city.';
    if (v('province').length < 2) e.province = 'Enter your province.';
    if (!/^\d{4}$/.test(v('postal'))) e.postal = 'Postal code must be 4 digits.';
    if (needAge && !c.ageOk) e.ageOk = 'You must confirm you are 18 or older to buy alcohol.';

    return e;
  }

  function validateAccount(a, isRegister) {
    const e = {};

    if (isRegister && (a.name || '').trim().length < 2) e.name = 'Enter your name.';
    if (!EMAIL.test((a.email || '').trim())) e.email = 'Enter a valid email address.';
    if (isRegister ? (a.password || '').length < 8 : !a.password) e.password = isRegister ? 'Password must be at least 8 characters.' : 'Enter your password.';
    if (isRegister && a.password !== a.confirm) e.confirm = 'Passwords do not match.';

    return e;
  }

  return {
    SHIP,
    PAYMENTS,
    FREE_SHIP_MIN,
    peso,
    stockState,
    clampQty,
    price,
    validateCustomer,
    validateAccount
  };
})();

/* ======================================================================
   2. API – mock server: catalog, auth, orders (localStorage)
   ====================================================================== */

const Api = (() => {
  const KEY = 'velora_db_v1', SES = 'velora_session', CAT_VER = 9;  
  const NA = 'Non-Alcoholic', AL = 'Alcoholic', PH = 'Filipino-made', INT = 'International';
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const fail = (msg, code = 'ERR') => Object.assign(new Error(msg), { code });

  const seed = () => {
    let n = 0;
    const P = (name, cat, sub, origin, desc, color, vs, img, zoom = 1) => ({
    id: 'p' + (++n), name, cat, sub, origin, desc, color, img, zoom, added: n,
    variants: vs.map((v, i) => ({
    id: 'v' + (i + 1),
    label: v[0],
    price: Math.round(v[1] * 100),
    stock: v[2],
    sku: 'VEL-' + String(n).padStart(3, '0') + '-' + (i + 1)
  }))
});
    return [
      /* ---- Non-alcoholic ---- */
      P(
        "Bo's Coffee Atok Benguet Arabica Beans", NA, 'Coffee & Tea', PH,
        "Single-origin 100% Arabica (Typica / Bourbon) from Atok, Benguet, roasted and packed by Bo's Coffee. Whole beans.",
        '#6b4423', [['250 g', 530, 24]],
        'https://www.boscoffee.com/cdn/shop/products/Beans-Atok_1.jpg?v=1665382837'
      ),
      P(
        'Gulf Coast Barako Coffee', NA, 'Coffee & Tea', PH, 
        'Barako (Liberica) coffee from Gulf Coast, a Davao maker. Medium-to-dark roast with notes of jackfruit and wine.',
        '#3d2a1a', [['250 g', 308, 30]],
        'https://control-center.builtamart.com/public-generated/products/7236-0-sd.jpg'
      ),
      P(
        'Mindoren-C Calamansi Concentrate', NA, 'Juices', PH,
        '100% natural calamansi extract with ginger and honey. Dilute with water or tea, hot or cold.',
        '#9bb23a', [['500 mL', 120, 40]],
        'https://ph-test-11.slatic.net/p/5d016d7ef7991a057a3c078790091799.jpg'  
      ),
      P(
        'Philippine Brand Mango Juice Nectar', NA, 'Juices', PH,
        'Ready-to-drink mango nectar from Philippine Brand, not made from concentrate. Thick and full-flavoured.',
        '#e8a21c', [['250 mL', 37.65, 60]],
        'https://shoplilimart.com/cdn/shop/files/philippine-brand-mango-juice-nectar-250ml-transparent.webp?v=1774844509&width=720'
      ),
      P(
        'Vita Coco Pure Coconut Water', NA, 'Juices', INT,
        'Pure coconut water with natural electrolytes and potassium. Naturally hydrating, great after a workout.',
        '#7fb9a3', [['1 L', 119.2, 40], ['3 x 1 L', 334.95, 12]],
        'https://www.totalwine.com/dynamic/x1000,sq/images/143844100/143844100-1-fr.png'
      ),
      P(
        'S.Pellegrino Sparkling Natural Mineral Water', NA, 'Water & Soda', INT,
        'Italian sparkling natural mineral water from San Pellegrino Terme, in the classic glass bottle. No calories or sugar.',
        '#2f7a5a', [['750 mL', 175, 36]],
        'https://cdn.shopify.com/s/files/1/0681/3348/6842/files/029458__55951.1663021617.1280.1280.jpg?v=1744087562'
      ),
      P(
        'Ippodo Tea Ummon Matcha', NA, 'Coffee & Tea', INT,
        'Japanese matcha from Ippodo Tea of Kyoto, sold in a 40 g can. Smooth, rich and full of umami.',
        '#5d8a3a', [['40 g', 1100, 4]],
        'https://ippodotea.com/cdn/shop/files/ippodo-tea-ummon-40-can-matcha.png?crop=center&height=600&v=1769096918&width=600'
      ),
      P(
        'Fever-Tree Premium Ginger Beer', NA, 'Water & Soda', INT,
        'Non-alcoholic ginger beer brewed with three gingers from the Ivory Coast, Nigeria and Cochin, India. Great alone or as a mixer.',
        '#c58a2b', [['4 x 200 mL', 399, 20]],
        'https://boozeshop.ph/cdn/shop/files/fever_tree_ginger_beer_4pack.jpg?v=1791276655'
      ),
      /* ---- Alcoholic ---- */
      P(
        'Don Papa Small Batch Rum', AL, 'Rum', PH,
        'Philippine rum from Negros, aged in ex-bourbon American oak and blended with Mount Kanlaon spring water. 40% ABV.',
        '#7a2e1b', [['700 mL', 1499, 11]],
        'https://clink.ph/cdn/shop/products/WEB-don-papa-rum-7yo_800x.png?v=1750646529'
      ),
      P(
        'Tanduay Asian Rum Gold', AL, 'Rum', PH,
        'Gold rum aged up to 7 years in ex-bourbon barrels, with honey, toasted oak, almond and vanilla. 40% ABV.',
        '#b5651d', [['750 mL', 999, 0]],
        'https://www.totalwine.com/dynamic/x1000,sq/images/135094750/135094750-1-fr.png'
      ),
      P(
        'San Miguel Pale Pilsen Beer', AL, 'Beer', PH,
        'The classic Philippine pale pilsen in 330 mL cans, sold as a 6-pack. 5% ABV.',
        '#d9a521', [['6 x 330 mL cans', 399, 48]],
        'https://shotify.ph/products/1eae8eef7dbf.png'
      ),
      P(
        'Lakan Silver Lambanog', AL, 'Spirits', PH,
        'Extra-premium lambanog (coconut-sap spirit) from Philippine Craft Distillers, distilled in Lipa, Batangas. 40% ABV.',
        '#c9d6d9', [['750 mL', 3490, 2]],
        'https://ralphs.com.ph/cdn/shop/files/LAKANEXTRAPREMIUMLAMBANOG_1.png?v=1744368460&width=480'
      ),
      P(
      'Emperador Brandy Original', AL, 'Brandy', PH,
      'The Filipino brandy, blended with the solera system of aging.',
      '#8c4a14', [['750 mL', 151.7, 35]],
      'https://s3.ap-south-1.amazonaws.com/catalog-india.citydrinks.com/offers/9162721e-4803-41f7-8352-f502a652dad6.webp',
      1.45
),
      P(
        'Heineken Original Lager Beer', AL, 'Beer', INT,
        'Dutch lager brewed with all-natural ingredients over 28 days. Sold as a 6-pack of bottles. 5% ABV.',
        '#1f7a3d', [['6 x 330 mL bottles', 569, 30]],
        'https://www.easybiza.com/cdn/shop/files/easybiza-heineken-bottles-6-pack.webp?v=1779632819&width=1946'
      ),
      P(
        'Jameson Irish Whiskey', AL, 'Whiskey', INT,
        'Triple-distilled Irish whiskey with spicy, nutty and vanilla notes and hints of sweet sherry. 40% ABV.',
        '#a8751f', [['700 mL', 1189, 6]],
        'https://www.totalwine.com/dynamic/x1000,sq/images/2812750/2812750-1-fr.png'
      ),
      P(
        'Moët & Chandon Impérial Brut', AL, 'Wine & Champagne', INT,
        'Iconic champagne blending Pinot Noir, Chardonnay and Pinot Meunier, with bright fruitiness and elegant maturity. 12% ABV.',
        '#d8c26a', [['750 mL', 3375, 3]],
        'https://www.totalwine.com/dynamic/x1000,sq/images/449750/449750-1-fr.png'
      ),
      P(
        'Casillero del Diablo Reserva Cabernet Sauvignon', AL, 'Wine & Champagne', INT,
        'Chilean Cabernet Sauvignon with cherry and blackcurrant notes and a touch of vanilla. 13.5% ABV.',
        '#5a1327', [['750 mL', 999, 22]],
        'https://ralphs.com.ph/cdn/shop/products/cdd_reserva_cs.png?v=1636367861&width=480'
      )
    ];
  };

  const load = () => {
    let d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!d) { d = { products: seed(), users: [], orders: [], sessions: {}, catVer: CAT_VER }; save(d); }
    else if (d.catVer !== CAT_VER) { d.products = seed(); d.catVer = CAT_VER; save(d); }   /* keep users & orders, refresh the catalog */
    return d;
  };
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  const copy = o => JSON.parse(JSON.stringify(o));

  async function hash(pw, salt) {
    if (window.crypto && crypto.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pw));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    return btoa(salt + pw);
  }
  const rand = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
  const pub = u => u && { id: u.id, name: u.name, email: u.email, shipping: u.shipping || null };

  function authed(d) {
    const s = JSON.parse(localStorage.getItem(SES) || 'null');
    const uid = s && d.sessions[s.token];
    const u = uid && d.users.find(x => x.id === uid);
    if (!u) throw fail('Please sign in to continue.', 'AUTH');
    return u;
  }
  const clean = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/[<>]/g, '').trim() : v]));

  /* Demo lifecycle: paid orders move to Shipped / Delivered as time passes. */
  function tick(o) {
    if (o.status === 'Cancelled' || o.status === 'Delivered') return;
    const age = Date.now() - o.createdAt;
    if (age > 15 * 60e3) o.status = 'Delivered';
    else if (age > 5 * 60e3 && o.status !== 'Pending') o.status = 'Shipped';
  }

  return {
    async getProducts() { await wait(); return copy(load().products); },

    async register(a) {
      await wait();
      const e = Rules.validateAccount(a, true); if (Object.keys(e).length) throw Object.assign(fail('Please fix the highlighted fields.', 'VALID'), { fields: e });
      const d = load(), email = a.email.trim().toLowerCase();
      if (d.users.some(u => u.email === email)) throw Object.assign(fail('That email is already registered.', 'VALID'), { fields: { email: 'That email is already registered.' } });
      const salt = rand(), u = { id: 'u' + rand().slice(0, 8), name: clean(a).name, email, salt, hash: await hash(a.password, salt), shipping: null };
      d.users.push(u); const token = rand(); d.sessions[token] = u.id; save(d);
      localStorage.setItem(SES, JSON.stringify({ token })); return pub(u);
    },
    async login(a) {
      await wait();
      const d = load(), u = d.users.find(x => x.email === (a.email || '').trim().toLowerCase());
      if (!u || u.hash !== await hash(a.password || '', u.salt)) throw fail('Incorrect email or password.', 'AUTH');
      const token = rand(); d.sessions[token] = u.id; save(d);
      localStorage.setItem(SES, JSON.stringify({ token })); return pub(u);
    },
    async logout() {
      const d = load(), s = JSON.parse(localStorage.getItem(SES) || 'null');
      if (s) { delete d.sessions[s.token]; save(d); } localStorage.removeItem(SES);
    },
    async me() { try { return pub(authed(load())); } catch { return null; } },

    async placeOrder(req) {
      await wait(700);
      const d = load(), u = authed(d);
      if (!Array.isArray(req.items) || !req.items.length) throw fail('Your cart is empty.', 'EMPTY');
      const lines = [];
      for (const it of req.items) {                      // 1) validate everything against SERVER prices & stock
        const p = d.products.find(x => x.id === it.pid), v = p && p.variants.find(x => x.id === it.vid);
        const qty = Math.floor(Number(it.qty));
        if (!v || !(qty > 0)) throw fail('An item in your cart is no longer available.', 'ITEM');
        if (qty > v.stock) throw fail(`Only ${v.stock} left of "${p.name} (${v.label})". Please update your cart.`, 'STOCK');
        lines.push({ p, v, qty, unit: v.price });
      }
      const cust = clean(req.customer || {}), needAge = lines.some(l => l.p.cat === 'Alcoholic');
      const e = Rules.validateCustomer({ ...cust, ageOk: req.customer && req.customer.ageOk }, needAge);
      if (Object.keys(e).length) throw Object.assign(fail('Please fix the highlighted fields.', 'VALID'), { fields: e });
      if (!Rules.SHIP[req.delivery] || !Rules.PAYMENTS[req.payment]) throw fail('Choose a delivery and payment method.', 'VALID');
      const t = Rules.price(lines, req.delivery, req.promo);
      lines.forEach(l => { l.v.stock -= l.qty; });       // 2) deduct stock in the same synchronous write (atomic)
      const order = {
        id: 'VEL-' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + '-' + rand().slice(0, 5).toUpperCase(),
        userId: u.id, createdAt: Date.now(), delivery: req.delivery, payment: req.payment,
        status: req.payment === 'cod' ? 'Pending' : 'Paid/Processing',
        customer: { fullName: cust.fullName, email: cust.email, phone: cust.phone, address: cust.address, city: cust.city, province: cust.province, postal: cust.postal },
        items: lines.map(l => ({ pid: l.p.id, vid: l.v.id, title: l.p.name, variant: l.v.label, sku: l.v.sku, unit: l.unit, qty: l.qty })), // snapshot
        totals: t, promo: t.pct ? req.promo.trim().toUpperCase() : ''
      };
      d.orders.push(order);
      if (req.saveDetails) u.shipping = order.customer;
      save(d); return copy(order);
    },
    async listOrders() {
      await wait(); const d = load(), u = authed(d);
      const mine = d.orders.filter(o => o.userId === u.id); mine.forEach(tick); save(d);
      return copy(mine).sort((a, b) => b.createdAt - a.createdAt);
    },
    async getOrder(id) {
      await wait(); const d = load(), u = authed(d), o = d.orders.find(x => x.id === id && x.userId === u.id);
      if (!o) throw fail('Order not found.', 'NF'); tick(o); save(d); return copy(o);
    },
    async cancelOrder(id) {
      await wait(500); const d = load(), u = authed(d), o = d.orders.find(x => x.id === id && x.userId === u.id);
      if (!o) throw fail('Order not found.', 'NF'); tick(o);
      if (!['Pending', 'Paid/Processing'].includes(o.status)) throw fail('This order can no longer be cancelled.', 'STATE');
      o.items.forEach(i => { const p = d.products.find(x => x.id === i.pid), v = p && p.variants.find(x => x.id === i.vid); if (v) v.stock += i.qty; });
      o.status = 'Cancelled'; save(d); return copy(o);
    }
  };
})();

/* ======================================================================
   3. UI – router, views and events
   ====================================================================== */

(() => {
  const R = Rules, A = Api, $ = (s, r = document) => r.querySelector(s), main = $('#main');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEF = { q: '', tier: '', abv: '', origin: '', sub: '', sort: 'featured', stock: false };
  const FMAP = { 'tier-filter': 'tier', 'alcohol-filter': 'abv', 'origin-filter': 'origin', 'sort-select': 'sort', 'in-stock-checkbox': 'stock' };
  const S = { user: null, products: [], cart: JSON.parse(localStorage.getItem('velora_cart') || '[]'), promo: '', f: { ...DEF }, vsel: {}, delivery: 'standard' };
  const HERO_IMG = 'https://images.unsplash.com/photo-1795255484999-eb8b57e7eacb?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D';
  const CUT_CACHE = new Map();

  const art = p => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><circle cx="100" cy="110" r="78" fill="#c9a24b" fill-opacity=".12"/><path d="M88 26h24v36c0 10 24 20 24 48v62a8 8 0 0 1-8 8H72a8 8 0 0 1-8-8v-62c0-28 24-38 24-48z" fill="${p.color}"/><rect x="70" y="112" width="60" height="46" rx="3" fill="#0d0b08" opacity=".6"/><rect x="70" y="112" width="60" height="46" rx="3" fill="none" stroke="#c9a24b" stroke-width="1.5"/><rect x="86" y="18" width="28" height="12" rx="2" fill="#c9a24b"/></svg>`);
  const alt = p => `${p.name} – ${p.sub.toLowerCase()}`;
  /* Uses p.img online link (or falls back to images/<product-name-slug>.jpg), then generated bottle art if unavailable. */
  const pslug = p => p.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const pic = (p, size, extra = '') => {
    const src = esc(p.img || `images/${pslug(p)}.jpg`);
    return `<img src="${src}" data-fb="${art(p)}" alt="${esc(alt(p))}" width="${size}" height="${size}" referrerpolicy="no-referrer" data-cut="1" ${extra}>`;
  };
  const prod = id => S.products.find(p => p.id === id), vari = (p, id) => p.variants.find(v => v.id === id);
  const stockOf = p => p.variants.reduce((a, v) => a + v.stock, 0), minPrice = p => Math.min(...p.variants.map(v => v.price));
  const badge = n => { const s = R.stockState(n); return `<span class="badge ${s}">${{ in: 'In Stock', low: 'Low Stock · ' + n + ' left', out: 'Out of Stock' }[s]}</span>`; };
  const date = t => new Date(t).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
  const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '');
  const statusTag = s => `<span class="status ${slug(s)}">${s === 'Paid/Processing' ? 'Paid / Processing' : s}</span>`;

  /* Strips outer-edge studio backgrounds on CORS-enabled images without touching white labels inside products */
  function stripEdgeBg(img) {
    const src = img.getAttribute('src');
    if (!src || src.startsWith('data:')) return;
    if (CUT_CACHE.has(src)) {
      const hit = CUT_CACHE.get(src);
      delete img.dataset.cut;
      if (hit === 'uncut') img.dataset.uncut = '1';
      else if (hit) img.src = hit;
      return;
    }
    if (CUT_CACHE.get(src) === 'pending') return;
    CUT_CACHE.set(src, 'pending');
    const markUncut = () => {
      CUT_CACHE.set(src, 'uncut');
      document.querySelectorAll('img[data-cut]').forEach(el => {
        if (el.getAttribute('src') === src) { delete el.dataset.cut; el.dataset.uncut = '1'; }
      });
    };
    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      try {
        const scale = Math.min(1, 500 / Math.max(probe.naturalWidth || 1, probe.naturalHeight || 1));
        const w = Math.max(1, Math.round(probe.naturalWidth * scale));
        const h = Math.max(1, Math.round(probe.naturalHeight * scale));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        ctx.drawImage(probe, 0, 0, w, h);
        const im = ctx.getImageData(0, 0, w, h), d = im.data;

        const px = p => { const i = p * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
        const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const cTL = px(0), cTR = px(w - 1), cBL = px((h - 1) * w), cBR = px((h - 1) * w + w - 1);

        // Already transparent PNG/WebP: keep untouched
        if ([cTL, cTR, cBL, cBR].some(k => k[3] < 245)) {
          CUT_CACHE.set(src, null);
          document.querySelectorAll('img[data-cut]').forEach(el => {
            if (el.getAttribute('src') === src) delete el.dataset.cut;
          });
          return;
        }

        // Sample top corners (bottom corners may have studio table/floor shadows)
        const topAvg = [0, 1, 2].map(k => (cTL[k] + cTR[k]) / 2);
        const topMin = Math.min(...topAvg), topMax = Math.max(...topAvg);
        const topDiff = dist(cTL, cTR);
        if (topDiff > 42 || (topMin + topMax) / 2 < 155) {
          CUT_CACHE.set(src, null);
          return;
        }

        const isPureWhite = topMin >= 235 && topMax - topMin <= 18;
        const isGrayWall = !isPureWhite && topMin >= 180 && topMax - topMin <= 24;
        const isBg = p => {
          const i = p * 4;
          if (d[i + 3] < 250) return false;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
          if (isPureWhite) return mn >= 234 && mx - mn <= 20;
          if (isGrayWall) return (mx - mn <= 24 && mn >= 92) || Math.hypot(r - topAvg[0], g - topAvg[1], b - topAvg[2]) <= 42;
          return Math.hypot(r - topAvg[0], g - topAvg[1], b - topAvg[2]) <= 36;
        };

        const vis = new Uint8Array(w * h), q = new Int32Array(w * h);
        let head = 0, tail = 0;
        const push = p => { if (!vis[p] && isBg(p)) { vis[p] = 1; q[tail++] = p; } };
        for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
        for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }

        while (head < tail) {
          const p = q[head++], x = p % w, y = (p - x) / w;
          d[p * 4 + 3] = 0;
          if (x > 0) push(p - 1);
          if (x + 1 < w) push(p + 1);
          if (y > 0) push(p - w);
          if (y + 1 < h) push(p + w);
        }

        // Soft 1px edge feathering to prevent crisp white/gray halos around bottles
        for (let p = 0; p < w * h; p++) {
          if (vis[p]) continue;
          const x = p % w, y = (p - x) / w;
          const adj = (x > 0 && vis[p - 1]) || (x + 1 < w && vis[p + 1]) || (y > 0 && vis[p - w]) || (y + 1 < h && vis[p + w]);
          if (adj) {
            const i = p * 4, lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
            if (lum > 180) d[i + 3] = Math.round(d[i + 3] * 0.45);
          }
        }

        ctx.putImageData(im, 0, 0);
        const out = c.toDataURL('image/png');
        CUT_CACHE.set(src, out);
        document.querySelectorAll('img[data-cut]').forEach(el => {
          if (el.getAttribute('src') === src) { delete el.dataset.cut; el.src = out; }
        });
      } catch { markUncut(); }
    };
    probe.onerror = markUncut;
    probe.src = src;
  }

  function toast(msg, type = 'info') { const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; $('#toast-region').append(t); setTimeout(() => t.remove(), 3500); }
  const saveCart = () => { localStorage.setItem('velora_cart', JSON.stringify(S.cart)); $('#badge').textContent = S.cart.reduce((a, c) => a + c.qty, 0); };
  function updateAuth() {
    $('#auth').innerHTML = S.user
      ? `<a class="btn btn-secondary btn-sm" href="#/orders">My Orders</a><button type="button" class="btn btn-ghost btn-sm" data-a="logout">Sign out</button>`
      : `<a class="btn btn-secondary btn-sm" href="#/login">Sign In</a>`;
  }

  /* cart helpers */
  function lines() { return S.cart.map(c => { const p = prod(c.pid), v = p && vari(p, c.vid); return p && v ? { ...c, p, v, unit: v.price } : null; }).filter(Boolean); }
  function reconcile() {                                    // keep cart consistent with live stock
    let changed = false;
    S.cart = S.cart.filter(c => { const p = prod(c.pid), v = p && vari(p, c.vid); if (!v || v.stock <= 0) { changed = true; return false; } if (c.qty > v.stock) { c.qty = v.stock; changed = true; } return true; });
    if (changed) { saveCart(); toast('Your cart was adjusted to match available stock.', 'warn'); }
  }
  function add(pid, vid, qty = 1) {
    const p = prod(pid), v = p && vari(p, vid); if (!v) return;
    if (v.stock <= 0) return toast('Sorry, this item is out of stock.', 'err');
    const c = S.cart.find(x => x.pid === pid && x.vid === vid), cur = c ? c.qty : 0, q = R.clampQty(cur + qty, v.stock);
    if (q <= cur) return toast(`Only ${v.stock} available – your cart already has the maximum.`, 'err');
    c ? (c.qty = q) : S.cart.push({ pid, vid, qty: q }); saveCart();
    toast(q < cur + qty ? `Limited to ${v.stock} in stock.` : `${p.name} added to cart.`, q < cur + qty ? 'warn' : 'ok');
  }
  function setQty(key, q) {
    const c = S.cart.find(x => x.pid + '|' + x.vid === key), v = c && vari(prod(c.pid), c.vid); if (!c) return;
    const n = Math.floor(Number(q));
    if (!(n >= 1)) { toast('Quantity must be at least 1.', 'err'); return viewCart(); }
    c.qty = R.clampQty(n, v.stock); if (n > v.stock) toast(`Only ${v.stock} in stock – quantity capped.`, 'warn');
    saveCart(); viewCart();
  }

  /* shared templates */
  const sumHtml = (t, shipLabel = 'Shipping') => `<dl class="sumlist">
    <div><dt>Items</dt><dd>${t.count}</dd></div><div><dt>Subtotal</dt><dd class="num">${R.peso(t.subtotal)}</dd></div>
    ${t.discount ? `<div class="disc"><dt>Promo (${t.pct}% off)</dt><dd class="num">−${R.peso(t.discount)}</dd></div>` : ''}
    <div><dt>${shipLabel}</dt><dd class="num">${t.shipping ? R.peso(t.shipping) : 'FREE'}</dd></div>
    <div class="grand"><dt>Total</dt><dd class="num">${R.peso(t.total)}</dd></div>
    <div class="small"><dt>incl. 12% VAT</dt><dd class="num">${R.peso(t.vat)}</dd></div></dl>`;
  const fld = (id, label, type = 'text', val = '', extra = '') => `<div class="fld"><label for="${id}">${label}</label><input id="${id}" name="${id}" type="${type}" value="${esc(val)}" ${extra} aria-describedby="${id}-e"><p class="err" id="${id}-e" role="alert"></p></div>`;
  function showErrors(form, errs) {
    form.querySelectorAll('.err').forEach(e => (e.textContent = '')); form.querySelectorAll('[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
    Object.entries(errs).forEach(([k, m]) => { const e = $('#' + k + '-e', form), i = $('#' + k, form); if (e) e.textContent = m; if (i) i.setAttribute('aria-invalid', 'true'); });
    const first = form.querySelector('[aria-invalid]'); if (first) first.focus();
  }
  const state = (title, msg, btn) => `<section class="empty"><h1>${title}</h1><p>${msg}</p>${btn || ''}</section>`;
  const loading = () => (main.innerHTML = '<p class="loading" role="status">Loading…</p>');

  /* ---------- Catalog ---------- */
  function filtered() {
    const { q, tier, abv, origin, sub, sort, stock } = S.f, k = q.trim().toLowerCase();
    const tierOk = p => { const m = minPrice(p); return !tier || (tier === 'budget' ? m < 50000 : tier === 'mid' ? m >= 50000 && m < 300000 : m >= 300000); };
    const a = S.products.filter(p => tierOk(p)
      && (!abv || p.cat === (abv === 'zero-proof' ? 'Non-Alcoholic' : 'Alcoholic'))
      && (!origin || p.origin === origin) && (!sub || p.sub === sub) && (!stock || stockOf(p) > 0)
      && (!k || (p.name + ' ' + p.sub + ' ' + p.desc + ' ' + p.origin + ' ' + p.variants.map(v => v.sku).join(' ')).toLowerCase().includes(k)));
    return a.sort(sort === 'price-asc' ? (x, y) => minPrice(x) - minPrice(y) : sort === 'price-desc' ? (x, y) => minPrice(y) - minPrice(x) : sort === 'newest' ? (x, y) => y.added - x.added : (x, y) => x.added - y.added);
  }
  function gridHtml() {
    const a = filtered();
    if (!S.products.length) return state('No drinks available', 'Our catalog is empty right now. Please check back soon.');
    if (!a.length) return state('No matching drinks', 'Try a different keyword or clear the filters.', '<button class="btn" data-a="resetf">Clear filters</button>');
    return `<ul class="grid">${a.map(p => {
      const n = stockOf(p), multi = p.variants.length > 1, v1 = p.variants.find(v => v.stock > 0);
      return `<li class="card"><a href="#/product/${p.id}" class="thumb">${pic(p, 200, 'loading="lazy"')}</a>
        <div class="body"><p class="meta">${esc(p.cat)} · ${esc(p.sub)}</p><h2><a href="#/product/${p.id}">${esc(p.name)}</a></h2>
        <p class="meta"><span class="origin">${p.origin}</span></p>
        <p class="price num">${multi ? 'from ' : ''}${R.peso(minPrice(p))}</p>${badge(n)}
        ${n <= 0 ? '<button class="btn" disabled>Out of stock</button>' : multi ? `<a class="btn ghost" href="#/product/${p.id}">Choose size</a>` : `<button class="btn" data-a="add" data-pid="${p.id}" data-vid="${v1.id}">Add to cart</button>`}</div></li>`;
    }).join('')}</ul>`;
  }
  const isFiltered = () => JSON.stringify(S.f) !== JSON.stringify(DEF);
  function viewCatalogGrid() {                              // refresh results, count, reset button and pills
    const g = $('#catalog-region'); if (!g) return;
    g.innerHTML = gridHtml();
    $('#catalog-count-label').textContent = `Showing ${filtered().length} of ${S.products.length} beverages`;
    $('#clear-filters-btn').hidden = !isFiltered();
    document.querySelectorAll('.pill').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sub === S.f.sub)));
  }
  function viewCatalog() {
    const f = S.f, opt = (v, l, cur) => `<option value="${v}" ${cur === v ? 'selected' : ''}>${l}</option>`;
    const pills = ['', ...new Set(S.products.map(p => p.sub))].map(s => `<button type="button" class="pill" data-a="pill" data-sub="${esc(s)}" aria-pressed="${f.sub === s}">${s ? esc(s) : 'All'}</button>`).join('');
    main.innerHTML = `<section aria-label="Filter and search beverages" class="catalog-toolbar"><div class="toolbar-row">
      <div class="fld"><label for="search-input">Search beverages, tasting notes or SKU</label><input id="search-input" type="search" placeholder="e.g. barako, champagne, VEL-009-1…" autocomplete="off" value="${esc(f.q)}"></div>
      <div class="fld"><label for="tier-filter">Price tier</label><select id="tier-filter">${opt('', 'All price tiers', f.tier)}${opt('budget', 'Budget picks (under ₱500)', f.tier)}${opt('mid', 'Craft selection (₱500 – ₱2,999)', f.tier)}${opt('luxury', 'Luxury reserve (₱3,000+)', f.tier)}</select></div>
      <div class="fld"><label for="alcohol-filter">ABV profile</label><select id="alcohol-filter">${opt('', 'All beverages', f.abv)}${opt('zero-proof', 'Zero-proof (non-alcoholic)', f.abv)}${opt('craft-abv', 'Wine, beer &amp; spirits (18+)', f.abv)}</select></div>
      <div class="fld"><label for="origin-filter">Origin</label><select id="origin-filter">${opt('', 'All origins', f.origin)}${opt('Filipino-made', 'Filipino-made', f.origin)}${opt('International', 'International', f.origin)}</select></div>
      <div class="fld"><label for="sort-select">Sort by</label><select id="sort-select">${opt('featured', 'Featured selections', f.sort)}${opt('price-asc', 'Price: low to high', f.sort)}${opt('price-desc', 'Price: high to low', f.sort)}${opt('newest', 'Newest releases', f.sort)}</select></div>
      <label class="checkbox-row" for="in-stock-checkbox"><input id="in-stock-checkbox" type="checkbox" ${f.stock ? 'checked' : ''}><span>In stock only</span></label></div>
      <div class="category-pills" id="category-pills" role="group" aria-label="Filter by category">${pills}</div></section>
      <div class="catalog-meta"><span id="catalog-count-label" role="status">Loading beverage catalog…</span><button type="button" class="btn btn-ghost btn-sm" id="clear-filters-btn" data-a="resetf" hidden>Reset filters</button></div>
      <div id="catalog-region" aria-live="polite"></div>`;
    viewCatalogGrid();
  }

  /* ---------- Product detail ---------- */
  function viewProduct(id) {
    const p = prod(id); if (!p) return (main.innerHTML = state('Drink not found', 'This product may have been removed.', '<a class="btn" href="#/">Back to shop</a>'));
    const v = vari(p, S.vsel[id]) || p.variants.find(x => x.stock > 0) || p.variants[0]; S.vsel[id] = v.id;
    const inCart = (S.cart.find(c => c.pid === id && c.vid === v.id) || {}).qty || 0;
    main.innerHTML = `<p><a href="#/">← Back to shop</a></p><article class="detail">
      ${pic(p, 400)}
      <div><p class="meta">${esc(p.cat)} · ${esc(p.sub)} · <span class="origin">${p.origin}</span></p><h1>${esc(p.name)}</h1>
      <p class="price big num">${R.peso(v.price)}</p><p>${esc(p.desc)}</p>
      <p class="meta">Net contents: <span class="num">${esc(v.label)}</span> · SKU: <span class="num">${v.sku}</span></p>
      <fieldset class="variants"><legend>${p.variants.length > 1 ? 'Choose size' : 'Size'}</legend>${p.variants.map(x => `<label class="chip ${x.id === v.id ? 'on' : ''} ${x.stock <= 0 ? 'dis' : ''}"><input type="radio" name="var" value="${x.id}" ${x.id === v.id ? 'checked' : ''}> ${esc(x.label)} · <span class="num">${R.peso(x.price)}</span></label>`).join('')}</fieldset>
      <p>${badge(v.stock)} ${v.stock > 0 ? `<span class="meta">${v.stock} remaining${inCart ? ' · ' + inCart + ' in your cart' : ''}</span>` : ''}</p>
      ${p.cat === 'Alcoholic' ? '<p class="note">Alcoholic beverage – 18+ only. Please drink responsibly.</p>' : ''}
      <div class="buy"><div class="fld"><label for="dq">Quantity</label><input id="dq" type="number" min="1" max="${Math.max(v.stock, 1)}" value="1" ${v.stock <= 0 ? 'disabled' : ''}></div>
      <button class="btn" data-a="addd" data-pid="${p.id}" data-vid="${v.id}" ${v.stock <= 0 ? 'disabled' : ''}>${v.stock <= 0 ? 'Out of stock' : 'Add to cart'}</button></div></div></article>`;
  }

  /* ---------- Cart ---------- */
  function viewCart() {
    reconcile(); const L = lines();
    if (!L.length) return (main.innerHTML = state('Your cart is empty', 'Discover something to sip on.', '<a class="btn" href="#/">Browse drinks</a>'));
    const t = R.price(L, 'standard', S.promo);
    main.innerHTML = `<h1>Your cart</h1><div class="split"><ul class="lines">${L.map(l => { const k = l.pid + '|' + l.vid; return `<li class="line">${pic(l.p, 72)}
      <div><a href="#/product/${l.pid}"><strong>${esc(l.p.name)}</strong></a><p class="meta">${esc(l.v.label)} · <span class="num">${R.peso(l.unit)}</span> each</p>
      <div class="qty" role="group" aria-label="Quantity for ${esc(l.p.name)}"><button class="sq" data-a="dec" data-k="${k}" aria-label="Decrease quantity">−</button>
      <input type="number" class="qin" data-k="${k}" min="1" max="${l.v.stock}" value="${l.qty}" aria-label="Quantity"><button class="sq" data-a="inc" data-k="${k}" aria-label="Increase quantity" ${l.qty >= l.v.stock ? 'disabled' : ''}>+</button>
      <button class="link danger" data-a="rm" data-k="${k}">Remove</button></div>${l.qty >= l.v.stock ? `<p class="meta warn">Maximum available (${l.v.stock}) reached.</p>` : ''}</div>
      <p class="num lt">${R.peso(l.unit * l.qty)}</p></li>`; }).join('')}</ul>
      <aside class="sum"><h2>Summary</h2>${sumHtml(t, 'Shipping (standard)')}
      <form id="promo" class="promo"><label for="pc">Promo code</label><div><input id="pc" value="${esc(S.promo)}" placeholder="VELORA10"><button class="btn ghost">Apply</button></div>
      <p class="meta ${t.promoValid ? '' : 'warn'}" role="status">${t.promoValid ? (t.pct ? 'Promo applied.' : '') : 'That code isn’t valid.'}</p></form>
      <p class="meta">Free standard shipping on orders of ${R.peso(R.FREE_SHIP_MIN)}+.</p>
      <a class="btn wide" href="#/checkout">Checkout</a><button class="link danger" data-a="clear">Clear cart</button></aside></div>`;
  }

  /* ---------- Checkout ---------- */
  function checkoutSum() {
    const L = lines(), t = R.price(L, S.delivery, S.promo);
    return `<h2>Order summary</h2><ul class="mini">${L.map(l => `<li><span>${esc(l.p.name)} <span class="meta">(${esc(l.v.label)}) × ${l.qty}</span></span><span class="num">${R.peso(l.unit * l.qty)}</span></li>`).join('')}</ul>${sumHtml(t, R.SHIP[S.delivery].label)}`;
  }
  function viewCheckout() {
    if (!S.user) { sessionStorage.setItem('velora_next', '#/checkout'); toast('Please sign in to check out.', 'warn'); return (location.hash = '#/login'); }
    reconcile(); const L = lines(); if (!L.length) return (location.hash = '#/cart');
    const s = S.user.shipping || {}, alc = L.some(l => l.p.cat === 'Alcoholic');
    main.innerHTML = `<h1>Checkout</h1><div class="split"><form id="co" novalidate><h2>Shipping details</h2>
      ${fld('fullName', 'Recipient name', 'text', s.fullName || S.user.name, 'autocomplete="name"')}${fld('email', 'Email', 'email', s.email || S.user.email, 'autocomplete="email"')}${fld('phone', 'Mobile number', 'tel', s.phone || '', 'autocomplete="tel" placeholder="09171234567"')}
      ${fld('address', 'Street address', 'text', s.address || '', 'autocomplete="street-address"')}<div class="row">${fld('city', 'City', 'text', s.city || '')}${fld('province', 'Province', 'text', s.province || '')}${fld('postal', 'Postal code', 'text', s.postal || '', 'inputmode="numeric" maxlength="4"')}</div>
      <fieldset><legend>Delivery method</legend>${Object.entries(R.SHIP).map(([k, v]) => `<label class="opt"><input type="radio" name="delivery" value="${k}" ${S.delivery === k ? 'checked' : ''}> ${v.label} <span class="num">${v.fee ? R.peso(v.fee) : 'Free'}</span></label>`).join('')}</fieldset>
      <fieldset><legend>Payment (simulated)</legend>${Object.entries(R.PAYMENTS).map(([k, v], i) => `<label class="opt"><input type="radio" name="payment" value="${k}" ${i === 0 ? 'checked' : ''}> ${v}</label>`).join('')}<p class="meta">No real payment is taken. GCash, Maya and card orders are marked paid; COD stays pending.</p></fieldset>
      ${alc ? `<div class="fld"><label class="opt"><input type="checkbox" id="ageOk"> I confirm I am 18 years old or above.</label><p class="err" id="ageOk-e" role="alert"></p></div>` : ''}
      <label class="opt"><input type="checkbox" id="save" checked> Save these details for next time</label>
      <p class="err" id="form-e" role="alert"></p><button class="btn wide" id="place">Place order</button></form>
      <aside class="sum" id="cosum">${checkoutSum()}</aside></div>`;
  }
  async function submitOrder(form) {
    const btn = $('#place'), g = id => (form.elements[id] || {}).value || '';
    const customer = Object.fromEntries(['fullName', 'email', 'phone', 'address', 'city', 'province', 'postal'].map(k => [k, g(k)]));
    customer.ageOk = !!($('#ageOk') && $('#ageOk').checked);
    const items = S.cart.map(c => ({ ...c })), needAge = lines().some(l => l.p.cat === 'Alcoholic');
    const e = R.validateCustomer(customer, needAge); showErrors(form, e); $('#form-e').textContent = '';
    if (Object.keys(e).length) return;
    btn.disabled = true; btn.textContent = 'Placing order…';             // double-submit guard
    try {
      const o = await A.placeOrder({ items, customer, delivery: form.elements.delivery.value, payment: form.elements.payment.value, promo: S.promo, saveDetails: $('#save').checked });
      S.cart = []; S.promo = ''; saveCart(); S.user = await A.me(); S.products = await A.getProducts(); location.hash = '#/confirmation/' + o.id;
    } catch (err) {
      if (err.fields) showErrors(form, err.fields);
      $('#form-e').textContent = err.code === 'STOCK' || err.code === 'ITEM' ? err.message : err.code === 'AUTH' ? 'Your session expired. Please sign in again.' : err.fields ? err.message : 'We couldn’t place your order. Please try again.';
      if (err.code === 'STOCK' || err.code === 'ITEM') S.products = await A.getProducts();
      btn.disabled = false; btn.textContent = 'Place order';
    }
  }

  /* ---------- Orders ---------- */
  const orderRows = o => o.items.map(i => `<tr><td>${esc(i.title)}<br><span class="meta">${esc(i.variant)} · ${esc(i.sku)}</span></td><td class="num">${R.peso(i.unit)}</td><td class="num">${i.qty}</td><td class="num">${R.peso(i.unit * i.qty)}</td></tr>`).join('');
  function orderDetail(o, confirm) {
    return `${confirm ? `<section class="ok"><h1>Thank you! Order placed 🎉</h1><p>Your order reference is <strong class="num">${o.id}</strong></p></section>` : `<p><a href="#/orders">← All orders</a></p><h1>Order <span class="num">${o.id}</span></h1>`}

    <p>${statusTag(o.status)} <span class="meta">${date(o.createdAt)} · ${R.PAYMENTS[o.payment]}</span></p>

    <div class="tw"><table><thead><tr><th>Item</th><th>Unit</th><th>Qty</th><th>Line total</th></tr></thead><tbody>${orderRows(o)}</tbody></table></div>

    <div class="split"><div><h2>Ship to</h2><p>${esc(o.customer.fullName)}<br>${esc(o.customer.address)}, ${esc(o.customer.city)}, ${esc(o.customer.province)} ${esc(o.customer.postal)}<br>${esc(o.customer.phone)}<br><span class="meta">${R.SHIP[o.delivery].label}</span></p></div>

    <aside class="sum">${sumHtml(o.totals, 'Shipping')}</aside></div>

    ${['Pending', 'Paid/Processing'].includes(o.status) ? `<button class="btn ghost danger" data-a="cancel" data-id="${o.id}">Cancel order</button>` : ''} ${confirm ? '<a class="btn" href="#/">Continue shopping</a>' : ''}`;
  }

  /* ---------- Auth ---------- */
  function viewAuth(reg) {
    main.innerHTML = `<section class="authbox"><h1>${reg ? 'Create your account' : 'Welcome back'}</h1><form id="${reg ? 'reg' : 'log'}" novalidate>
      ${reg ? fld('name', 'Full name', 'text', '', 'autocomplete="name"') : ''}${fld('email', 'Email', 'email', '', 'autocomplete="email"')}${fld('password', 'Password', 'password', '', `autocomplete="${reg ? 'new' : 'current'}-password"`)}${reg ? fld('confirm', 'Confirm password', 'password', '', 'autocomplete="new-password"') : ''}
      <p class="err" id="form-e" role="alert"></p><button class="btn wide" id="go">${reg ? 'Sign up' : 'Sign in'}</button></form>
      <p>${reg ? 'Already have an account? <a href="#/login">Sign in</a>' : 'New to Velora? <a href="#/register">Create an account</a>'}</p></section>`;
  }
  async function submitAuth(form, reg) {
    const d = Object.fromEntries(new FormData(form)), e = R.validateAccount(d, reg); showErrors(form, e); $('#form-e').textContent = '';
    if (Object.keys(e).length) return;
    const btn = $('#go'); btn.disabled = true;
    try {
      S.user = await (reg ? A.register(d) : A.login(d)); updateAuth(); toast(`Welcome, ${S.user.name.split(' ')[0]}!`, 'ok');
      const next = sessionStorage.getItem('velora_next') || '#/'; sessionStorage.removeItem('velora_next'); location.hash = next;
    } catch (err) { if (err.fields) showErrors(form, err.fields); else $('#form-e').textContent = err.message; btn.disabled = false; }
  }

  /* ---------- Router ---------- */
  async function route() {
    const [, a, b] = (location.hash.slice(1) || '/').split('/'); window.scrollTo(0, 0); $('#hero').hidden = !!a;
    try {
      if (!a) return viewCatalog();
      if (a === 'product') return viewProduct(b);
      if (a === 'cart') return viewCart();
      if (a === 'checkout') return viewCheckout();
      if (a === 'login') return viewAuth(false);
      if (a === 'register') return viewAuth(true);
      if (['orders', 'confirmation'].includes(a)) {
        if (!S.user) { sessionStorage.setItem('velora_next', location.hash); return (location.hash = '#/login'); }
        loading();
        if (b) { const o = await A.getOrder(b); return (main.innerHTML = orderDetail(o, a === 'confirmation')); }
        const os = await A.listOrders();
        return (main.innerHTML = `<h1>Your orders</h1>${os.length ? `<ul class="orders">${os.map(o => `<li class="ordercard"><a href="#/orders/${o.id}"><strong class="num">${o.id}</strong></a> ${statusTag(o.status)}<p class="meta">${date(o.createdAt)} · ${o.items.reduce((s, i) => s + i.qty, 0)} item(s)</p><p class="num lt">${R.peso(o.totals.total)}</p></li>`).join('')}</ul>` : state('No orders yet', 'When you place an order, it will show up here.', '<a class="btn" href="#/">Start shopping</a>')}`);
      }
      main.innerHTML = state('Page not found', 'That page doesn’t exist.', '<a class="btn" href="#/">Go to shop</a>');
    } catch (err) {
      if (err.code === 'AUTH') { S.user = null; updateAuth(); return (location.hash = '#/login'); }
      main.innerHTML = state('Something went wrong', esc(err.message || 'Please check your connection and try again.'), '<button class="btn" data-a="retry">Try again</button>');
    }
  }

  /* ---------- Theme & hero ---------- */
  function setTheme(t, persist = true) {
    document.documentElement.setAttribute('data-theme', t);
    if (persist) { try { localStorage.setItem('velora_theme', t); } catch (e) { /* storage unavailable */ } }
    const b = $('#theme-toggle-btn'); b.textContent = t === 'dark' ? 'Light Mode' : 'Dark Mode'; b.setAttribute('aria-pressed', String(t === 'dark'));
  }
  function fillHero() {
    const prices = S.products.flatMap(p => p.variants.map(v => v.price)); if (!prices.length) return;
    const f = c => R.peso(c).replace(/\.00$/, '');
    $('#hero-range').textContent = `${f(Math.min(...prices))} – ${f(Math.max(...prices))}`;
    $('#ribbon-free').textContent = R.peso(R.FREE_SHIP_MIN) + '+';
    const hp = $('#hero-photo');
    if (hp && !hp.getAttribute('src')) {
      hp.dataset.fb = heroArt();
      hp.referrerPolicy = 'no-referrer';
      hp.src = HERO_IMG;
    }
  }
  function heroArt() {                                      // stand-in lineup of the real catalog if hero photo is unavailable
    const picks = [...new Map(S.products.map(p => [p.sub, p])).values()].slice(0, 7);
    const H = [1.5, 1.8, 1.6, 1.95, 1.7, 1.85, 1.55], gap = 640 / (picks.length + 1);
    const bottles = picks.map((p, i) => {
      const s = H[i % H.length], x = gap * (i + 1) - 36 * s, y = 400 - 152 * s;
      return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${s})"><g transform="translate(-64,-26)"><path d="M88 26h24v36c0 10 24 20 24 48v62a8 8 0 0 1-8 8H72a8 8 0 0 1-8-8v-62c0-28 24-38 24-48z" fill="${p.color}"/><rect x="70" y="112" width="60" height="46" rx="3" fill="#0d0b08" opacity=".6"/><rect x="70" y="112" width="60" height="46" rx="3" fill="none" stroke="#c9a24b" stroke-width="1.5"/><rect x="86" y="18" width="28" height="12" rx="2" fill="#c9a24b"/></g></g>`;
    }).join('');
    return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480"><defs><radialGradient id="g" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#3a2a10"/><stop offset="1" stop-color="#0b0907"/></radialGradient></defs><rect width="640" height="480" fill="url(#g)"/><rect y="400" width="640" height="80" fill="#17130d"/><rect y="398" width="640" height="3" fill="#c9a24b"/>${bottles}</svg>`);
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, k = b.dataset.k;
    const cur = () => S.cart.find(c => c.pid + '|' + c.vid === k);
    if (a === 'add') { add(b.dataset.pid, b.dataset.vid); if (!location.hash.includes('product')) viewCatalogGrid(); }
    else if (a === 'addd') { const n = Math.floor(Number($('#dq').value)); if (!(n >= 1)) return toast('Enter a quantity of 1 or more.', 'err'); add(b.dataset.pid, b.dataset.vid, n); viewProduct(b.dataset.pid); }
    else if (a === 'inc') setQty(k, cur().qty + 1);
    else if (a === 'dec') cur().qty <= 1 ? toast('Use Remove to delete this item.', 'info') : setQty(k, cur().qty - 1);
    else if (a === 'rm') { if (confirm('Remove this item from your cart?')) { S.cart = S.cart.filter(c => c.pid + '|' + c.vid !== k); saveCart(); viewCart(); } }
    else if (a === 'clear') { if (confirm('Clear your entire cart?')) { S.cart = []; saveCart(); viewCart(); } }
    else if (a === 'resetf') { S.f = { ...DEF }; viewCatalog(); }
    else if (a === 'pill') { S.f.sub = b.dataset.sub; viewCatalogGrid(); }
    else if (a === 'tier') { S.f = { ...DEF, tier: b.dataset.tier }; if ((location.hash.slice(1) || '/') === '/') viewCatalog(); else location.hash = '#/'; setTimeout(() => main.scrollIntoView({ behavior: 'smooth' }), 80); }
    else if (a === 'ribbon') { document.documentElement.classList.add('no-ribbon'); try { sessionStorage.setItem('velora_ribbon', '0'); } catch (e) { /* ignore */ } }
    else if (a === 'theme') setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    else if (a === 'retry') init();
    else if (a === 'logout') { await A.logout(); S.user = null; updateAuth(); toast('Signed out.'); location.hash = '#/'; }
    else if (a === 'cancel') {
      if (!confirm('Cancel this order? Items will be returned to stock.')) return; b.disabled = true;
      try { await A.cancelOrder(b.dataset.id); S.products = await A.getProducts(); toast('Order cancelled.', 'ok'); route(); } catch (err) { toast(err.message, 'err'); b.disabled = false; }
    }
  });
  document.addEventListener('input', e => {
    if (e.target.matches('#search-input')) { S.f.q = e.target.value; viewCatalogGrid(); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (FMAP[t.id]) { S.f[FMAP[t.id]] = t.type === 'checkbox' ? t.checked : t.value; viewCatalogGrid(); }
    else if (t.name === 'var') { S.vsel[location.hash.split('/')[2]] = t.value; viewProduct(location.hash.split('/')[2]); }
    else if (t.matches('.qin')) setQty(t.dataset.k, t.value);
    else if (t.name === 'delivery') { S.delivery = t.value; $('#cosum').innerHTML = checkoutSum(); }
  });
  document.addEventListener('submit', e => {
    e.preventDefault(); const f = e.target;
    if (f.id === 'promo') { S.promo = $('#pc').value.trim(); viewCart(); }
    else if (f.id === 'co') submitOrder(f);
    else if (f.id === 'reg') submitAuth(f, true);
    else if (f.id === 'log') submitAuth(f, false);
  });
  window.addEventListener('hashchange', route);
  document.addEventListener('load', e => {
    const i = e.target;
    if (i.tagName === 'IMG' && i.dataset.cut) stripEdgeBg(i);
  }, true);
  document.addEventListener('error', e => {
    const i = e.target;
    if (i.tagName === 'IMG' && i.dataset.fb) {
      const fb = i.dataset.fb;
      delete i.dataset.fb;
      delete i.dataset.cut;
      delete i.dataset.uncut;
      i.classList.add('is-fb');
      i.src = fb;
    }
  }, true);

  async function init() {
    loading(); saveCart();
    try { [S.products, S.user] = await Promise.all([A.getProducts(), A.me()]); } catch { main.innerHTML = state('Can’t load the shop', 'Please check your connection and try again.', '<button class="btn" data-a="retry">Try again</button>'); return; }
    updateAuth(); fillHero(); route();
  }
  setTheme(document.documentElement.dataset.theme || 'dark', false);
  init();
})();