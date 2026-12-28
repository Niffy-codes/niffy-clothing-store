/**
 * NIFFY Frontend Application — Stages 1–3
 * - USD Currency Formatting
 * - Hero Carousel & Mobile Nav
 * - Dynamic Category Cards & Product Catalog Rendering
 * - Product Quick-View Modal (color + size selection)
 * - Slide-Over Shopping Bag Drawer (localStorage persistence)
 * - Live Search Overlay & Toast Notifications
 */

const HERO_SLIDES = [
  {
    bgWord: 'NEW ARRIVAL',
    eyebrow: 'DROP 01 — STUDIO COLLECTION',
    title: 'Elevate Your Form.\nWear Your Way.',
    productName: 'Mono-Axis Graphic Tee',
    image: 'assets/images/hero-graphic-tee.webp',
    alt: 'NIFFY Mono-Axis Oversized Graphic Tee',
    status: 'Available Now',
    price: 42,
    filter: 'graphic',
  },
  {
    bgWord: 'HEAVYWEIGHT',
    eyebrow: 'ESSENTIAL FLEECE — 480 GSM',
    title: 'Boxy Silhouette.\nEveryday Comfort.',
    productName: 'Sand Boxy Fleece Hoodie',
    image: 'assets/images/hoodie-sand.webp',
    alt: 'NIFFY Sand Heavyweight Boxy Hoodie',
    status: 'Limited Restock',
    price: 78,
    filter: 'hoodies',
  },
  {
    bgWord: 'TAILORED',
    eyebrow: 'MODERN KNITWEAR & BOTTOMS',
    title: 'Refined Casual.\nBuilt to Move.',
    productName: 'Open-Collar Ivory Knit Polo',
    image: 'assets/images/polo-ivory.webp',
    alt: 'NIFFY Ivory Open-Collar Knit Polo',
    status: 'New Season',
    price: 54,
    filter: 'polo',
  },
];

const FREE_SHIPPING_THRESHOLD = 120;

const state = {
  activeCategory: 'all',
  sortBy: 'featured',
  cart: JSON.parse(localStorage.getItem('niffy_cart') || '[]'),
  modalProduct: null,
  modalSize: 'M',
  modalColor: '',
};

let catalogProducts = [];
let catalogCategories = [];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeCategoryImageUrl(rawUrl) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^data:image\//i.test(value)) return value;
  if (/^(assets\/|\.?\/)/i.test(value) && !/^\/\//.test(value)) return value;
  return '';
}

function getCategoryProductCount(slug) {
  const target = String(slug || '').trim().toLowerCase();
  if (!target) return 0;
  return catalogProducts.filter(
    (product) => String(product.category || '').trim().toLowerCase() === target
  ).length;
}

function syncProductCategoryLabels() {
  const categoryMap = new Map();
  catalogCategories.forEach((cat) => {
    const key = String(cat.slug || cat.id || '').trim().toLowerCase();
    const label = cat.title || cat.name || '';
    if (key && label) categoryMap.set(key, label);
  });

  catalogProducts.forEach((product) => {
    const key = String(product.category || '').trim().toLowerCase();
    const matchedLabel = categoryMap.get(key);
    if (!matchedLabel) return;
    product.categoryLabel = matchedLabel;
    if (product._fromSupabase) {
      product.fit = matchedLabel;
    }
  });
}

/**
 * Formats a numeric price as USD (e.g., 42 -> "$42.00").
 */
function formatUSD(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initHeroCarousel();
  showCatalogLoading();
  initCatalogControls();
  initModal();
  initCartDrawer();
  initSearchOverlay();
  initFooterInteractions();
  renderCart();
  loadProducts();
});

function showCatalogLoading() {
  const grid = document.getElementById('categories-grid');
  if (grid) grid.innerHTML = '<p class="catalog-loading">Loading categories...</p>';
  const productGrid = document.getElementById('product-grid') || document.getElementById('products-grid');
  if (productGrid) productGrid.innerHTML = '<p class="catalog-loading">Loading products...</p>';
}

async function loadProducts() {
  const fallbackProducts = typeof PRODUCTS !== 'undefined' ? PRODUCTS : [];
  const fallbackCategories = typeof CATEGORIES !== 'undefined' ? CATEGORIES : [];

  const [dbProducts, dbCategories] = await Promise.all([
    typeof fetchProductsFromSupabase === 'function'
      ? fetchProductsFromSupabase()
      : Promise.resolve(null),
    typeof fetchCategoriesFromSupabase === 'function'
      ? fetchCategoriesFromSupabase()
      : Promise.resolve(null),
  ]);

  catalogProducts = dbProducts && dbProducts.length > 0 ? dbProducts : [...fallbackProducts];
  catalogCategories =
    dbCategories && dbCategories.length > 0 ? dbCategories : [...fallbackCategories];

  syncProductCategoryLabels();
  syncHeroPrices();
  renderCategories();
  renderProducts();

  const searchOverlay = document.getElementById('search-overlay');
  const searchInput = document.getElementById('search-input');
  if (searchOverlay?.classList.contains('open') && searchInput) {
    renderSearchResults(searchInput.value);
  }
}

function syncHeroPrices() {
  const findPriceByName = (name) => {
    const target = (name || '').trim().toLowerCase();
    if (!target) return null;
    const match = catalogProducts.find((p) => p.name.trim().toLowerCase() === target);
    return match && Number.isFinite(match.price) ? match.price : null;
  };

  HERO_SLIDES.forEach((slide) => {
    const price = findPriceByName(slide.productName);
    if (price !== null) {
      slide.price = price;
    }
  });

  // Update every rendered hero slide in the DOM, including infinite-loop clones
  document.querySelectorAll('#hero-track .hero-slide').forEach((slideEl) => {
    const nameEl = slideEl.querySelector('.hero-product-name');
    const priceEl = slideEl.querySelector('.hero-price');
    if (!nameEl || !priceEl) return;

    const price = findPriceByName(nameEl.textContent);
    if (price !== null) {
      priceEl.textContent = formatUSD(price);
    }
  });
}

