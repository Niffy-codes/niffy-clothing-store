/**
 * NIFFY Admin Dashboard
 * - Uses SUPABASE_CONFIG from js/data.js (publishable key only)
 * - Supabase JS v2 client loaded via CDN in admin.html
 * - Auth-gated: email/password login when signed out, dashboard when signed in
 * - Products CRUD + Storage upload to `product-images` bucket
 * - Orders list (newest first) + status updates (new / confirmed / delivered)
 */

const PRODUCT_IMAGES_BUCKET = 'product-images';
const ORDER_STATUSES = ['new', 'confirmed', 'delivered'];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

const FALLBACK_PLACEHOLDER =
  typeof PRODUCT_IMAGE_PLACEHOLDER === 'string'
    ? PRODUCT_IMAGE_PLACEHOLDER
    : "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' fill='%23eeece6'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%238a8882' font-family='sans-serif' font-size='14' font-weight='600' letter-spacing='3'%3ENIFFY%3C/text%3E%3C/svg%3E";

const adminState = {
  supabase: null,
  currentUserId: null,
  products: [],
  categories: [],
  orders: [],
  editingProductId: null,
  existingImageUrl: '',
  selectedFile: null,
  previewObjectUrl: null,
  editingCategoryId: null,
  editingCategorySlug: '',
  existingCategoryImageUrl: '',
  selectedCategoryFile: null,
  categoryPreviewObjectUrl: null,
  categorySlugManuallyEdited: false,
  activeTab: 'products',
  toastTimer: null,
};

/* =========================================================
   UTILITIES (XSS-safe escaping, formatting, feedback)
   ========================================================= */
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageUrl(rawUrl) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^data:image\//i.test(value)) return value;
  if (/^(assets\/|\.?\/)/i.test(value) && !/^\/\//.test(value)) return value;
  return '';
}

function formatUSD(amount) {
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(safe);
}

