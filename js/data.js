/**
 * NIFFY — Product & Category Catalog Data
 *
 * Keeping catalog data in its own module makes it easy to swap
 * this local array for a Supabase query or API call later without
 * rewriting the UI rendering code.
 */

const CATEGORIES = [
  {
    id: 'regular-fit',
    title: 'Regular Fit',
    image: 'assets/images/tee-regular-black.svg',
    alt: 'NIFFY Regular Fit T-shirts',
  },
  {
    id: 'oversized',
    title: 'Oversized',
    image: 'assets/images/tee-oversized-burgundy.svg',
    alt: 'NIFFY Oversized Drop-Shoulder T-shirts',
  },
  {
    id: 'graphic',
    title: 'Graphic Tees',
    image: 'assets/images/hero-graphic-tee.webp',
    alt: 'NIFFY Graphic T-shirts',
  },
  {
    id: 'polo',
    title: 'Polo',
    image: 'assets/images/polo-charcoal.webp',
    alt: 'NIFFY Knit Polo Shirts',
  },
  {
    id: 'hoodies',
    title: 'Hoodies',
    image: 'assets/images/hoodie-sand.webp',
    alt: 'NIFFY Heavyweight Hoodies',
  },
  {
    id: 'trousers',
    title: 'Trousers',
    image: 'assets/images/trousers-charcoal.webp',
    alt: 'NIFFY Tailored Trousers',
  },
  {
    id: 'shorts',
    title: 'Shorts',
    image: 'assets/images/shorts-olive.svg',
    alt: 'NIFFY Relaxed Shorts',
  },
  {
    id: 'casual',
    title: 'Casual Layers',
    image: 'assets/images/overshirt-stone.svg',
    alt: 'NIFFY Casual Outerwear and Overshirts',
  },
];