/* =========================================================
   MOBILE NAVIGATION
   ========================================================= */
function initMobileNav() {
  const openBtn = document.getElementById('open-mobile-menu-btn');
  const closeBtn = document.getElementById('close-mobile-menu-btn');
  const drawer = document.getElementById('mobile-nav-drawer');

  if (!openBtn || !closeBtn || !drawer) return;

  const setOpen = (isOpen) => {
    drawer.classList.toggle('open', isOpen);
    drawer.setAttribute('aria-hidden', String(!isOpen));
    openBtn.setAttribute('aria-expanded', String(isOpen));
    document.body.style.overflow = isOpen ? 'hidden' : '';
  };

  openBtn.addEventListener('click', () => setOpen(true));
  closeBtn.addEventListener('click', () => setOpen(false));

  drawer.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });
}

/* =========================================================
   HERO CAROUSEL
   ========================================================= */
function createHeroSlideMarkup(slide, index, isClone = false) {
  const HeadingTag = !isClone && index === 0 ? 'h1' : 'h2';
  const titleHtml = slide.title.replace(/\n/g, '<br />');
  const hiddenAttrs = isClone ? 'aria-hidden="true" data-clone="true"' : `data-slide-index="${index}" aria-hidden="${index !== 0}"`;
  const ctaTabIndex = !isClone && index === 0 ? '0' : '-1';

  return `
    <article class="hero-slide" ${hiddenAttrs}>
      <div class="hero-bg-word" aria-hidden="true">${slide.bgWord}</div>

      <div class="hero-top-row">
        <div class="hero-copy">
          <span class="hero-eyebrow">${slide.eyebrow}</span>
          <${HeadingTag} class="hero-title">${titleHtml}</${HeadingTag}>
        </div>
      </div>

      <div class="hero-media">
        <img
          src="${slide.image}"
          alt="${slide.alt}"
          class="hero-image"
          width="800"
          height="800"
          decoding="async"
          ${!isClone && index === 0 ? 'fetchpriority="high"' : ''}
          onerror="this.onerror=null;if(this.src.endsWith('.webp'))this.src=this.src.slice(0,-5)+'.jpg'"
          draggable="false"
        />
      </div>

      <div class="hero-bottom-row">
        <div class="hero-price-meta">
          <span class="hero-status">${slide.status}</span>
          <span class="hero-product-name">${slide.productName}</span>
          <span class="hero-price">${formatUSD(slide.price)}</span>
        </div>

        <a
          href="#catalog"
          class="hero-cta"
          data-filter="${slide.filter}"
          aria-label="Shop Now — ${slide.productName}"
          tabindex="${ctaTabIndex}"
          draggable="false"
        >
          <span>Shop Now</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="7" y1="17" x2="17" y2="7" />
            <polyline points="7 7 17 7 17 17" />
          </svg>
        </a>
      </div>
    </article>
  `;
}