function formatDateTime(rawDate) {
  if (!rawDate) return '—';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return String(rawDate);
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function slugifyCategoryName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function getFallbackCategoryImage(slug) {
  const target = String(slug || '').trim().toLowerCase();
  if (!target || typeof CATEGORIES === 'undefined' || !Array.isArray(CATEGORIES)) return '';
  const match = CATEGORIES.find((cat) => String(cat.id || '').toLowerCase() === target);
  return match?.image || '';
}

function getProductCountForCategory(slug) {
  const target = String(slug || '').trim().toLowerCase();
  if (!target) return 0;
  return adminState.products.filter(
    (product) => String(product.category || '').trim().toLowerCase() === target
  ).length;
}

function getCategoryDisplayName(categoryId) {
  if (!categoryId) return 'Uncategorized';
  const target = String(categoryId).trim().toLowerCase();

  if (Array.isArray(adminState.categories) && adminState.categories.length > 0) {
    const dbMatch = adminState.categories.find(
      (cat) => String(cat.slug || '').trim().toLowerCase() === target
    );
    if (dbMatch && dbMatch.name) return dbMatch.name;
  }

  if (typeof CATEGORIES !== 'undefined' && Array.isArray(CATEGORIES)) {
    const match = CATEGORIES.find(
      (cat) => cat.id.toLowerCase() === target
    );
    if (match) return match.title;
  }
  return String(categoryId)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getErrorMessage(error, fallbackMessage) {
  if (!error) return fallbackMessage;
  if (typeof error === 'string') return error;
  if (typeof error.message === 'string' && error.message.trim()) return error.message.trim();
  return fallbackMessage;
}

function showLoginAlert(message, type = 'error') {
  const el = document.getElementById('login-alert');
  if (!el) return;
  el.className = `alert alert--${type}`;
  el.textContent = message;
  el.hidden = false;
}

function hideLoginAlert() {
  const el = document.getElementById('login-alert');
  if (!el) return;
  el.hidden = true;
  el.textContent = '';
}

function showBanner(message, type = 'success') {
  const banner = document.getElementById('status-banner');
  const text = document.getElementById('status-banner-text');
  if (!banner || !text) return;

  banner.className = `alert alert--${type}`;
  text.textContent = message;
  banner.hidden = false;
  showToast(message, type);
}

function hideBanner() {
  const banner = document.getElementById('status-banner');
  if (banner) banner.hidden = true;
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('admin-toast');
  if (!toast) return;

  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  toast.hidden = false;

  if (adminState.toastTimer) clearTimeout(adminState.toastTimer);
  adminState.toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3800);
}

/* =========================================================
   INITIALIZATION
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  populateCategorySelect();
  bindEvents();
  resetProductForm();
  resetCategoryForm();
  initSupabaseAndAuth();
});

function initSupabaseAndAuth() {
  const authLoading = document.getElementById('auth-loading');

  if (typeof SUPABASE_CONFIG === 'undefined' || !SUPABASE_CONFIG.url || !SUPABASE_CONFIG.publishableKey) {
    if (authLoading) authLoading.hidden = true;
    showLoginView();
    showLoginAlert('Missing SUPABASE_CONFIG in js/data.js. Check that js/data.js loaded properly.', 'error');
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    if (authLoading) authLoading.hidden = true;
    showLoginView();
    showLoginAlert('Could not load the Supabase client from CDN. Check your internet connection and refresh.', 'error');
    return;
  }

  adminState.supabase = window.supabase.createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.publishableKey
  );

  checkInitialSession();

  adminState.supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') {
      handleSignedOut();
    } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session?.user) {
      if (adminState.currentUserId !== session.user.id) {
        handleSignedIn(session.user);
      } else {
        updateUserEmail(session.user);
      }
    }
  });
}

async function checkInitialSession() {
  const authLoading = document.getElementById('auth-loading');

  try {
    const { data, error } = await adminState.supabase.auth.getSession();
    if (error) {
      showLoginView();
      showLoginAlert(getErrorMessage(error, 'Unable to verify your session. Please sign in.'), 'error');
      return;
    }

    if (data?.session?.user) {
      handleSignedIn(data.session.user);
    } else {
      handleSignedOut();
    }
  } catch (error) {
    showLoginView();
    showLoginAlert(getErrorMessage(error, 'Unable to check authentication session.'), 'error');
  } finally {
    if (authLoading) authLoading.hidden = true;
  }
}

function showLoginView() {
  const authLoading = document.getElementById('auth-loading');
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');

  if (authLoading) authLoading.hidden = true;
  if (dashboardView) dashboardView.hidden = true;
  if (loginView) loginView.hidden = false;
}

function showDashboardView() {
  const authLoading = document.getElementById('auth-loading');
  const loginView = document.getElementById('login-view');
  const dashboardView = document.getElementById('dashboard-view');

  if (authLoading) authLoading.hidden = true;
  if (loginView) loginView.hidden = true;
  if (dashboardView) dashboardView.hidden = false;
}

function updateUserEmail(user) {
  const emailEl = document.getElementById('admin-user-email');
  if (emailEl) {
    emailEl.textContent = user?.email || 'Signed in';
    emailEl.title = user?.email || 'Signed in account';
  }
}

function handleSignedIn(user) {
  hideLoginAlert();
  adminState.currentUserId = user.id;
  updateUserEmail(user);
  showDashboardView();
  loadDashboardData();
}

function handleSignedOut() {
  adminState.currentUserId = null;
  adminState.products = [];
  adminState.categories = [];
  adminState.orders = [];
  hideBanner();
  resetProductForm();
  resetCategoryForm();
  clearPasswordInput();
  renderStats();
  showLoginView();
}

function clearPasswordInput() {
  const passwordInput = document.getElementById('login-password');
  if (passwordInput) passwordInput.value = '';
}

/* =========================================================
   EVENT BINDING
   ========================================================= */
function bindEvents() {
  document.getElementById('login-form')?.addEventListener('submit', handleLoginSubmit);
  document.getElementById('logout-btn')?.addEventListener('click', handleLogout);
  document.getElementById('status-banner-close')?.addEventListener('click', hideBanner);
  document.getElementById('refresh-btn')?.addEventListener('click', () => loadDashboardData(true));

  document.getElementById('tab-products')?.addEventListener('click', () => switchTab('products'));
  document.getElementById('tab-categories')?.addEventListener('click', () => switchTab('categories'));
  document.getElementById('tab-orders')?.addEventListener('click', () => switchTab('orders'));

  document.getElementById('product-form')?.addEventListener('submit', handleProductSubmit);
  document.getElementById('product-cancel-btn')?.addEventListener('click', resetProductForm);
  document.getElementById('new-product-btn')?.addEventListener('click', () => {
    resetProductForm();
    document.getElementById('product-name')?.focus();
  });

  document.getElementById('product-photo')?.addEventListener('change', handlePhotoPicked);
  document.getElementById('clear-photo-btn')?.addEventListener('click', clearPickedPhoto);
  document.getElementById('product-image-url')?.addEventListener('input', syncPreviewFromState);

  document.getElementById('category-form')?.addEventListener('submit', handleCategorySubmit);
  document.getElementById('category-cancel-btn')?.addEventListener('click', resetCategoryForm);
  document.getElementById('new-category-btn')?.addEventListener('click', () => {
    resetCategoryForm();
    document.getElementById('category-name')?.focus();
  });
  document.getElementById('category-name')?.addEventListener('input', handleCategoryNameInput);
  document.getElementById('category-slug')?.addEventListener('input', handleCategorySlugInput);
  document.getElementById('category-photo')?.addEventListener('change', handleCategoryPhotoPicked);
  document.getElementById('category-clear-photo-btn')?.addEventListener('click', clearPickedCategoryPhoto);
  document.getElementById('category-image-url')?.addEventListener('input', syncCategoryPreviewFromState);

  document.getElementById('products-table-body')?.addEventListener('click', handleProductsTableClick);
  document.getElementById('categories-table-body')?.addEventListener('click', handleCategoriesTableClick);
  document.getElementById('orders-table-body')?.addEventListener('change', handleOrdersTableChange);
}

function switchTab(tab) {
  adminState.activeTab = tab;

  const isProducts = tab === 'products';
  const isCategories = tab === 'categories';
  const isOrders = tab === 'orders';

  const tabProducts = document.getElementById('tab-products');
  const tabCategories = document.getElementById('tab-categories');
  const tabOrders = document.getElementById('tab-orders');
  const sectionProducts = document.getElementById('section-products');
  const sectionCategories = document.getElementById('section-categories');
  const sectionOrders = document.getElementById('section-orders');

  tabProducts?.classList.toggle('active', isProducts);
  tabProducts?.setAttribute('aria-selected', String(isProducts));
  tabCategories?.classList.toggle('active', isCategories);
  tabCategories?.setAttribute('aria-selected', String(isCategories));
  tabOrders?.classList.toggle('active', isOrders);
  tabOrders?.setAttribute('aria-selected', String(isOrders));

  if (sectionProducts) sectionProducts.hidden = !isProducts;
  if (sectionCategories) sectionCategories.hidden = !isCategories;
  if (sectionOrders) sectionOrders.hidden = !isOrders;
}

/* =========================================================
   AUTH HANDLERS
   ========================================================= */
async function handleLoginSubmit(event) {
  event.preventDefault();
  hideLoginAlert();

  if (!adminState.supabase) {
    showLoginAlert('Supabase client is not initialized.', 'error');
    return;
  }

  const emailInput = document.getElementById('login-email');
  const passwordInput = document.getElementById('login-password');
  const submitBtn = document.getElementById('login-submit-btn');

  const email = emailInput?.value.trim() || '';
  const password = passwordInput?.value || '';

  if (!email || !password) {
    showLoginAlert('Please enter both your email and password.', 'error');
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in…';
  }

  try {
    const { data, error } = await adminState.supabase.auth.signInWithPassword({
      email,
      password,
    });

    clearPasswordInput();

    if (error) {
      showLoginAlert(getErrorMessage(error, 'Invalid email or password.'), 'error');
      return;
    }

    if (data?.session?.user) {
      if (adminState.currentUserId !== data.session.user.id) {
        handleSignedIn(data.session.user);
      } else {
        hideLoginAlert();
        showDashboardView();
      }
      showBanner('Signed in to NIFFY Admin.', 'success');
    } else {
      showLoginAlert('Sign in did not return a session. Please try again.', 'error');
    }
  } catch (error) {
    clearPasswordInput();
    showLoginAlert(getErrorMessage(error, 'Sign in failed. Please try again.'), 'error');
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  }
}

async function handleLogout() {
  if (!adminState.supabase) return;

  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.disabled = true;

  try {
    const { error } = await adminState.supabase.auth.signOut();
    if (error) {
      showBanner(`Could not log out: ${getErrorMessage(error, 'Unknown error')}`, 'error');
      return;
    }
    handleSignedOut();
    showLoginAlert('You have been logged out.', 'info');
  } catch (error) {
    showBanner(`Could not log out: ${getErrorMessage(error, 'Unknown error')}`, 'error');
  } finally {
    if (logoutBtn) logoutBtn.disabled = false;
  }
}

/* =========================================================
   DATA LOADING & STATS
   ========================================================= */
async function loadDashboardData(notify = false) {
  const refreshBtn = document.getElementById('refresh-btn');
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.textContent = 'Refreshing…';
  }

  const [productsOk, categoriesOk, ordersOk] = await Promise.all([
    loadProducts(),
    loadCategories(),
    loadOrders(),
  ]);
  renderCategoriesTable();
  renderProductsTable();
  renderStats();

  if (refreshBtn) {
    refreshBtn.disabled = false;
    refreshBtn.textContent = '↻ Refresh Data';
  }

  if (notify && productsOk && categoriesOk && ordersOk) {
    showBanner('Products, categories, and orders refreshed.', 'success');
  }
}