const PRODUCTS = [
  {
    id: 'nfy-graphic-01',
    name: 'Mono-Axis Graphic Tee',
    category: 'graphic',
    categoryLabel: 'Graphic Tees',
    fit: 'Boxy Oversized',
    price: 42,
    badge: 'New Arrival',
    image: 'assets/images/hero-graphic-tee.webp',
    colors: [
      { name: 'Washed Charcoal', hex: '#2B2B2D' },
      { name: 'Chalk White', hex: '#EFECE6' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '260 GSM 100% Combed Cotton',
    description:
      'Garment-washed charcoal jersey featuring an original NIFFY architectural chest print and thick ribbed collar.',
  },
  {
    id: 'nfy-regular-01',
    name: 'Studio Crew Regular Tee',
    category: 'regular-fit',
    categoryLabel: 'Regular Fit',
    fit: 'Regular Fit',
    price: 32,
    badge: 'Bestseller',
    image: 'assets/images/tee-regular-black.svg',
    colors: [
      { name: 'Jet Black', hex: '#141416' },
      { name: 'Optic White', hex: '#F4F4F2' },
      { name: 'Slate Gray', hex: '#63656A' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '220 GSM Compact Jersey',
    description:
      'Clean everyday proportions with twin-needle hems and a collar engineered to hold its shape wear after wear.',
  },
  {
    id: 'nfy-oversized-01',
    name: 'Drop-Shoulder Oxblood Tee',
    category: 'oversized',
    categoryLabel: 'Oversized',
    fit: 'Drop Shoulder',
    price: 38,
    badge: 'New Arrival',
    image: 'assets/images/tee-oversized-burgundy.svg',
    colors: [
      { name: 'Oxblood', hex: '#551F28' },
      { name: 'Washed Black', hex: '#232325' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '280 GSM Heavyweight Cotton',
    description:
      'Relaxed chest width with dropped shoulder seams and elongated half-sleeves for an effortless draped profile.',
  },
  {
    id: 'nfy-polo-01',
    name: 'Heather Knit Polo',
    category: 'polo',
    categoryLabel: 'Polo',
    fit: 'Tailored Relaxed',
    price: 52,
    badge: null,
    image: 'assets/images/polo-charcoal.webp',
    colors: [
      { name: 'Charcoal Heather', hex: '#3F4043' },
      { name: 'Warm Ivory', hex: '#ECE5D5' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '240 GSM Breathable Piqué',
    description:
      'Refined two-button placket polo with structured collar ribs that dress up effortlessly with pleated trousers.',
  },
  {
    id: 'nfy-polo-02',
    name: 'Open-Collar Ivory Knit Polo',
    category: 'polo',
    categoryLabel: 'Polo',
    fit: 'Relaxed Fit',
    price: 54,
    badge: 'New Season',
    image: 'assets/images/polo-ivory.webp',
    colors: [
      { name: 'Warm Ivory', hex: '#EFE9DB' },
      { name: 'Espresso', hex: '#3C322C' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '100% Fine-Gauge Cotton Knit',
    description:
      'Buttonless Johnny-collar knit polo with soft ribbed sleeve cuffs and breathable drape.',
  },
  {
    id: 'nfy-hoodie-01',
    name: 'Sand Boxy Fleece Hoodie',
    category: 'hoodies',
    categoryLabel: 'Hoodies',
    fit: 'Boxy Cropped',
    price: 78,
    badge: 'Limited',
    image: 'assets/images/hoodie-sand.webp',
    colors: [
      { name: 'Warm Sand', hex: '#DED6C6' },
      { name: 'Washed Black', hex: '#262628' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '480 GSM Loopback French Terry',
    description:
      'Double-lined structured hood with zero drawstrings, kangaroo pocket, and thick ribbed waist.',
  },
  {
    id: 'nfy-hoodie-02',
    name: 'Washed Charcoal Studio Hoodie',
    category: 'hoodies',
    categoryLabel: 'Hoodies',
    fit: 'Oversized',
    price: 82,
    badge: 'Bestseller',
    image: 'assets/images/hoodie-black.webp',
    colors: [
      { name: 'Washed Charcoal', hex: '#2C2D30' },
      { name: 'Warm Sand', hex: '#DED6C6' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '480 GSM Brushed Cotton Fleece',
    description:
      'Enzyme-washed for a lived-in matte finish with dropped shoulders and heavyweight warmth.',
  },
  {
    id: 'nfy-trousers-01',
    name: 'Pleated Wide-Relaxed Trousers',
    category: 'trousers',
    categoryLabel: 'Trousers',
    fit: 'Relaxed Straight',
    price: 86,
    badge: 'Editor Pick',
    image: 'assets/images/trousers-charcoal.webp',
    colors: [
      { name: 'Deep Charcoal', hex: '#37383B' },
      { name: 'Stone Khaki', hex: '#BEB5A6' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: 'Twill Cotton-Wool Blend',
    description:
      'Double front pleats with a clean straight drape that pairs seamlessly with heavyweight tees or polos.',
  },
  {
    id: 'nfy-shorts-01',
    name: 'Heavyweight Olive Sweat Shorts',
    category: 'shorts',
    categoryLabel: 'Shorts',
    fit: 'Relaxed Above-Knee',
    price: 48,
    badge: null,
    image: 'assets/images/shorts-olive.svg',
    colors: [
      { name: 'Muted Olive', hex: '#5D6353' },
      { name: 'Charcoal', hex: '#2B2B2D' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '400 GSM Unbrushed Terry',
    description:
      'Wide-leg cut ending cleanly above the knee with contrast cotton drawcords and deep side pockets.',
  },
  {
    id: 'nfy-casual-01',
    name: 'Stone Twill Zip Overshirt',
    category: 'casual',
    categoryLabel: 'Casual Layers',
    fit: 'Boxy Layering',
    price: 94,
    badge: 'New Arrival',
    image: 'assets/images/overshirt-stone.svg',
    colors: [
      { name: 'Stone Beige', hex: '#C6BEB1' },
      { name: 'Matte Black', hex: '#1B1B1D' },
    ],
    sizes: ['S', 'M', 'L', 'XL'],
    fabric: '320 GSM Structured Cotton Twill',
    description:
      'Versatile everyday zip overshirt with dual chest patch pockets and crisp metal hardware.',
  },
];

/* =========================================================
   SUPABASE PRODUCT LOADER (with safe fallback to PRODUCTS)
   ========================================================= */
const SUPABASE_CONFIG = {
  url: 'https://espdzjewfwsrxbssvytz.supabase.co',
  publishableKey: 'sb_publishable_28xgKN5QrRIuS-5TKP4-Og_tZCHdssQ',
  timeoutMs: 5000,
};

const PRODUCT_IMAGE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 600 600'%3E%3Crect width='600' height='600' fill='%23F2F1EE'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%239A9893' font-family='sans-serif' font-size='28' font-weight='600' letter-spacing='6'%3ENIFFY%3C/text%3E%3C/svg%3E";

const DEFAULT_PRODUCT_COLOR = { name: 'Standard', hex: '#141416' };
const DEFAULT_PRODUCT_SIZES = ['S', 'M', 'L', 'XL'];
const DEFAULT_PRODUCT_FABRIC = 'NIFFY Studio Cotton';
const DEFAULT_PRODUCT_DESCRIPTION =
  'Everyday NIFFY studio essential designed for clean proportions and comfortable daily wear.';

function normalizeCategory(rawCategory) {
  const value = typeof rawCategory === 'string' ? rawCategory.trim() : '';
  if (!value) return 'casual';

  const lower = value.toLowerCase();
  const byId = CATEGORIES.find((c) => c.id.toLowerCase() === lower);
  if (byId) return byId.id;

  const byTitle = CATEGORIES.find((c) => c.title.toLowerCase() === lower);
  if (byTitle) return byTitle.id;

  return lower.replace(/\s+/g, '-');
}

function getCategoryLabel(categoryId, rawCategory) {
  const match = CATEGORIES.find((c) => c.id === categoryId);
  if (match) return match.title;

  const raw = typeof rawCategory === 'string' ? rawCategory.trim() : '';
  if (!raw) return 'Essentials';

  return raw
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function findFallbackProductByName(name) {
  if (!name) return null;
  const target = name.trim().toLowerCase();
  return PRODUCTS.find((p) => p.name.trim().toLowerCase() === target) || null;
}

function mapSupabaseProduct(row, index) {
  const name =
    typeof row.name === 'string' && row.name.trim() ? row.name.trim() : 'NIFFY Essential';
  const fallbackMatch = findFallbackProductByName(name);
  const category = normalizeCategory(row.category);
  const categoryLabel = getCategoryLabel(category, row.category);
  const rawImageUrl = typeof row.image_url === 'string' ? row.image_url.trim() : '';
  const image = rawImageUrl || fallbackMatch?.image || PRODUCT_IMAGE_PLACEHOLDER;
  const parsedPrice = Number(row.price);
  const price = Number.isFinite(parsedPrice) ? parsedPrice : fallbackMatch?.price ?? 0;

  return {
    id: row.id != null ? String(row.id) : `nfy-db-${index}`,
    name,
    category,
    categoryLabel,
    fit: categoryLabel,
    price,
    badge: null,
    image,
    colors: [{ ...DEFAULT_PRODUCT_COLOR }],
    sizes: [...DEFAULT_PRODUCT_SIZES],
    fabric: DEFAULT_PRODUCT_FABRIC,
    description: DEFAULT_PRODUCT_DESCRIPTION,
    _fromSupabase: true,
  };
}

function getFallbackCategoryBySlug(slug) {
  const target = typeof slug === 'string' ? slug.trim().toLowerCase() : '';
  if (!target) return null;
  return CATEGORIES.find((c) => c.id.toLowerCase() === target) || null;
}

function mapSupabaseCategory(row, index) {
  const rawSlug = typeof row.slug === 'string' ? row.slug.trim().toLowerCase() : '';
  const rawName = typeof row.name === 'string' ? row.name.trim() : '';
  const slug =
    rawSlug ||
    rawName
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

  if (!slug) return null;

  const fallbackMatch = getFallbackCategoryBySlug(slug);
  const title = rawName || fallbackMatch?.title || getCategoryLabel(slug, slug);
  const rawImageUrl = typeof row.image_url === 'string' ? row.image_url.trim() : '';
  const image = rawImageUrl || fallbackMatch?.image || PRODUCT_IMAGE_PLACEHOLDER;
  const parsedSort = Number(row.sort_order);

  return {
    id: slug,
    slug,
    title,
    name: title,
    image,
    image_url: rawImageUrl,
    alt: fallbackMatch?.alt || `NIFFY ${title}`,
    sort_order: Number.isFinite(parsedSort) ? parsedSort : index,
  };
}

/**
 * Fetches categories from Supabase ordered by sort_order using the publishable (anon) key.
 * Returns null if the request fails, times out, or returns zero rows.
 */
async function fetchCategoriesFromSupabase() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SUPABASE_CONFIG.timeoutMs);

  try {
    const endpoint =
      `${SUPABASE_CONFIG.url}/rest/v1/categories` +
      '?select=id,name,slug,image_url,sort_order,created_at&order=sort_order.asc,created_at.asc';

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Supabase HTTP ${response.status}`);
    }

    const rows = await response.json();

    if (!Array.isArray(rows) || rows.length === 0) {
      console.warn('Supabase returned no categories; using fallback categories.');
      return null;
    }

    const mapped = rows
      .filter((row) => row && typeof row === 'object')
      .map(mapSupabaseCategory)
      .filter(Boolean);

    return mapped.length > 0 ? mapped : null;
  } catch (error) {
    console.warn('Could not load categories from Supabase; using fallback categories.', error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetches products from Supabase using the publishable (anon) key.
 * Returns null if the request fails, times out, or returns zero rows.
 */
async function fetchProductsFromSupabase() {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), SUPABASE_CONFIG.timeoutMs);

  try {
    const endpoint =
      `${SUPABASE_CONFIG.url}/rest/v1/products` +
      '?select=id,name,price,category,image_url,created_at&order=created_at.desc';

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Supabase HTTP ${response.status}`);
    }

    const rows = await response.json();

    if (!Array.isArray(rows) || rows.length === 0) {
      console.warn('Supabase returned no products; using fallback catalog.');
      return null;
    }

    const mapped = rows
      .filter((row) => row && typeof row === 'object')
      .map(mapSupabaseProduct);

    return mapped.length > 0 ? mapped : null;
  } catch (error) {
    console.warn('Could not load products from Supabase; using fallback catalog.', error);
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Inserts one order row into Supabase `orders` using the publishable (anon) key.
 * Uses `Prefer: return=minimal` because anon has INSERT permission only (no SELECT on `orders`).
 * For Place Order, omits `status`, `customer_email`, and `payment_reference` (DB defaults apply).
 * For Paystack test payments, includes `customer_email`, `status`, and `payment_reference`.
 * Never logs customer names, phone numbers, emails, or keys to the console.
 */
async function insertOrderToSupabase(order) {
  const controller = new AbortController();
  const orderTimeoutMs = 10000;
  const timeoutId = setTimeout(() => controller.abort(), orderTimeoutMs);

  try {
    const endpoint = `${SUPABASE_CONFIG.url}/rest/v1/orders`;
    const payload = {
      customer_name: order.customer_name,
      phone: order.phone,
      items: order.items,
      total: order.total,
    };

    if (typeof order.customer_email === 'string' && order.customer_email.trim()) {
      payload.customer_email = order.customer_email.trim();
    }
    if (typeof order.status === 'string' && order.status.trim()) {
      payload.status = order.status.trim();
    }
    if (typeof order.payment_reference === 'string' && order.payment_reference.trim()) {
      payload.payment_reference = order.payment_reference.trim();
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_CONFIG.publishableKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return {
          ok: false,
          errorMessage:
            'We could not submit your order right now due to a permissions issue. Please try again shortly.',
        };
      }
      if (response.status === 400 || response.status === 422) {
        return {
          ok: false,
          errorMessage:
            'We could not save your order details. Please check your name and phone number and try again.',
        };
      }
      return {
        ok: false,
        errorMessage:
          'Something went wrong while placing your order. Please try again in a moment.',
      };
    }

    return { ok: true };
  } catch (error) {
    if (error && error.name === 'AbortError') {
      return {
        ok: false,
        errorMessage:
          'The request took too long and timed out. Please check your connection and try again.',
      };
    }
    return {
      ok: false,
      errorMessage:
        'Could not connect to place your order. Please check your internet connection and try again.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