function initHeroCarousel() {
  const bannerEl = document.getElementById('hero-banner');
  const trackEl = document.getElementById('hero-track');
  const dots = document.querySelectorAll('.hero-dot');

  if (!bannerEl || !trackEl || !dots.length || !HERO_SLIDES.length) return;

  const slideCount = HERO_SLIDES.length;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Build infinite-loop track: [clone of last, ...real slides, clone of first]
  const trackSlides = [
    createHeroSlideMarkup(HERO_SLIDES[slideCount - 1], slideCount - 1, true),
    ...HERO_SLIDES.map((slide, index) => createHeroSlideMarkup(slide, index, false)),
    createHeroSlideMarkup(HERO_SLIDES[0], 0, true),
  ];
  trackEl.innerHTML = trackSlides.join('');

  const realSlides = Array.from(trackEl.querySelectorAll('.hero-slide:not([data-clone])'));

  let trackIndex = 1; // Index 1 corresponds to HERO_SLIDES[0]
  let autoPlayTimer = null;
  let isHovered = false;
  let isPointerDown = false;
  let isDragging = false;
  let isVerticalScroll = false;
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocityX = 0;
  let dragBasePx = 0;
  let currentDeltaX = 0;
  let suppressNextClick = false;

  const setTrackTransform = (percent, animate) => {
    trackEl.style.transition =
      animate && !reducedMotionQuery.matches
        ? 'transform 0.48s cubic-bezier(0.22, 1, 0.36, 1)'
        : 'none';
    trackEl.style.transform = `translate3d(${percent}%, 0, 0)`;
  };

  const syncSlideUI = (logicalIndex) => {
    dots.forEach((dot, i) => {
      const isActive = i === logicalIndex;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-selected', String(isActive));
    });

    realSlides.forEach((slideEl, i) => {
      const isActive = i === logicalIndex;
      slideEl.setAttribute('aria-hidden', String(!isActive));
      const cta = slideEl.querySelector('.hero-cta');
      if (cta) cta.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  };

  const normalizeClonePosition = () => {
    if (trackIndex === 0) {
      trackIndex = slideCount;
      setTrackTransform(-trackIndex * 100, false);
      void trackEl.offsetWidth;
    } else if (trackIndex === slideCount + 1) {
      trackIndex = 1;
      setTrackTransform(-trackIndex * 100, false);
      void trackEl.offsetWidth;
    }
  };

  const goToTrackIndex = (nextTrackIndex, animate = true) => {
    trackIndex = Math.max(0, Math.min(slideCount + 1, nextTrackIndex));
    const logicalIndex = ((trackIndex - 1) % slideCount + slideCount) % slideCount;
    syncSlideUI(logicalIndex);
    setTrackTransform(-trackIndex * 100, animate);

    if (!animate || reducedMotionQuery.matches) {
      normalizeClonePosition();
    }
  };

  const stopAutoPlay = () => {
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = null;
    }
  };

  const resetAutoPlay = () => {
    stopAutoPlay();
    if (isHovered || isPointerDown) return;
    autoPlayTimer = setInterval(() => {
      normalizeClonePosition();
      goToTrackIndex(trackIndex + 1, true);
    }, 5500);
  };

  // Position track on the first real slide immediately
  goToTrackIndex(1, false);

  trackEl.addEventListener('transitionend', (e) => {
    if (e.target !== trackEl || e.propertyName !== 'transform') return;
    normalizeClonePosition();
  });

  // Prevent browser native drag ghost on images and CTA links
  bannerEl.addEventListener('dragstart', (e) => e.preventDefault());

  // Suppress accidental CTA click when the pointer gesture was a swipe/drag
  bannerEl.addEventListener(
    'click',
    (e) => {
      if (!suppressNextClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressNextClick = false;
    },
    true
  );

  // Filter catalog when Shop Now CTA is clicked
  trackEl.addEventListener('click', (e) => {
    const cta = e.target.closest('.hero-cta');
    if (!cta) return;
    setActiveCategory(cta.dataset.filter || 'all');
  });

  const onPointerMove = (e) => {
    if (!isPointerDown || e.pointerId !== activePointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!isDragging && !isVerticalScroll) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;

      // Let mobile vertical page scrolling proceed uninterrupted
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) {
        isVerticalScroll = true;
        cleanupPointerListeners();
        isPointerDown = false;
        activePointerId = null;
        goToTrackIndex(trackIndex, true);
        resetAutoPlay();
        return;
      }

      isDragging = true;
      bannerEl.classList.add('is-dragging');
      trackEl.style.transition = 'none';
    }

    const now = performance.now();
    const dt = Math.max(now - lastTime, 1);
    velocityX = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastTime = now;
    currentDeltaX = dx;

    const slideWidth = bannerEl.clientWidth || 1;
    const minPx = -(slideCount + 1) * slideWidth;
    const nextPx = Math.max(minPx, Math.min(0, dragBasePx + dx));
    trackEl.style.transform = `translate3d(${nextPx}px, 0, 0)`;
  };

  const onPointerUp = (e) => {
    if (!isPointerDown || e.pointerId !== activePointerId) return;

    cleanupPointerListeners();
    isPointerDown = false;
    activePointerId = null;
    bannerEl.classList.remove('is-dragging');

    const slideWidth = bannerEl.clientWidth || 1;

    if (isDragging) {
      suppressNextClick = true;
      setTimeout(() => {
        suppressNextClick = false;
      }, 0);

      const isCancelled = e.type === 'pointercancel';
      const distanceThreshold = Math.min(120, Math.max(45, slideWidth * 0.18));
      const isFlick =
        Math.abs(velocityX) > 0.35 &&
        Math.abs(currentDeltaX) > 20 &&
        Math.sign(velocityX) === Math.sign(currentDeltaX);
      const shouldAdvance = !isCancelled && (Math.abs(currentDeltaX) >= distanceThreshold || isFlick);

      if (shouldAdvance && currentDeltaX < 0) {
        goToTrackIndex(trackIndex + 1, true);
      } else if (shouldAdvance && currentDeltaX > 0) {
        goToTrackIndex(trackIndex - 1, true);
      } else {
        goToTrackIndex(trackIndex, true);
      }

      isDragging = false;
    } else if (Math.abs(dragBasePx - -trackIndex * slideWidth) > 1) {
      // Snap cleanly if user tapped mid-animation
      goToTrackIndex(trackIndex, true);
    }

    resetAutoPlay();
  };

  function cleanupPointerListeners() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
  }

  bannerEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isPointerDown) return;

    normalizeClonePosition();

    const slideWidth = bannerEl.clientWidth || 1;
    const computedTransform = getComputedStyle(trackEl).transform;
    dragBasePx = -trackIndex * slideWidth;
    if (computedTransform && computedTransform !== 'none') {
      dragBasePx = new DOMMatrixReadOnly(computedTransform).m41;
    }

    // Freeze track cleanly at its current position if grabbed mid-transition
    trackEl.style.transition = 'none';
    trackEl.style.transform = `translate3d(${dragBasePx}px, 0, 0)`;

    isPointerDown = true;
    isDragging = false;
    isVerticalScroll = false;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastTime = performance.now();
    velocityX = 0;
    currentDeltaX = 0;

    stopAutoPlay();
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  });

  bannerEl.addEventListener('mouseenter', () => {
    isHovered = true;
    stopAutoPlay();
  });

  bannerEl.addEventListener('mouseleave', () => {
    isHovered = false;
    resetAutoPlay();
  });

  bannerEl.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      normalizeClonePosition();
      goToTrackIndex(trackIndex - 1, true);
      resetAutoPlay();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      normalizeClonePosition();
      goToTrackIndex(trackIndex + 1, true);
      resetAutoPlay();
    }
  });

  dots.forEach((dot) => {
    dot.addEventListener('click', () => {
      normalizeClonePosition();
      goToTrackIndex(Number(dot.dataset.slide) + 1, true);
      resetAutoPlay();
    });
  });

  resetAutoPlay();
}