function renderStats() {
  const statProducts = document.getElementById('stat-products');
  const statOrders = document.getElementById('stat-orders');
  const statNewOrders = document.getElementById('stat-new-orders');
  const statRevenue = document.getElementById('stat-revenue');
  const tabProductsCount = document.getElementById('tab-products-count');
  const tabCategoriesCount = document.getElementById('tab-categories-count');
  const tabOrdersCount = document.getElementById('tab-orders-count');

  const productCount = adminState.products.length;
  const categoryCount = adminState.categories.length;
  const orderCount = adminState.orders.length;
  const newOrderCount = adminState.orders.filter(
    (order) => String(order.status || 'new').toLowerCase() === 'new'
  ).length;
  const totalRevenue = adminState.orders.reduce((sum, order) => {
    const value = Number(order.total);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  if (statProducts) statProducts.textContent = String(productCount);
  if (statOrders) statOrders.textContent = String(orderCount);
  if (statNewOrders) statNewOrders.textContent = String(newOrderCount);
  if (statRevenue) statRevenue.textContent = formatUSD(totalRevenue);
  if (tabProductsCount) tabProductsCount.textContent = String(productCount);
  if (tabCategoriesCount) tabCategoriesCount.textContent = String(categoryCount);
  if (tabOrdersCount) tabOrdersCount.textContent = String(orderCount);
}

/* =========================================================
   PRODUCTS: LIST, ADD, EDIT, DELETE & PHOTO UPLOAD
   ========================================================= */
function populateCategorySelect(selectedCategory = '') {
  const select = document.getElementById('product-category');
  if (!select) return;

  const dbOptions = Array.isArray(adminState.categories)
    ? adminState.categories
        .filter((cat) => cat && cat.slug)
        .map((cat) => ({
          value: String(cat.slug).trim(),
          label: String(cat.name || cat.slug).trim(),
        }))
    : [];

  const fallbackOptions =
    typeof CATEGORIES !== 'undefined' && Array.isArray(CATEGORIES)
      ? CATEGORIES.map((cat) => ({ value: cat.id, label: cat.title }))
      : [
          { value: 'regular-fit', label: 'Regular Fit' },
          { value: 'oversized', label: 'Oversized' },
          { value: 'graphic', label: 'Graphic Tees' },
          { value: 'polo', label: 'Polo' },
          { value: 'hoodies', label: 'Hoodies' },
          { value: 'trousers', label: 'Trousers' },
          { value: 'shorts', label: 'Shorts' },
          { value: 'casual', label: 'Casual Layers' },
        ];

  const options = dbOptions.length > 0 ? [...dbOptions] : [...fallbackOptions];
  const trimmedSelected = String(selectedCategory || '').trim();

  if (
    trimmedSelected &&
    !options.some((opt) => opt.value.toLowerCase() === trimmedSelected.toLowerCase())
  ) {
    options.push({
      value: trimmedSelected,
      label: `${getCategoryDisplayName(trimmedSelected)} (not in categories)`,
    });
  }

  select.innerHTML = options
    .map((opt) => `<option value="${escapeHtml(opt.value)}">${escapeHtml(opt.label)}</option>`)
    .join('');

  if (trimmedSelected) {
    const match = options.find((opt) => opt.value.toLowerCase() === trimmedSelected.toLowerCase());
    select.value = match ? match.value : options[0].value;
  }
}

async function loadProducts() {
  const tbody = document.getElementById('products-table-body');
  if (tbody && adminState.products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-state">Loading products…</td></tr>';
  }

  try {
    let { data, error } = await adminState.supabase
      .from('products')
      .select('id, name, price, category, image_url, created_at')
      .order('created_at', { ascending: false });

    // Fallback if created_at column is absent
    if (error && /created_at/i.test(error.message || '')) {
      ({ data, error } = await adminState.supabase
        .from('products')
        .select('id, name, price, category, image_url'));
    }

    if (error) {
      throw error;
    }

    adminState.products = Array.isArray(data) ? data : [];
    renderProductsTable();
    return true;
  } catch (error) {
    const message = getErrorMessage(error, 'Failed to load products.');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-state"><strong>Could not load products</strong>${escapeHtml(message)}</td></tr>`;
    }
    showBanner(`Products error: ${message}`, 'error');
    return false;
  }
}

function renderProductsTable() {
  const tbody = document.getElementById('products-table-body');
  if (!tbody) return;

  if (adminState.products.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="table-state">
          <strong>No products found</strong>
          Use the form to add your first NIFFY product.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = adminState.products
    .map((product, index) => {
      const idStr = product.id != null ? String(product.id) : '';
      const rawUrl = typeof product.image_url === 'string' ? product.image_url.trim() : '';
      const safeUrl = safeImageUrl(rawUrl);
      const thumbSrc = safeUrl || FALLBACK_PLACEHOLDER;
      const isEditing =
        adminState.editingProductId !== null &&
        String(adminState.editingProductId) === idStr;

      const urlCell = safeUrl
        ? `<a href="${escapeHtml(safeUrl)}" class="url-link" target="_blank" rel="noopener" title="${escapeHtml(rawUrl)}">${escapeHtml(rawUrl)}</a>`
        : '<span style="color: var(--text-muted); font-size: 0.8rem;">None</span>';

      return `
        <tr class="${isEditing ? 'is-editing' : ''}">
          <td>
            <img
              src="${escapeHtml(thumbSrc)}"
              alt="${escapeHtml(product.name || 'Product')}"
              class="product-thumb"
              loading="lazy"
            />
          </td>
          <td><span class="cell-id" title="${escapeHtml(idStr)}">${escapeHtml(idStr || '—')}</span></td>
          <td class="cell-name">${escapeHtml(product.name || 'Untitled')}</td>
          <td class="cell-price">${escapeHtml(formatUSD(product.price))}</td>
          <td><span class="category-chip">${escapeHtml(getCategoryDisplayName(product.category))}</span></td>
          <td>${urlCell}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-action="edit" data-index="${index}">
                Edit
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-index="${index}">
                Delete
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('.product-thumb').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_PLACEHOLDER) {
        img.src = FALLBACK_PLACEHOLDER;
      }
    });
  });
}

function handleProductsTableClick(event) {
  const button = event.target.closest('button[data-action]');
  if (!button) return;

  const index = Number(button.dataset.index);
  const product = adminState.products[index];
  if (!product) return;

  if (button.dataset.action === 'edit') {
    startEditProduct(product);
  } else if (button.dataset.action === 'delete') {
    deleteProduct(product, button);
  }
}

function startEditProduct(product) {
  revokePreviewObjectUrl();
  adminState.editingProductId = product.id;
  adminState.existingImageUrl =
    typeof product.image_url === 'string' ? product.image_url.trim() : '';
  adminState.selectedFile = null;

  const fileInput = document.getElementById('product-photo');
  if (fileInput) fileInput.value = '';

  const idInput = document.getElementById('product-id');
  const nameInput = document.getElementById('product-name');
  const priceInput = document.getElementById('product-price');
  const urlInput = document.getElementById('product-image-url');
  const formTitle = document.getElementById('product-form-title');
  const formMode = document.getElementById('product-form-mode');
  const submitBtn = document.getElementById('product-submit-btn');
  const cancelBtn = document.getElementById('product-cancel-btn');

  if (idInput) idInput.value = product.id != null ? String(product.id) : '';
  if (nameInput) nameInput.value = product.name || '';
  if (priceInput) priceInput.value = product.price != null ? String(product.price) : '';
  populateCategorySelect(product.category || '');
  if (urlInput) urlInput.value = adminState.existingImageUrl;

  if (formTitle) formTitle.textContent = 'Edit Product';
  if (formMode) formMode.textContent = `Editing`;
  if (submitBtn) submitBtn.textContent = 'Update Product';
  if (cancelBtn) cancelBtn.hidden = false;

  syncPreviewFromState();
  renderProductsTable();

  nameInput?.focus();
  nameInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetProductForm() {
  revokePreviewObjectUrl();
  adminState.editingProductId = null;
  adminState.existingImageUrl = '';
  adminState.selectedFile = null;

  const form = document.getElementById('product-form');
  form?.reset();

  const idInput = document.getElementById('product-id');
  const formTitle = document.getElementById('product-form-title');
  const formMode = document.getElementById('product-form-mode');
  const submitBtn = document.getElementById('product-submit-btn');
  const cancelBtn = document.getElementById('product-cancel-btn');

  if (idInput) idInput.value = '';
  populateCategorySelect();
  if (formTitle) formTitle.textContent = 'Add Product';
  if (formMode) formMode.textContent = 'New';
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Save Product';
  }
  if (cancelBtn) cancelBtn.hidden = true;

  syncPreviewFromState();
  renderProductsTable();
}

function revokePreviewObjectUrl() {
  if (adminState.previewObjectUrl) {
    URL.revokeObjectURL(adminState.previewObjectUrl);
    adminState.previewObjectUrl = null;
  }
}

function handlePhotoPicked(event) {
  const file = event.target.files?.[0] || null;
  revokePreviewObjectUrl();

  if (!file) {
    adminState.selectedFile = null;
    syncPreviewFromState();
    return;
  }

  if (!file.type || !file.type.startsWith('image/')) {
    event.target.value = '';
    adminState.selectedFile = null;
    syncPreviewFromState();
    showBanner('Please pick a valid image file (JPEG, PNG, WebP, etc.).', 'error');
    return;
  }

  if (file.size > MAX_IMAGE_BYTES) {
    event.target.value = '';
    adminState.selectedFile = null;
    syncPreviewFromState();
    showBanner('Image file is too large. Please choose an image under 10 MB.', 'error');
    return;
  }

  adminState.selectedFile = file;
  adminState.previewObjectUrl = URL.createObjectURL(file);
  syncPreviewFromState();
}

function clearPickedPhoto() {
  revokePreviewObjectUrl();
  adminState.selectedFile = null;
  const fileInput = document.getElementById('product-photo');
  if (fileInput) fileInput.value = '';
  syncPreviewFromState();
}

function syncPreviewFromState() {
  const previewImg = document.getElementById('product-image-preview');
  const previewLabel = document.getElementById('product-preview-label');
  const clearBtn = document.getElementById('clear-photo-btn');
  const urlInput = document.getElementById('product-image-url');

  if (!previewImg || !previewLabel || !clearBtn) return;

  previewImg.onerror = () => {
    if (previewImg.src !== FALLBACK_PLACEHOLDER) {
      previewImg.src = FALLBACK_PLACEHOLDER;
    }
  };

  if (adminState.selectedFile && adminState.previewObjectUrl) {
    previewImg.src = adminState.previewObjectUrl;
    const sizeKb = Math.max(1, Math.round(adminState.selectedFile.size / 1024));
    previewLabel.textContent = `Ready to upload: ${adminState.selectedFile.name} (${sizeKb} KB)`;
    clearBtn.hidden = false;
    return;
  }

  clearBtn.hidden = true;

  const manualUrl = safeImageUrl(urlInput?.value || '');
  if (manualUrl) {
    previewImg.src = manualUrl;
    previewLabel.textContent = 'Using image URL';
    return;
  }

  const existingUrl = safeImageUrl(adminState.existingImageUrl);
  if (existingUrl) {
    previewImg.src = existingUrl;
    previewLabel.textContent = 'Keeping current product image';
    return;
  }

  previewImg.src = FALLBACK_PLACEHOLDER;
  previewLabel.textContent = 'No image selected';
}

function buildUniqueImageFilename(file) {
  const mimeToExt = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'image/avif': 'avif',
  };

  let ext = '';
  const nameMatch = String(file.name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  if (nameMatch && /^[a-z0-9]{2,5}$/.test(nameMatch[1])) {
    ext = nameMatch[1];
  } else if (mimeToExt[file.type]) {
    ext = mimeToExt[file.type];
  } else {
    ext = 'jpg';
  }

  let uniqueId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  if (window.crypto && typeof window.crypto.randomUUID === 'function') {
    uniqueId = `${Date.now()}-${window.crypto.randomUUID()}`;
  }

  return `${uniqueId}.${ext}`;
}

async function uploadImageToBucket(file, prefix = '') {
  const normalizedPrefix = prefix ? `${prefix.replace(/^\/+|\/+$/g, '')}/` : '';
  const objectPath = `${normalizedPrefix}${buildUniqueImageFilename(file)}`;

  const { data, error } = await adminState.supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (error) {
    throw new Error(`Image upload failed: ${getErrorMessage(error, 'Check bucket permissions.')}`);
  }

  const path = data?.path || objectPath;
  const { data: urlData } = adminState.supabase.storage
    .from(PRODUCT_IMAGES_BUCKET)
    .getPublicUrl(path);

  const publicUrl = urlData?.publicUrl;
  if (!publicUrl) {
    throw new Error('Image uploaded, but could not retrieve its public URL.');
  }

  return publicUrl;
}

async function uploadProductImage(file) {
  return uploadImageToBucket(file, '');
}

async function uploadCategoryImage(file) {
  return uploadImageToBucket(file, 'categories');
}

async function handleProductSubmit(event) {
  event.preventDefault();

  const nameInput = document.getElementById('product-name');
  const priceInput = document.getElementById('product-price');
  const categorySelect = document.getElementById('product-category');
  const urlInput = document.getElementById('product-image-url');
  const submitBtn = document.getElementById('product-submit-btn');

  const name = nameInput?.value.trim() || '';
  const priceRaw = priceInput?.value.trim() || '';
  const price = Number(priceRaw);
  const category = categorySelect?.value.trim() || '';
  const manualUrl = urlInput?.value.trim() || '';

  if (!name) {
    showBanner('Product name is required.', 'error');
    nameInput?.focus();
    return;
  }

  if (priceRaw === '' || !Number.isFinite(price) || price < 0) {
    showBanner('Please enter a valid price (0 or higher).', 'error');
    priceInput?.focus();
    return;
  }

  if (!category) {
    showBanner('Please select a product category.', 'error');
    categorySelect?.focus();
    return;
  }

  if (!adminState.selectedFile && manualUrl && !safeImageUrl(manualUrl)) {
    showBanner('Please enter a valid image URL starting with https://, http://, or assets/.', 'error');
    urlInput?.focus();
    return;
  }

  const isEditing = adminState.editingProductId !== null;
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = adminState.selectedFile ? 'Uploading photo…' : 'Saving…';
  }

  try {
    let imageUrl = null;

    if (adminState.selectedFile) {
      imageUrl = await uploadProductImage(adminState.selectedFile);
      if (submitBtn) submitBtn.textContent = 'Saving product…';
    } else if (isEditing) {
      // Keep existing image_url if no new photo was picked and manual field is empty
      imageUrl = manualUrl || adminState.existingImageUrl || null;
    } else {
      imageUrl = manualUrl || null;
    }

    const payload = {
      name,
      price,
      category,
      image_url: imageUrl,
    };

    if (isEditing) {
      const { data: updatedRows, error } = await adminState.supabase
        .from('products')
        .update(payload)
        .eq('id', adminState.editingProductId)
        .select('id');

      if (error) throw error;
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        throw new Error('No product row was updated. Check your Supabase RLS update policy.');
      }
      showBanner(`Updated "${name}" successfully.`, 'success');
    } else {
      const { data: insertedRows, error } = await adminState.supabase
        .from('products')
        .insert([payload])
        .select('id');

      if (error) throw error;
      if (!Array.isArray(insertedRows) || insertedRows.length === 0) {
        throw new Error('Product was not created. Check your Supabase RLS insert policy.');
      }
      showBanner(`Added "${name}" successfully.`, 'success');
    }

    resetProductForm();
    await loadProducts();
    renderCategoriesTable();
    renderStats();
  } catch (error) {
    showBanner(getErrorMessage(error, 'Could not save product.'), 'error');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = isEditing ? 'Update Product' : 'Save Product';
    }
  }
}

async function deleteProduct(product, buttonEl) {
  const displayName = product.name || 'this product';
  const confirmed = window.confirm(
    `Delete "${displayName}"? This will remove it from the Supabase products table.`
  );
  if (!confirmed) return;

  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Deleting…';
  }

  try {
    const { data: deletedRows, error } = await adminState.supabase
      .from('products')
      .delete()
      .eq('id', product.id)
      .select('id');

    if (error) throw error;
    if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
      throw new Error('No product row was deleted. Check your Supabase RLS delete policy.');
    }

    if (
      adminState.editingProductId !== null &&
      String(adminState.editingProductId) === String(product.id)
    ) {
      resetProductForm();
    }

    showBanner(`Deleted "${displayName}".`, 'success');
    await loadProducts();
    renderCategoriesTable();
    renderStats();
  } catch (error) {
    showBanner(`Delete failed: ${getErrorMessage(error, 'Check delete permissions.')}`, 'error');
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = 'Delete';
    }
  }
}

/* =========================================================
   CATEGORIES: LIST, ADD, EDIT, DELETE & PHOTO UPLOAD
   ========================================================= */
function getNextCategorySortOrder() {
  if (!Array.isArray(adminState.categories) || adminState.categories.length === 0) return 1;
  const maxOrder = adminState.categories.reduce((max, cat) => {
    const val = Number(cat.sort_order);
    return Number.isFinite(val) ? Math.max(max, val) : max;
  }, 0);
  return maxOrder + 1;
}

async function loadCategories() {
  const tbody = document.getElementById('categories-table-body');
  if (tbody && adminState.categories.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="table-state">Loading categories…</td></tr>';
  }

  const productCategorySelect = document.getElementById('product-category');
  const currentSelectedCategory = productCategorySelect?.value || '';

  try {
    let { data, error } = await adminState.supabase
      .from('categories')
      .select('id, name, slug, image_url, sort_order, created_at')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error && /created_at/i.test(error.message || '')) {
      ({ data, error } = await adminState.supabase
        .from('categories')
        .select('id, name, slug, image_url, sort_order')
        .order('sort_order', { ascending: true }));
    }

    if (error) {
      throw error;
    }

    adminState.categories = Array.isArray(data) ? data : [];
    const shouldPreserveSelection =
      adminState.editingProductId !== null ||
      (currentSelectedCategory &&
        adminState.categories.some(
          (cat) => String(cat.slug || '').trim().toLowerCase() === currentSelectedCategory.trim().toLowerCase()
        ));
    populateCategorySelect(shouldPreserveSelection ? currentSelectedCategory : '');
    renderCategoriesTable();
    return true;
  } catch (error) {
    const message = getErrorMessage(error, 'Failed to load categories.');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="table-state"><strong>Could not load categories</strong>${escapeHtml(message)}</td></tr>`;
    }
    showBanner(`Categories error: ${message}`, 'error');
    return false;
  }
}

function renderCategoriesTable() {
  const tbody = document.getElementById('categories-table-body');
  if (!tbody) return;

  if (adminState.categories.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="6" class="table-state">
          <strong>No categories found</strong>
          Use the form to add your first Shop by Category card.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = adminState.categories
    .map((category, index) => {
      const idStr = category.id != null ? String(category.id) : '';
      const slug = typeof category.slug === 'string' ? category.slug.trim() : '';
      const rawUrl = typeof category.image_url === 'string' ? category.image_url.trim() : '';
      const safeCustomUrl = safeImageUrl(rawUrl);
      const fallbackSlugImg = safeImageUrl(getFallbackCategoryImage(slug));
      const thumbSrc = safeCustomUrl || fallbackSlugImg || FALLBACK_PLACEHOLDER;
      const productCount = getProductCountForCategory(slug);
      const isEditing =
        adminState.editingCategoryId !== null &&
        String(adminState.editingCategoryId) === idStr;
      const sortOrderVal = Number.isFinite(Number(category.sort_order))
        ? Number(category.sort_order)
        : 0;

      return `
        <tr class="${isEditing ? 'is-editing' : ''}">
          <td>
            <img
              src="${escapeHtml(thumbSrc)}"
              alt="${escapeHtml(category.name || slug || 'Category')}"
              class="product-thumb"
              loading="lazy"
            />
          </td>
          <td class="cell-price">${escapeHtml(String(sortOrderVal))}</td>
          <td class="cell-name">${escapeHtml(category.name || 'Untitled')}</td>
          <td><span class="cell-id" title="${escapeHtml(slug)}">${escapeHtml(slug || '—')}</span></td>
          <td>
            <span class="category-chip">${escapeHtml(`${productCount} ${productCount === 1 ? 'product' : 'products'}`)}</span>
          </td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn btn-outline btn-sm" data-cat-action="edit" data-index="${index}">
                Edit
              </button>
              <button type="button" class="btn btn-danger btn-sm" data-cat-action="delete" data-index="${index}">
                Delete
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  tbody.querySelectorAll('.product-thumb').forEach((img) => {
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_PLACEHOLDER) {
        img.src = FALLBACK_PLACEHOLDER;
      }
    });
  });
}

function handleCategoriesTableClick(event) {
  const button = event.target.closest('button[data-cat-action]');
  if (!button) return;

  const index = Number(button.dataset.index);
  const category = adminState.categories[index];
  if (!category) return;

  if (button.dataset.catAction === 'edit') {
    startEditCategory(category);
  } else if (button.dataset.catAction === 'delete') {
    deleteCategory(category, button);
  }
}

function handleCategoryNameInput(event) {
  if (adminState.editingCategoryId !== null) return;
  if (adminState.categorySlugManuallyEdited) return;
  const slugInput = document.getElementById('category-slug');
  if (slugInput) {
    slugInput.value = slugifyCategoryName(event.target.value);
  }
}

function handleCategorySlugInput(event) {
  if (adminState.editingCategoryId !== null) return;
  const raw = event.target.value;
  adminState.categorySlugManuallyEdited = raw.trim().length > 0;
}

function startEditCategory(category) {
  revokeCategoryPreviewObjectUrl();
  adminState.editingCategoryId = category.id;
  adminState.editingCategorySlug =
    typeof category.slug === 'string' ? category.slug.trim() : '';
  adminState.existingCategoryImageUrl =
    typeof category.image_url === 'string' ? category.image_url.trim() : '';
  adminState.selectedCategoryFile = null;
  adminState.categorySlugManuallyEdited = false;

  const fileInput = document.getElementById('category-photo');
  if (fileInput) fileInput.value = '';

  const idInput = document.getElementById('category-id');
  const nameInput = document.getElementById('category-name');
  const slugInput = document.getElementById('category-slug');
  const slugHint = document.getElementById('category-slug-hint');
  const sortOrderInput = document.getElementById('category-sort-order');
  const urlInput = document.getElementById('category-image-url');
  const formTitle = document.getElementById('category-form-title');
  const formMode = document.getElementById('category-form-mode');
  const submitBtn = document.getElementById('category-submit-btn');
  const cancelBtn = document.getElementById('category-cancel-btn');

  if (idInput) idInput.value = category.id != null ? String(category.id) : '';
  if (nameInput) nameInput.value = category.name || '';
  if (slugInput) {
    slugInput.value = adminState.editingCategorySlug;
    slugInput.disabled = true;
  }
  if (slugHint) {
    slugHint.textContent = 'Slug is locked for existing categories so linked products stay connected.';
  }
  if (sortOrderInput) {
    sortOrderInput.value =
      category.sort_order != null && Number.isFinite(Number(category.sort_order))
        ? String(category.sort_order)
        : '0';
  }
  if (urlInput) urlInput.value = adminState.existingCategoryImageUrl;

  if (formTitle) formTitle.textContent = 'Edit Category';
  if (formMode) formMode.textContent = 'Editing';
  if (submitBtn) submitBtn.textContent = 'Update Category';
  if (cancelBtn) cancelBtn.hidden = false;

  syncCategoryPreviewFromState();
  renderCategoriesTable();

  nameInput?.focus();
  nameInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function resetCategoryForm() {
  revokeCategoryPreviewObjectUrl();
  adminState.editingCategoryId = null;
  adminState.editingCategorySlug = '';
  adminState.existingCategoryImageUrl = '';
  adminState.selectedCategoryFile = null;
  adminState.categorySlugManuallyEdited = false;

  const form = document.getElementById('category-form');
  form?.reset();

  const idInput = document.getElementById('category-id');
  const slugInput = document.getElementById('category-slug');
  const slugHint = document.getElementById('category-slug-hint');
  const sortOrderInput = document.getElementById('category-sort-order');
  const formTitle = document.getElementById('category-form-title');
  const formMode = document.getElementById('category-form-mode');
  const submitBtn = document.getElementById('category-submit-btn');
  const cancelBtn = document.getElementById('category-cancel-btn');

  if (idInput) idInput.value = '';
  if (slugInput) {
    slugInput.value = '';
    slugInput.disabled = false;
  }
  if (slugHint) {
    slugHint.textContent = 'Auto-generated from name (lowercase, hyphens). Cannot be edited after creation.';
  }
  if (sortOrderInput) {
    sortOrderInput.value = String(getNextCategorySortOrder());
  }
  if (formTitle) formTitle.textContent = 'Add Category';
  if (formMode) formMode.textContent = 'New';
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Save Category';
  }
  if (cancelBtn) cancelBtn.hidden = true;

  syncCategoryPreviewFromState();
  renderCategoriesTable();
}

function revokeCategoryPreviewObjectUrl() {
  if (adminState.categoryPreviewObjectUrl) {
    URL.revokeObjectURL(adminState.categoryPreviewObjectUrl);
    adminState.categoryPreviewObjectUrl = null;
  }
}

function handleCategoryPhotoPicked(event) {
  const file = event.target.files?.[0] || null;
  revokeCategoryPreviewObjectUrl();

  if (!file) {
    adminState.selectedCategoryFile = null;
    syncCategoryPreviewFromState();
    return;
  }

  if (!file.type || !file.type.startsWith('image/')) {
    event.target.value = '';
    adminState.selectedCategoryFile = null;
    syncCategoryPreviewFromState();
    showBanner('Please pick a valid image file (JPEG, PNG, WebP, etc.).', 'error');
    return;
  }

  if (file.size > MAX_IMAGE_BYTES) {
    event.target.value = '';
    adminState.selectedCategoryFile = null;
    syncCategoryPreviewFromState();
    showBanner('Image file is too large. Please choose an image under 10 MB.', 'error');
    return;
  }

  adminState.selectedCategoryFile = file;
  adminState.categoryPreviewObjectUrl = URL.createObjectURL(file);
  syncCategoryPreviewFromState();
}

function clearPickedCategoryPhoto() {
  revokeCategoryPreviewObjectUrl();
  adminState.selectedCategoryFile = null;
  const fileInput = document.getElementById('category-photo');
  if (fileInput) fileInput.value = '';
  syncCategoryPreviewFromState();
}

function syncCategoryPreviewFromState() {
  const previewImg = document.getElementById('category-image-preview');
  const previewLabel = document.getElementById('category-preview-label');
  const clearBtn = document.getElementById('category-clear-photo-btn');
  const urlInput = document.getElementById('category-image-url');

  if (!previewImg || !previewLabel || !clearBtn) return;

  previewImg.onerror = () => {
    if (previewImg.src !== FALLBACK_PLACEHOLDER) {
      previewImg.src = FALLBACK_PLACEHOLDER;
    }
  };

  if (adminState.selectedCategoryFile && adminState.categoryPreviewObjectUrl) {
    previewImg.src = adminState.categoryPreviewObjectUrl;
    const sizeKb = Math.max(1, Math.round(adminState.selectedCategoryFile.size / 1024));
    previewLabel.textContent = `Ready to upload: ${adminState.selectedCategoryFile.name} (${sizeKb} KB)`;
    clearBtn.hidden = false;
    return;
  }

  clearBtn.hidden = true;

  const manualUrl = safeImageUrl(urlInput?.value || '');
  if (manualUrl) {
    previewImg.src = manualUrl;
    previewLabel.textContent = 'Using image URL';
    return;
  }

  const existingUrl = safeImageUrl(adminState.existingCategoryImageUrl);
  if (existingUrl) {
    previewImg.src = existingUrl;
    previewLabel.textContent = 'Keeping current category image';
    return;
  }

  const fallbackSlugImg =
    adminState.editingCategoryId !== null
      ? safeImageUrl(getFallbackCategoryImage(adminState.editingCategorySlug))
      : '';
  if (fallbackSlugImg) {
    previewImg.src = fallbackSlugImg;
    previewLabel.textContent = 'Using default image for this slug';
    return;
  }

  previewImg.src = FALLBACK_PLACEHOLDER;
  previewLabel.textContent = 'No image selected';
}

async function handleCategorySubmit(event) {
  event.preventDefault();

  const nameInput = document.getElementById('category-name');
  const slugInput = document.getElementById('category-slug');
  const sortOrderInput = document.getElementById('category-sort-order');
  const urlInput = document.getElementById('category-image-url');
  const submitBtn = document.getElementById('category-submit-btn');

  const isEditing = adminState.editingCategoryId !== null;
  const name = nameInput?.value.trim() || '';
  const slug = isEditing
    ? adminState.editingCategorySlug
    : slugifyCategoryName(slugInput?.value || name);
  const sortOrderRaw = sortOrderInput?.value.trim() ?? '';
  const sortOrder = sortOrderRaw === '' ? 0 : Number(sortOrderRaw);
  const manualUrl = urlInput?.value.trim() || '';

  if (!name) {
    showBanner('Category name is required.', 'error');
    nameInput?.focus();
    return;
  }

  if (!isEditing) {
    if (!slug) {
      showBanner('Please enter a valid category slug (letters, numbers, hyphens).', 'error');
      slugInput?.focus();
      return;
    }
    if (slugInput) slugInput.value = slug;
  }

  if (!Number.isFinite(sortOrder) || !Number.isInteger(sortOrder)) {
    showBanner('Sort order must be a whole number (e.g. 1, 2, 3).', 'error');
    sortOrderInput?.focus();
    return;
  }

  if (!adminState.selectedCategoryFile && manualUrl && !safeImageUrl(manualUrl)) {
    showBanner('Please enter a valid image URL starting with https://, http://, or assets/.', 'error');
    urlInput?.focus();
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = adminState.selectedCategoryFile ? 'Uploading photo…' : 'Saving…';
  }

  try {
    let imageUrl = null;

    if (adminState.selectedCategoryFile) {
      imageUrl = await uploadCategoryImage(adminState.selectedCategoryFile);
      if (submitBtn) submitBtn.textContent = 'Saving category…';
    } else if (isEditing) {
      imageUrl = manualUrl || adminState.existingCategoryImageUrl || null;
    } else {
      imageUrl = manualUrl || null;
    }

    if (isEditing) {
      const payload = {
        name,
        sort_order: sortOrder,
        image_url: imageUrl,
      };

      const { data: updatedRows, error } = await adminState.supabase
        .from('categories')
        .update(payload)
        .eq('id', adminState.editingCategoryId)
        .select('id');

      if (error) throw error;
      if (!Array.isArray(updatedRows) || updatedRows.length === 0) {
        throw new Error('No category row was updated. Check your Supabase RLS update policy.');
      }
      showBanner(`Updated category "${name}" successfully.`, 'success');
    } else {
      const payload = {
        name,
        slug,
        sort_order: sortOrder,
        image_url: imageUrl,
      };

      const { data: insertedRows, error } = await adminState.supabase
        .from('categories')
        .insert([payload])
        .select('id');

      if (error) {
        if (/duplicate|unique/i.test(error.message || '') || error.code === '23505') {
          throw new Error(`A category with slug "${slug}" already exists.`);
        }
        throw error;
      }
      if (!Array.isArray(insertedRows) || insertedRows.length === 0) {
        throw new Error('Category was not created. Check your Supabase RLS insert policy.');
      }
      showBanner(`Added category "${name}" (${slug}) successfully.`, 'success');
    }

    await loadCategories();
    resetCategoryForm();
    renderProductsTable();
    renderStats();
  } catch (error) {
    showBanner(getErrorMessage(error, 'Could not save category.'), 'error');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = isEditing ? 'Update Category' : 'Save Category';
    }
  }
}

async function deleteCategory(category, buttonEl) {
  const displayName = category.name || category.slug || 'this category';
  const slug = category.slug || '';
  const productCount = getProductCountForCategory(slug);
  const countLine =
    productCount === 1
      ? '1 product currently uses this category.'
      : `${productCount} products currently use this category.`;

  const confirmed = window.confirm(
    `Delete category "${displayName}" (${slug})?\n\n${countLine} Products in this category will keep their category value, but they will lose their Shop by Category card on the storefront.`
  );
  if (!confirmed) return;

  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Deleting…';
  }

  try {
    const { data: deletedRows, error } = await adminState.supabase
      .from('categories')
      .delete()
      .eq('id', category.id)
      .select('id');

    if (error) throw error;
    if (!Array.isArray(deletedRows) || deletedRows.length === 0) {
      throw new Error('No category row was deleted. Check your Supabase RLS delete policy.');
    }

    if (
      adminState.editingCategoryId !== null &&
      String(adminState.editingCategoryId) === String(category.id)
    ) {
      resetCategoryForm();
    }

    showBanner(`Deleted category "${displayName}".`, 'success');
    await loadCategories();
    renderProductsTable();
    renderStats();
  } catch (error) {
    showBanner(`Delete failed: ${getErrorMessage(error, 'Check delete permissions.')}`, 'error');
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = 'Delete';
    }
  }
}

/* =========================================================
   ORDERS: LIST & STATUS UPDATES
   ========================================================= */
async function loadOrders() {
  const tbody = document.getElementById('orders-table-body');
  if (tbody && adminState.orders.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="table-state">Loading orders…</td></tr>';
  }

  try {
    let { data, error } = await adminState.supabase
      .from('orders')
      .select('id, customer_name, phone, items, total, status, payment_reference, created_at')
      .order('created_at', { ascending: false });

    // Fallback if payment_reference column is absent
    if (error && /payment_reference/i.test(error.message || '')) {
      ({ data, error } = await adminState.supabase
        .from('orders')
        .select('id, customer_name, phone, items, total, status, created_at')
        .order('created_at', { ascending: false }));
    }

    if (error) {
      throw error;
    }

    adminState.orders = Array.isArray(data) ? data : [];
    renderOrdersTable();
    return true;
  } catch (error) {
    const message = getErrorMessage(error, 'Failed to load orders.');
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="7" class="table-state"><strong>Could not load orders</strong>${escapeHtml(message)}</td></tr>`;
    }
    showBanner(`Orders error: ${message}`, 'error');
    return false;
  }
}

function formatOrderItemsHtml(rawItems) {
  let items = rawItems;

  if (typeof rawItems === 'string') {
    const trimmed = rawItems.trim();
    if (!trimmed) return '<span style="color: var(--text-muted);">—</span>';
    try {
      items = JSON.parse(trimmed);
    } catch {
      return `<div class="order-item-line">${escapeHtml(trimmed)}</div>`;
    }
  }

  if (Array.isArray(items)) {
    if (items.length === 0) {
      return '<span style="color: var(--text-muted);">—</span>';
    }
    return items
      .map((item) => {
        if (typeof item === 'string') {
          return `<div class="order-item-line">${escapeHtml(item)}</div>`;
        }
        if (item && typeof item === 'object') {
          const name = item.name || item.title || item.product_name || 'Item';
          const qty = item.qty ?? item.quantity ?? 1;
          const details = [
            item.size ? `Size ${item.size}` : '',
            item.color ? String(item.color) : '',
          ]
            .filter(Boolean)
            .join(' · ');
          const priceText =
            item.price !== undefined && item.price !== null && Number.isFinite(Number(item.price))
              ? ` (${formatUSD(item.price)})`
              : '';

          return `<div class="order-item-line"><strong>${escapeHtml(qty)}× ${escapeHtml(name)}</strong>${details ? ` — ${escapeHtml(details)}` : ''}${escapeHtml(priceText)}</div>`;
        }
        return `<div class="order-item-line">${escapeHtml(String(item))}</div>`;
      })
      .join('');
  }

  if (items && typeof items === 'object') {
    return `<div class="order-item-line">${escapeHtml(JSON.stringify(items))}</div>`;
  }

  return '<span style="color: var(--text-muted);">—</span>';
}

function renderOrdersTable() {
  const tbody = document.getElementById('orders-table-body');
  if (!tbody) return;

  if (adminState.orders.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="table-state">
          <strong>No orders yet</strong>
          Customer orders saved to Supabase will appear here newest first.
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = adminState.orders
    .map((order, index) => {
      const currentStatus = String(order.status || 'new').trim().toLowerCase();
      const statusOptions = [...ORDER_STATUSES];
      if (currentStatus && !statusOptions.includes(currentStatus)) {
        statusOptions.unshift(currentStatus);
      }
      const canUpdate = order.id !== undefined && order.id !== null;
      const safeDataStatus = ORDER_STATUSES.includes(currentStatus) ? currentStatus : 'new';
      const paymentRef = typeof order.payment_reference === 'string' ? order.payment_reference.trim() : '';

      return `
        <tr>
          <td class="order-date">${escapeHtml(formatDateTime(order.created_at))}</td>
          <td class="cell-name">${escapeHtml(order.customer_name || '—')}</td>
          <td>${escapeHtml(order.phone || '—')}</td>
          <td><div class="order-items-list">${formatOrderItemsHtml(order.items)}</div></td>
          <td class="cell-price">${escapeHtml(formatUSD(order.total))}</td>
          <td><span class="cell-id" title="${escapeHtml(paymentRef)}">${escapeHtml(paymentRef || '—')}</span></td>
          <td>
            <select
              class="status-select"
              data-index="${index}"
              data-status="${escapeHtml(safeDataStatus)}"
              aria-label="Order status for ${escapeHtml(order.customer_name || 'customer')}"
              ${canUpdate ? '' : 'disabled'}
            >
              ${statusOptions
                .map(
                  (status) =>
                    `<option value="${escapeHtml(status)}" ${status === currentStatus ? 'selected' : ''}>${escapeHtml(status)}</option>`
                )
                .join('')}
            </select>
          </td>
        </tr>
      `;
    })
    .join('');
}

async function handleOrdersTableChange(event) {
  const select = event.target.closest('select.status-select');
  if (!select) return;

  const index = Number(select.dataset.index);
  const order = adminState.orders[index];
  if (!order || order.id === undefined || order.id === null) return;

  const previousStatus = String(order.status || 'new').trim().toLowerCase();
  const nextStatus = select.value;

  if (nextStatus === previousStatus) return;

  select.disabled = true;

  try {
    const { data, error } = await adminState.supabase
      .from('orders')
      .update({ status: nextStatus })
      .eq('id', order.id)
      .select('id, status');

    if (error) throw error;

    if (!Array.isArray(data) || data.length === 0) {
      throw new Error('No order row was updated. Check your Supabase RLS update policy.');
    }

    order.status = nextStatus;
    select.dataset.status = ORDER_STATUSES.includes(nextStatus) ? nextStatus : 'new';
    renderStats();
    showBanner(
      `Order for ${order.customer_name || 'customer'} marked as "${nextStatus}".`,
      'success'
    );
  } catch (error) {
    select.value = previousStatus;
    select.dataset.status = ORDER_STATUSES.includes(previousStatus) ? previousStatus : 'new';
    showBanner(`Could not update order status: ${getErrorMessage(error, 'Unknown error')}`, 'error');
  } finally {
    select.disabled = false;
  }
}
