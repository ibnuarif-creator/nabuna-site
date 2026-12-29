/* =====================================================================
   main.js — KHUSUS LAYOUT INI. Saat layout website baru berbeda, yang
   ditulis ulang cukup fungsi template (productCard, promoCard, …) dan
   pemanggilan widget di init(). Data & widget sudah disediakan oleh
   `Site` (js/site.js) dan `UI` (js/ui.js).

   Hook HTML yang diisi file ini:
     [data-products="all|featured|other"]   grid menu
     [data-promo-section] + [data-promos]    section promo (disembunyikan bila kosong)
     [data-slideshow]                        slideshow foto dari slider.json
     img[data-setting="hero_image"]          foto dari settings.json
   ===================================================================== */

const { escapeHtml, paragraphs, formatPrice, orderLinks, waLink } = Site;

/* ---------------- Templates ---------------- */

function orderButtons(product, style) {
  return orderLinks(product, `Halo Nabuna, saya mau pesan ${product.name}. Apakah stoknya masih ada?`)
    .map((link) => `
      <a class="btn ${style}" href="${escapeHtml(link.url)}" target="_blank" rel="noopener"
         aria-label="Pesan ${escapeHtml(product.name)} via ${escapeHtml(link.label)}">Pesan via ${escapeHtml(link.label)}</a>`)
    .join("");
}

function photo(product) {
  return `<img src="${escapeHtml(product.image || Site.NO_PHOTO)}" alt="Sosis ${escapeHtml(product.name)}" loading="lazy"
             onerror="this.onerror=null;this.src='${Site.NO_PHOTO}'">`;
}

/** Best sellers get the full-width yellow spotlight. */
function spotlight(product) {
  const price = formatPrice(product.price);
  return `
    <article class="spotlight">
      <div class="spotlight-photo">${photo(product)}</div>
      <div class="spotlight-body">
        <h2>${escapeHtml(product.name)} adalah varian best seller</h2>
        <p>${escapeHtml(product.desc)}</p>
        <p class="spotlight-price">${price ? escapeHtml(price) : "Hubungi Kami"}</p>
        <div class="btn-row">${orderButtons(product, "btn--dark")}</div>
      </div>
    </article>`;
}

function productCard(product) {
  const price = formatPrice(product.price);
  return `
    <article class="product-card">
      <div class="product-photo">${photo(product)}</div>
      <div class="product-head">
        <h3>${escapeHtml(product.name)}</h3>
        <span class="price">${price ? escapeHtml(price) : "Hubungi Kami"}</span>
      </div>
      <p>${escapeHtml(product.desc)}</p>
      <div class="btn-row">${orderButtons(product, "btn--primary")}</div>
    </article>`;
}

function promoCard(promo) {
  return `
    <article class="promo-card">
      <div>
        <h2>${escapeHtml(promo.title)}</h2>
        ${paragraphs(promo.desc)}
        <a class="btn btn--accent" href="${escapeHtml(waLink(`Halo Nabuna, saya mau tanya promo "${promo.title}"`))}"
           target="_blank" rel="noopener">Tanya promo ini</a>
      </div>
      <img src="${escapeHtml(promo.image)}" alt="${escapeHtml(promo.title)}" loading="lazy">
    </article>`;
}

const MENU_ERROR_HTML = `
  <p class="grid-message">Daftar varian belum bisa dimuat. Tanyakan varian dan harga lewat
    <a data-wa="Halo ${escapeHtml(SITE.name)}, saya mau tanya varian dan harga">WhatsApp</a>.</p>`;
const MENU_EMPTY_HTML = `<p class="grid-message">Varian segera hadir.</p>`;

/* ---------------- Renderers (pola tetap, jarang perlu diubah) ---------------- */

/** One bad item must never blank the whole grid: render each card on its own. */
function safeCards(list, template) {
  return list.map((item) => {
    try {
      return template(item);
    } catch (err) {
      console.error(`[${SITE.name}] Gagal menampilkan item:`, item, err);
      return "";
    }
  }).join("");
}

function renderProducts(products) {
  const grids = Array.from(document.querySelectorAll("[data-products]"));
  // Safety net: a layout with only a "featured" grid would silently hide every
  // non-featured menu. Without an "all"/"other" grid, "featured" shows everything.
  const hasCatchAll = grids.some((g) => ["all", "other", ""].includes(g.dataset.products || ""));

  grids.forEach((grid) => {
    if (products === null) {
      // One error message is enough; the spotlight just disappears.
      if (grid.dataset.products === "featured" && hasCatchAll) {
        const wrap = grid.closest("[data-products-block]");
        if (wrap) wrap.hidden = true;
        return;
      }
      grid.innerHTML = MENU_ERROR_HTML;
      Site.bindStatic(grid);
      return;
    }
    let mode = grid.dataset.products || "all";
    if (mode === "featured" && !hasCatchAll) {
      console.warn(`[${SITE.name}] Tidak ada grid data-products="other"/"all"; grid unggulan menampilkan semua menu.`);
      mode = "all";
    }
    const list = products.filter((p) =>
      mode === "featured" ? p.featured === true : mode === "other" ? p.featured !== true : true);

    // A grid wrapped in [data-products-block] hides the whole block (heading included)
    // when it has nothing to show; an unwrapped grid shows a message instead.
    const block = grid.closest("[data-products-block]");
    if (block) block.hidden = list.length === 0;

    grid.innerHTML = list.length ? safeCards(list, mode === "featured" ? spotlight : productCard) : block ? "" : MENU_EMPTY_HTML;
  });
}