/* =========================================================
   CATEGORY SHOWCASE CARDS
   ========================================================= */
function renderCategories() {
  const grid = document.getElementById('categories-grid');
  if (!grid || !Array.isArray(catalogCategories)) return;

  const placeholder =
    typeof PRODUCT_IMAGE_PLACEHOLDER === 'string' ? PRODUCT_IMAGE_PLACEHOLDER : '';

  grid.innerHTML = catalogCategories
    .map((cat) => {
      const slug = cat.slug || cat.id || '';
      const name = cat.title || cat.name || slug;
      const count = getCategoryProductCount(slug);
      const countLabel = `${count} ${count === 1 ? 'item' : 'items'}`;
      const fallbackMatch =
        typeof getFallbackCategoryBySlug === 'function'
          ? getFallbackCategoryBySlug(slug)
          : null;
      const imgSrc =
        safeCategoryImageUrl(cat.image) ||
        safeCategoryImageUrl(fallbackMatch?.image) ||
        placeholder;
      const alt = cat.alt || `NIFFY ${name}`;

      return `
      <button type="button" class="category-card" data-category="${escapeHtml(slug)}">
        <div class="category-card-top">
          <div>
            <span class="category-count">${escapeHtml(countLabel)}</span>
            <h3 class="category-name">${escapeHtml(name)}</h3>
          </div>
          <span class="category-arrow" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="7" y1="17" x2="17" y2="7" />
              <polyline points="7 7 17 7 17 17" />
            </svg>
          </span>
        </div>
        <div class="category-media">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(alt)}" width="600" height="600" loading="lazy" decoding="async" onerror="this.onerror=null;if(this.src.endsWith('.webp'))this.src=this.src.slice(0,-5)+'.jpg'" />
        </div>
      </button>
    `;
    })
    .join('');

  grid.querySelectorAll('.category-card').forEach((card) => {
    card.addEventListener('click', () => {
      setActiveCategory(card.dataset.category);
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

/* =========================================================
   CATALOG FILTERING, SORTING & RENDERING
   ========================================================= */
function initCatalogControls() {
  const filterBar = document.getElementById('filter-bar');
  const sortSelect = document.getElementById('sort-select');
  const viewAllBtn = document.getElementById('view-all-categories');

  filterBar?.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => setActiveCategory(pill.dataset.filter));
  });

  document.querySelectorAll('.nav-link[data-category], .mobile-link[data-category]').forEach((link) => {
    link.addEventListener('click', () => setActiveCategory(link.dataset.category));
  });

  viewAllBtn?.addEventListener('click', () => setActiveCategory('all'));

  sortSelect?.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProducts();
  });
}

function setActiveCategory(category) {
  state.activeCategory = category;

  document.querySelectorAll('.filter-pill').forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.filter === category);
  });

  document.querySelectorAll('.nav-link[data-category]').forEach((link) => {
    link.classList.toggle('active', link.dataset.category === category);
  });

  renderProducts();
}

function getFilteredAndSortedProducts() {
  let items = [...catalogProducts];

  if (state.activeCategory === 'bottoms') {
    items = items.filter((p) => p.category === 'trousers' || p.category === 'shorts');
  } else if (state.activeCategory !== 'all') {
    const target = String(state.activeCategory).trim().toLowerCase();
    items = items.filter((p) => String(p.category || '').trim().toLowerCase() === target);
  }

  if (state.sortBy === 'price-asc') {
    items.sort((a, b) => a.price - b.price);
  } else if (state.sortBy === 'price-desc') {
    items.sort((a, b) => b.price - a.price);
  }

  return items;
}

function renderProducts() {
  const grid = document.getElementById('product-grid');
  const countEl = document.getElementById('results-count');
  if (!grid) return;

  const products = getFilteredAndSortedProducts();

  if (countEl) {
    countEl.textContent = `${products.length} ${products.length === 1 ? 'item' : 'items'}`;
  }

  if (products.length === 0) {
    const matchedCategory = catalogCategories.find(
      (cat) => String(cat.slug || cat.id || '').trim().toLowerCase() === String(state.activeCategory || '').trim().toLowerCase()
    );
    const categoryName = matchedCategory ? matchedCategory.title || matchedCategory.name : '';
    const message = categoryName
      ? `There are no pieces in ${escapeHtml(categoryName)} yet. Check back soon or explore the full collection.`
      : 'There are no pieces in this category yet. Explore the full collection to browse available items.';

    grid.innerHTML = `
      <div class="catalog-empty">
        <strong>No products in this category yet</strong>
        <p>${message}</p>
        <button type="button" class="filter-pill active" id="empty-view-all-btn">View All Pieces</button>
      </div>
    `;
    grid.querySelector('#empty-view-all-btn')?.addEventListener('click', () => setActiveCategory('all'));
    return;
  }

  grid.innerHTML = products
    .map(
      (product) => `
      <article class="product-card" data-product-id="${product.id}">
        <div class="product-card-media" role="button" tabindex="0" data-open-product="${product.id}" aria-label="View ${product.name}">
          ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ''}
          <img src="${product.image}" alt="${product.name}" width="600" height="600" loading="lazy" decoding="async" onerror="this.onerror=null;if(this.src.endsWith('.webp'))this.src=this.src.slice(0,-5)+'.jpg'" />
          <button type="button" class="quick-add-btn" data-quick-add="${product.id}">
            Quick Add (M) — ${formatUSD(product.price)}
          </button>
        </div>
        <div class="product-info">
          <div class="product-meta-row">
            <span class="product-category-tag">${product.categoryLabel}</span>
            <div class="product-swatches" aria-label="Available colors">
              ${product.colors
                .map((c) => `<span class="swatch-dot" style="background-color: ${c.hex};" title="${c.name}"></span>`)
                .join('')}
            </div>
          </div>
          <div class="product-title-row">
            <h3 class="product-name" data-open-product="${product.id}">${product.name}</h3>
            <span class="product-price">${formatUSD(product.price)}</span>
          </div>
          <p class="product-fit">${product.fit} · ${product.fabric}</p>
        </div>
      </article>
    `
    )
    .join('');

  // Open Quick-View Modal when clicking media or title
  grid.querySelectorAll('[data-open-product]').forEach((el) => {
    el.addEventListener('click', () => openProductModal(el.dataset.openProduct));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openProductModal(el.dataset.openProduct);
      }
    });
  });

  // Quick Add directly from product card
  grid.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const product = catalogProducts.find((p) => p.id === btn.dataset.quickAdd);
      if (!product) return;
      addToCart(product.id, 'M', product.colors[0].name);
      showToast(`Added ${product.name} (M) to bag`);
    });
  });
}

/* =========================================================
   OVERLAYS & BACKDROP COORDINATION
   ========================================================= */
function closeAllOverlays() {
  document.getElementById('product-modal')?.classList.remove('open');
  document.getElementById('product-modal')?.setAttribute('aria-hidden', 'true');
  document.getElementById('cart-drawer')?.classList.remove('open');
  document.getElementById('cart-drawer')?.setAttribute('aria-hidden', 'true');
  document.getElementById('search-overlay')?.classList.remove('open');
  document.getElementById('search-overlay')?.setAttribute('aria-hidden', 'true');
  document.getElementById('modal-backdrop')?.classList.remove('open');
  document.body.style.overflow = '';
}

/* =========================================================
   PRODUCT QUICK-VIEW MODAL
   ========================================================= */
function initModal() {
  const closeBtn = document.getElementById('close-modal-btn');
  const backdrop = document.getElementById('modal-backdrop');
  const addBtn = document.getElementById('modal-add-to-bag-btn');

  closeBtn?.addEventListener('click', closeAllOverlays);
  backdrop?.addEventListener('click', closeAllOverlays);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeAllOverlays();
  });

  addBtn?.addEventListener('click', () => {
    if (!state.modalProduct) return;
    addToCart(state.modalProduct.id, state.modalSize, state.modalColor);
    closeAllOverlays();
    openCartDrawer();
  });
}