function renderPromos(promos) {
  const section = document.querySelector("[data-promo-section]");
  const list = document.querySelector("[data-promos]");
  if (!section || !list) return;
  section.hidden = promos.length === 0;
  list.innerHTML = safeCards(promos, promoCard);
}

/** Replace the default <img>s in [data-slideshow] with the admin's photos. */
function renderSlider(slides) {
  const root = document.querySelector("[data-slideshow]");
  if (!root) return;
  if (slides.length) {
    const alt = root.dataset.alt || `Foto ${SITE.name}`;
    root.querySelectorAll(":scope > img").forEach((img) => img.remove());
    const anchor = root.querySelector("[data-slideshow-dots]");
    slides.forEach((s) => {
      const img = document.createElement("img");
      img.src = s.image;
      img.alt = alt;
      img.loading = "lazy";
      root.insertBefore(img, anchor);
    });
  }
  UI.slideshow(root);
}

/** Cheapest price in the "other" grid heading, so it follows edits made in the portal. */
function renderMinPrice(products) {
  const el = document.querySelector("[data-min-price]");
  const prices = (products || []).filter((p) => p.featured !== true && Number(p.price) > 0).map((p) => Number(p.price));
  if (el && prices.length) el.textContent = formatPrice(Math.min(...prices));
}

/* ---------------- Penyusun pesanan ---------------- */

function setupOrder(products) {
  const root = document.querySelector("[data-order]");
  // Without products the section still works: the static WhatsApp message stays.
  if (!root || !products || !products.length) return;
  const list = root.querySelector("[data-order-list]");
  const address = root.querySelector("[data-order-address]");
  const preview = document.querySelector("[data-order-preview]");
  const total = document.querySelector("[data-order-total]");
  const send = document.querySelector("[data-order-send]");
  const emptyMessage = send.dataset.wa;
  const qty = products.map(() => 0);
  const MAX_QTY = 99;

  list.innerHTML = products.map((p, i) => `
    <li>
      <span class="order-name">${escapeHtml(p.name)}<small>${escapeHtml(formatPrice(p.price) || "Tanya harga")}</small></span>
      <span class="stepper" role="group" aria-label="Jumlah pack ${escapeHtml(p.name)}">
        <button type="button" data-i="${i}" data-step="-1" aria-label="Kurangi ${escapeHtml(p.name)}">−</button>
        <output aria-live="polite">0</output>
        <button type="button" data-i="${i}" data-step="1" aria-label="Tambah ${escapeHtml(p.name)}">+</button>
      </span>
    </li>`).join("");

  function update() {
    const picked = products.map((p, i) => ({ p, n: qty[i] })).filter((x) => x.n > 0);
    const where = address.value.trim();
    let message = emptyMessage;
    if (picked.length) {
      message = ["Halo Nabuna, saya mau pesan:"]
        .concat(picked.map((x) => `${x.p.name}, ${x.n} pack`))
        .concat((where ? `Alamat saya di ${where}. ` : "") + "Apakah stoknya masih ada?")
        .join("\n");
    } else if (where) {
      message = `Halo Nabuna, saya mau pesan sosis. Alamat saya di ${where}. Apakah stoknya masih ada?`;
    }
    preview.textContent = message;
    send.href = waLink(message);

    const sum = picked.reduce((acc, x) => acc + (Number(x.p.price) || 0) * x.n, 0);
    const unpriced = picked.some((x) => !formatPrice(x.p.price));
    total.hidden = sum === 0;
    total.textContent = sum ? `Total ${formatPrice(sum)}, belum termasuk ongkir${unpriced ? " dan varian tanpa harga" : ""}` : "";

    list.querySelectorAll("li").forEach((li, i) => {
      li.querySelector("output").textContent = qty[i];
      li.classList.toggle("is-picked", qty[i] > 0);
      li.querySelector('[data-step="-1"]').disabled = qty[i] === 0;
    });
  }

  list.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-step]");
    if (!btn) return;
    const i = Number(btn.dataset.i);
    qty[i] = Math.min(MAX_QTY, Math.max(0, qty[i] + Number(btn.dataset.step)));
    update();
    // A disabled button drops keyboard focus; hand it to the plus button.
    if (btn.disabled) btn.parentElement.querySelector('[data-step="1"]').focus();
  });
  address.addEventListener("input", update);
  root.hidden = false;
  update();
}

/** The floating button would cover the order form, which has its own WhatsApp button. */
function setupFloat() {
  const btn = document.querySelector("[data-wa-float]");
  const order = document.getElementById("pesan");
  if (!btn) return;
  btn.innerHTML = Site.icon("whatsapp");
  if (!order || !("IntersectionObserver" in window)) return;
  new IntersectionObserver(([entry]) => {
    btn.classList.toggle("is-away", entry.isIntersecting || entry.boundingClientRect.top < 0);
  }).observe(order);
}

/* ---------------- Init ---------------- */

async function init() {
  Site.bindStatic();
  UI.nav();
  UI.headerScrolled();
  setupFloat();

  const [settings, products, promos, slides] = await Promise.all([
    Site.getSettings(), Site.getProducts(), Site.getPromos(), Site.getSlider(),
  ]);
  Site.applySettings(settings);
  renderProducts(products);
  renderMinPrice(products);
  setupOrder(products);
  renderPromos(promos);
  renderSlider(slides);

  // These depend on the rendered content, so they run last.
  UI.reveal();
  UI.scrollSpy();
}

init();