function openProductModal(productId) {
  const product = catalogProducts.find((p) => p.id === productId);
  if (!product) return;

  closeAllOverlays();
  state.modalProduct = product;
  state.modalSize = 'M';
  state.modalColor = product.colors[0]?.name || 'Standard';

  document.getElementById('modal-image').src = product.image;
  document.getElementById('modal-image').alt = product.name;
  document.getElementById('modal-category').textContent = product.categoryLabel;
  document.getElementById('modal-product-title').textContent = product.name;
  document.getElementById('modal-price').textContent = formatUSD(product.price);
  document.getElementById('modal-fit').textContent = product.fit;
  document.getElementById('modal-description').textContent = product.description;
  document.getElementById('modal-fabric').textContent = `Fabric: ${product.fabric}`;
  document.getElementById('modal-selected-color').textContent = state.modalColor;
  document.getElementById('modal-add-to-bag-btn').textContent = `Add to Bag — ${formatUSD(product.price)}`;

  // Render color options
  const colorWrap = document.getElementById('modal-color-options');
  colorWrap.innerHTML = product.colors
    .map(
      (c, i) => `
      <button type="button" class="color-choice-btn ${i === 0 ? 'active' : ''}" data-color="${c.name}" aria-label="${c.name}">
        <span style="background-color: ${c.hex};"></span>
      </button>
    `
    )
    .join('');

  colorWrap.querySelectorAll('.color-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.modalColor = btn.dataset.color;
      document.getElementById('modal-selected-color').textContent = state.modalColor;
      colorWrap.querySelectorAll('.color-choice-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Render size options
  const sizeWrap = document.getElementById('modal-size-options');
  sizeWrap.innerHTML = product.sizes
    .map(
      (sz) => `
      <button type="button" class="size-choice-btn ${sz === state.modalSize ? 'active' : ''}" data-size="${sz}">
        ${sz}
      </button>
    `
    )
    .join('');

  sizeWrap.querySelectorAll('.size-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.modalSize = btn.dataset.size;
      sizeWrap.querySelectorAll('.size-choice-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.getElementById('modal-backdrop')?.classList.add('open');
  document.getElementById('product-modal')?.classList.add('open');
  document.getElementById('product-modal')?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

/* =========================================================
   SHOPPING BAG DRAWER & CART LOGIC
   ========================================================= */
// Paystack TEST public key only (pk_test_... is safe for frontend code; never use sk_... or live keys).
const PAYSTACK_TEST_PUBLIC_KEY = 'pk_test_83636fa7fb30071dd963a464549445e87f8e6ec1';

let isSubmittingOrder = false;
let isProcessingPayment = false;
const submittedPaymentRefs = new Set();

function isCheckoutBusy() {
  return isSubmittingOrder || isProcessingPayment;
}

function initCartDrawer() {
  document.getElementById('open-cart-btn')?.addEventListener('click', openCartDrawer);
  document.getElementById('close-cart-btn')?.addEventListener('click', closeAllOverlays);

  document.getElementById('checkout-form')?.addEventListener('submit', handleOrderSubmit);
  document.getElementById('pay-card-btn')?.addEventListener('click', handlePayWithCard);
  document.getElementById('checkout-name')?.addEventListener('input', clearCheckoutError);
  document.getElementById('checkout-phone')?.addEventListener('input', clearCheckoutError);
  document.getElementById('checkout-email')?.addEventListener('input', clearCheckoutError);

  document.getElementById('toast-view-bag')?.addEventListener('click', () => {
    hideToast();
    openCartDrawer();
  });
}

function setCheckoutError(message, tone = 'error') {
  const el = document.getElementById('checkout-feedback');
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('checkout-feedback--neutral', tone === 'neutral');
  el.hidden = false;
}

function clearCheckoutError() {
  const el = document.getElementById('checkout-feedback');
  if (!el) return;
  el.hidden = true;
  el.classList.remove('checkout-feedback--neutral');
  el.textContent = '';
}

function showOrderSuccess(message, title = 'Order placed') {
  const banner = document.getElementById('order-success-banner');
  const titleEl = document.getElementById('order-success-title');
  const text = document.getElementById('order-success-text');
  if (titleEl && title) titleEl.textContent = title;
  if (text && message) text.textContent = message;
  if (banner) banner.hidden = false;
}

function hideOrderSuccess() {
  const banner = document.getElementById('order-success-banner');
  if (banner) banner.hidden = true;
}

function setCheckoutInputsDisabled(disabled) {
  const nameInput = document.getElementById('checkout-name');
  const phoneInput = document.getElementById('checkout-phone');
  const emailInput = document.getElementById('checkout-email');
  if (nameInput) nameInput.disabled = disabled;
  if (phoneInput) phoneInput.disabled = disabled;
  if (emailInput) emailInput.disabled = disabled;
}

function syncPlaceOrderButton() {
  const placeBtn = document.getElementById('place-order-btn');
  const payBtn = document.getElementById('pay-card-btn');
  const isBusy = isCheckoutBusy();
  const isEmpty = state.cart.length === 0;

  if (placeBtn) {
    placeBtn.disabled = isBusy || isEmpty;
    placeBtn.textContent = isSubmittingOrder ? 'Placing Order…' : 'Place Order';
  }
  if (payBtn) {
    payBtn.disabled = isBusy || isEmpty;
    payBtn.textContent = isProcessingPayment ? 'Processing…' : 'Pay with Card (Test)';
  }
}

function buildOrderItemsFromCart(cart) {
  if (!Array.isArray(cart)) return [];
  return cart
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const price = Number(item.price);
      const quantity = Number(item.qty ?? item.quantity);
      const orderItem = {
        name: String(item.name || 'NIFFY Item').trim(),
        price: Number.isFinite(price) ? price : 0,
        quantity: Number.isFinite(quantity) && quantity > 0 ? Math.floor(quantity) : 0,
      };
      if (item.size) orderItem.size = String(item.size).trim();
      if (item.color) orderItem.color = String(item.color).trim();
      return orderItem;
    })
    .filter((item) => item.quantity > 0);
}

function validateCheckoutFields(name, phone) {
  if (!name || name.length < 2) {
    return { fieldId: 'checkout-name', message: 'Please enter your name (at least 2 characters).' };
  }
  const phoneDigits = phone.replace(/\D/g, '');
  if (!phone || phoneDigits.length < 7) {
    return { fieldId: 'checkout-phone', message: 'Please enter a valid phone number.' };
  }
  return null;
}

function validateEmailField(email) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { fieldId: 'checkout-email', message: 'Please enter a valid email address.' };
  }
  return null;
}

async function handleOrderSubmit(event) {
  event.preventDefault();
  if (isCheckoutBusy()) return;

  clearCheckoutError();
  hideOrderSuccess();

  if (state.cart.length === 0) {
    setCheckoutError('Your bag is empty. Add an item before placing an order.');
    syncPlaceOrderButton();
    return;
  }

  const nameInput = document.getElementById('checkout-name');
  const phoneInput = document.getElementById('checkout-phone');
  const customerName = nameInput?.value.trim() || '';
  const phone = phoneInput?.value.trim() || '';

  const validationError = validateCheckoutFields(customerName, phone);
  if (validationError) {
    setCheckoutError(validationError.message);
    document.getElementById(validationError.fieldId)?.focus();
    return;
  }

  const items = buildOrderItemsFromCart(state.cart);
  if (items.length === 0) {
    setCheckoutError('Your bag has no valid items. Please try adding them again.');
    return;
  }

  const total = Number(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
  );
  if (!Number.isFinite(total) || total < 0) {
    setCheckoutError('Could not calculate your order total. Please refresh and try again.');
    return;
  }

  if (typeof insertOrderToSupabase !== 'function') {
    setCheckoutError('Order service is unavailable right now. Please refresh and try again.');
    return;
  }

  isSubmittingOrder = true;
  setCheckoutInputsDisabled(true);
  syncPlaceOrderButton();

  try {
    const result = await insertOrderToSupabase({
      customer_name: customerName,
      phone,
      items,
      total,
    });

    if (!result || !result.ok) {
      setCheckoutError(
        result?.errorMessage ||
          'Something went wrong while placing your order. Please try again.'
      );
      return;
    }

    showOrderSuccess(
      'Order placed! Thank you — we received your order and will contact you soon to confirm.',
      'Order placed'
    );
    state.cart = [];
    saveCart();
    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
  } finally {
    isSubmittingOrder = false;
    setCheckoutInputsDisabled(false);
    syncPlaceOrderButton();
  }
}

function handlePayWithCard() {
  if (isCheckoutBusy()) return;

  clearCheckoutError();
  hideOrderSuccess();

  if (state.cart.length === 0) {
    setCheckoutError('Your bag is empty. Add an item before paying.');
    syncPlaceOrderButton();
    return;
  }

  const nameInput = document.getElementById('checkout-name');
  const phoneInput = document.getElementById('checkout-phone');
  const emailInput = document.getElementById('checkout-email');
  const customerName = nameInput?.value.trim() || '';
  const phone = phoneInput?.value.trim() || '';
  const customerEmail = emailInput?.value.trim() || '';

  const validationError =
    validateCheckoutFields(customerName, phone) || validateEmailField(customerEmail);
  if (validationError) {
    setCheckoutError(validationError.message);
    document.getElementById(validationError.fieldId)?.focus();
    return;
  }

  const items = buildOrderItemsFromCart(state.cart);
  if (items.length === 0) {
    setCheckoutError('Your bag has no valid items. Please try adding them again.');
    return;
  }

  const total = Number(
    items.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2)
  );
  const amountInCents = Math.round(total * 100);
  if (!Number.isFinite(amountInCents) || amountInCents <= 0) {
    setCheckoutError('Could not calculate a valid payment total. Please refresh and try again.');
    return;
  }

  if (typeof insertOrderToSupabase !== 'function') {
    setCheckoutError('Order service is unavailable right now. Please refresh and try again.');
    return;
  }

  if (typeof window.PaystackPop !== 'function') {
    setCheckoutError('Payment popup could not load. Please check your connection and refresh.');
    return;
  }

  const reference = 'niffy-' + Date.now();
  let handledOutcome = false;

  isProcessingPayment = true;
  setCheckoutInputsDisabled(true);
  syncPlaceOrderButton();

  const finishPaymentFlow = () => {
    isProcessingPayment = false;
    setCheckoutInputsDisabled(false);
    syncPlaceOrderButton();
  };

  try {
    const paystack = new window.PaystackPop();
    paystack.newTransaction({
      key: PAYSTACK_TEST_PUBLIC_KEY,
      email: customerEmail,
      currency: 'NGN',
      amount: amountInCents,
      reference,
      onSuccess: async (transaction) => {
        const paymentReference = String(transaction?.reference || reference).trim();
        if (handledOutcome || submittedPaymentRefs.has(paymentReference)) return;
        handledOutcome = true;
        submittedPaymentRefs.add(paymentReference);

        try {
          const result = await insertOrderToSupabase({
            customer_name: customerName,
            phone,
            customer_email: customerEmail,
            items,
            total,
            status: 'paid-test',
            payment_reference: paymentReference,
          });

          if (!result || !result.ok) {
            submittedPaymentRefs.delete(paymentReference);
            setCheckoutError(
              `Test payment completed (${paymentReference}), but we could not save your order. ` +
                (result?.errorMessage || 'Please contact support with your reference.')
            );
            return;
          }

          showOrderSuccess(
            `Test payment successful! Reference: ${paymentReference}. Your test order has been recorded.`,
            'Test payment successful'
          );
          state.cart = [];
          saveCart();
          if (nameInput) nameInput.value = '';
          if (phoneInput) phoneInput.value = '';
          if (emailInput) emailInput.value = '';
        } finally {
          finishPaymentFlow();
        }
      },
      onCancel: () => {
        if (handledOutcome) return;
        handledOutcome = true;
        setCheckoutError('Payment cancelled', 'neutral');
        finishPaymentFlow();
      },
      onError: () => {
        if (handledOutcome) return;
        handledOutcome = true;
        setCheckoutError('Payment could not be completed. Please try again.');
        finishPaymentFlow();
      },
    });
  } catch {
    setCheckoutError('Could not open the payment popup. Please try again.');
    finishPaymentFlow();
  }
}

function openCartDrawer() {
  closeAllOverlays();
  if (!isCheckoutBusy()) {
    clearCheckoutError();
    hideOrderSuccess();
  }
  syncPlaceOrderButton();
  document.getElementById('modal-backdrop')?.classList.add('open');
  document.getElementById('cart-drawer')?.classList.add('open');
  document.getElementById('cart-drawer')?.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function saveCart() {
  localStorage.setItem('niffy_cart', JSON.stringify(state.cart));
  renderCart();
}

function addToCart(productId, size = 'M', color = '') {
  const product = catalogProducts.find((p) => p.id === productId);
  if (!product) return;

  hideOrderSuccess();
  clearCheckoutError();

  const chosenColor = color || product.colors[0]?.name || 'Standard';
  const existing = state.cart.find(
    (item) => item.id === productId && item.size === size && item.color === chosenColor
  );

  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      size,
      color: chosenColor,
      qty: 1,
    });
  }

  saveCart();
}

function updateCartItemQty(index, delta) {
  const item = state.cart[index];
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    state.cart.splice(index, 1);
  }
  saveCart();
}

function removeCartItem(index) {
  state.cart.splice(index, 1);
  saveCart();
}

function renderCart() {
  const badge = document.getElementById('cart-count');
  const itemsWrap = document.getElementById('cart-items');
  const subtotalEl = document.getElementById('cart-subtotal');
  const shippingNoteEl = document.getElementById('cart-shipping-note');
  const footerEl = document.getElementById('cart-footer');

  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (badge) badge.textContent = totalQty;
  if (subtotalEl) subtotalEl.textContent = formatUSD(subtotal);

  if (shippingNoteEl) {
    if (subtotal === 0) {
      shippingNoteEl.textContent = `Complimentary express shipping over ${formatUSD(FREE_SHIPPING_THRESHOLD)}`;
    } else if (subtotal >= FREE_SHIPPING_THRESHOLD) {
      shippingNoteEl.textContent = 'You unlocked complimentary express shipping.';
    } else {
      const remaining = FREE_SHIPPING_THRESHOLD - subtotal;
      shippingNoteEl.textContent = `Add ${formatUSD(remaining)} more for free express shipping`;
    }
  }

  if (footerEl) footerEl.style.display = 'block';
  syncPlaceOrderButton();

  if (!itemsWrap) return;

  if (state.cart.length === 0) {
    itemsWrap.innerHTML = `
      <div class="cart-empty">
        <strong>Your NIFFY bag is empty</strong>
        <p>Explore our tees, polos, hoodies, and tailored bottoms to start building your look.</p>
      </div>
    `;
    return;
  }

  itemsWrap.innerHTML = state.cart
    .map(
      (item, index) => `
      <div class="cart-item">
        <div class="cart-item-thumb">
          <img src="${item.image}" alt="${item.name}" width="600" height="600" loading="lazy" decoding="async" onerror="this.onerror=null;if(this.src.endsWith('.webp'))this.src=this.src.slice(0,-5)+'.jpg'" />
        </div>
        <div class="cart-item-info">
          <div class="cart-item-top">
            <div>
              <div class="cart-item-name">${item.name}</div>
              <div class="cart-item-meta">${item.color} · Size ${item.size}</div>
            </div>
            <strong>${formatUSD(item.price * item.qty)}</strong>
          </div>
          <div class="cart-item-bottom">
            <div class="qty-controls">
              <button type="button" class="qty-btn" data-qty-minus="${index}" aria-label="Decrease quantity">−</button>
              <span class="qty-value">${item.qty}</span>
              <button type="button" class="qty-btn" data-qty-plus="${index}" aria-label="Increase quantity">+</button>
            </div>
            <button type="button" class="remove-item-btn" data-remove-item="${index}">Remove</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');

  itemsWrap.querySelectorAll('[data-qty-minus]').forEach((btn) => {
    btn.addEventListener('click', () => updateCartItemQty(Number(btn.dataset.qtyMinus), -1));
  });
  itemsWrap.querySelectorAll('[data-qty-plus]').forEach((btn) => {
    btn.addEventListener('click', () => updateCartItemQty(Number(btn.dataset.qtyPlus), 1));
  });
  itemsWrap.querySelectorAll('[data-remove-item]').forEach((btn) => {
    btn.addEventListener('click', () => removeCartItem(Number(btn.dataset.removeItem)));
  });
}

/* =========================================================
   LIVE SEARCH OVERLAY
   ========================================================= */
function initSearchOverlay() {
  const openBtn = document.getElementById('open-search-btn');
  const closeBtn = document.getElementById('close-search-btn');
  const overlay = document.getElementById('search-overlay');
  const input = document.getElementById('search-input');

  if (!openBtn || !overlay || !input) return;

  openBtn.addEventListener('click', () => {
    closeAllOverlays();
    document.getElementById('modal-backdrop')?.classList.add('open');
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    renderSearchResults(input.value);
    setTimeout(() => input.focus(), 80);
  });

  closeBtn?.addEventListener('click', closeAllOverlays);

  input.addEventListener('input', (e) => {
    renderSearchResults(e.target.value);
  });
}

function renderSearchResults(query) {
  const container = document.getElementById('search-results');
  if (!container) return;

  const q = query.trim().toLowerCase();
  const matches = q
    ? catalogProducts.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryLabel.toLowerCase().includes(q) ||
          p.fit.toLowerCase().includes(q) ||
          p.fabric.toLowerCase().includes(q)
      )
    : catalogProducts.slice(0, 6);

  if (matches.length === 0) {
    container.innerHTML = `<p class="cart-tax-note">No NIFFY pieces matched "${query}". Try "polo", "hoodie", or "tee".</p>`;
    return;
  }

  container.innerHTML = matches
    .map(
      (p) => `
      <button type="button" class="search-result-item" data-search-pick="${p.id}">
        <img src="${p.image}" alt="${p.name}" width="600" height="600" loading="lazy" decoding="async" onerror="this.onerror=null;if(this.src.endsWith('.webp'))this.src=this.src.slice(0,-5)+'.jpg'" />
        <div>
          <span class="search-result-title">${p.name}</span>
          <span class="search-result-meta">${p.categoryLabel} · ${formatUSD(p.price)}</span>
        </div>
      </button>
    `
    )
    .join('');

  container.querySelectorAll('[data-search-pick]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(btn.dataset.searchPick));
  });
}

/* =========================================================
   TOAST NOTIFICATION
   ========================================================= */
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  const msgEl = document.getElementById('toast-message');
  if (!toast || !msgEl) return;

  msgEl.textContent = message;
  toast.hidden = false;

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 3200);
}

function hideToast() {
  const toast = document.getElementById('toast');
  if (toast) toast.hidden = true;
}

/* =========================================================
   FOOTER LINKS & NEWSLETTER (FRONTEND DEMO)
   ========================================================= */
function initFooterInteractions() {
  document.querySelectorAll('.footer-filter-link[data-category]').forEach((link) => {
    link.addEventListener('click', () => {
      setActiveCategory(link.dataset.category);
    });
  });

  document.getElementById('about-explore-btn')?.addEventListener('click', () => {
    setActiveCategory('all');
  });

  const form = document.getElementById('newsletter-form');
  const emailInput = document.getElementById('newsletter-email');
  const feedback = document.getElementById('newsletter-feedback');

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!emailInput || !feedback) return;
    const email = emailInput.value.trim();
    if (!email) return;
    feedback.textContent = `Thanks! ${email} is on the NIFFY drop list (demo preview).`;
    feedback.hidden = false;
    emailInput.value = '';
  });
}
