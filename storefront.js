// ============================================================================
// ShopFlow OMS - Interactive Storefront Controller
// Views: home | product | cart | checkout | confirmation | orders
// ============================================================================

const state = {
    view: "home",
    selectedCategory: null,
    searchQuery: "",
    sortBy: "featured",
    activeProductId: null,
    lastConfirmedOrderId: null,
    authTab: "profile"
};

document.addEventListener("DOMContentLoaded", () => {
    bindGlobalEvents();
    renderApp();
});

function bindGlobalEvents() {
    document.getElementById("nav-toggle").addEventListener("click", () => {
        document.getElementById("nav-links").classList.toggle("open");
    });

    document.getElementById("nav-home-brand").addEventListener("click", () => {
        state.selectedCategory = null;
        state.searchQuery = "";
        document.getElementById("search-input").value = "";
        navigateTo("home");
    });

    document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
        btn.addEventListener("click", () => {
            navigateTo(btn.dataset.view);
            document.getElementById("nav-links").classList.remove("open");
        });
    });

    document.getElementById("search-form").addEventListener("submit", (e) => {
        e.preventDefault();
        state.searchQuery = document.getElementById("search-input").value.trim();
        navigateTo("home");
    });

    document.getElementById("search-input").addEventListener("input", (e) => {
        state.searchQuery = e.target.value.trim();
        if (state.view === "home") renderHomeProductsOnly();
    });

    document.getElementById("account-btn").addEventListener("click", openAuthModal);
    document.getElementById("close-auth-modal").addEventListener("click", closeAuthModal);
    document.getElementById("auth-modal").addEventListener("click", (e) => {
        if (e.target.id === "auth-modal") closeAuthModal();
    });

    document.getElementById("reset-demo-btn").addEventListener("click", () => {
        if (confirm("Reset all products, cart items, and orders back to initial sample data?")) {
            ShopFlowStore.reset();
            state.selectedCategory = null;
            state.searchQuery = "";
            document.getElementById("search-input").value = "";
            navigateTo("home");
            showToast("Sample data restored.", "success");
        }
    });
}

function navigateTo(view, extra = {}) {
    Object.assign(state, extra);
    state.view = view;
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderApp();
}

function showToast(message, type = "default") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type === "error" ? "toast-error" : type === "success" ? "toast-success" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function updateNavbarUI(db) {
    document.getElementById("cart-badge").textContent = ShopFlowStore.getCartCount(db);
    const user = ShopFlowStore.getCurrentUser(db);
    const accountBtn = document.getElementById("account-btn");
    accountBtn.textContent = user ? `Hi, ${user.full_name.split(" ")[0]}` : "Login / Register";

    document.querySelectorAll(".nav-btn[data-view]").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.view === state.view);
    });
}

function renderApp() {
    const db = ShopFlowStore.load();
    updateNavbarUI(db);

    const root = document.getElementById("app-root");
    if (state.view === "home") root.innerHTML = buildHomeView(db);
    else if (state.view === "product") root.innerHTML = buildProductDetailView(db);
    else if (state.view === "cart") root.innerHTML = buildCartView(db);
    else if (state.view === "checkout") root.innerHTML = buildCheckoutView(db);
    else if (state.view === "confirmation") root.innerHTML = buildConfirmationView(db);
    else if (state.view === "orders") root.innerHTML = buildOrdersView(db);

    attachViewHandlers();
}

/* ============================================================================
   1. HOME VIEW (Hero, Trust Strip, Filters, Product Cards)
   ============================================================================ */
function getFilteredProducts(db) {
    let list = db.products.filter((p) => p.is_active);
    if (state.selectedCategory) {
        list = list.filter((p) => p.category_id === state.selectedCategory);
    }
    if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase();
        list = list.filter((p) => {
            const catName = ShopFlowStore.getCategoryName(db, p.category_id).toLowerCase();
            return (
                p.product_name.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q) ||
                catName.includes(q)
            );
        });
    }
    if (state.sortBy === "price_asc") list.sort((a, b) => a.price - b.price);
    else if (state.sortBy === "price_desc") list.sort((a, b) => b.price - a.price);
    else if (state.sortBy === "rating") list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return list;
}

function buildProductCardsMarkup(db, products) {
    if (!products.length) {
        return `
            <div class="card empty-state" style="grid-column: 1 / -1;">
                <h2>No matching products found</h2>
                <p>Try clearing your search keyword or selecting "All Products".</p>
                <button type="button" class="btn btn-primary" id="clear-filters-btn">Reset Filters</button>
            </div>
        `;
    }

    return products.map((p) => {
        const catName = ShopFlowStore.getCategoryName(db, p.category_id);
        let stockBadge = `<span class="badge badge-success">In Stock (${p.stock_quantity})</span>`;
        if (p.stock_quantity === 0) stockBadge = `<span class="badge badge-danger">Out of Stock</span>`;
        else if (p.stock_quantity <= 5) stockBadge = `<span class="badge badge-warning">Only ${p.stock_quantity} left</span>`;

        return `
            <article class="card product-card">
                <div class="product-thumb js-open-product" data-id="${p.product_id}">
                    <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.product_name)}">
                </div>
                <div class="product-body">
                    <div class="product-meta">
                        <span class="category-tag">${escapeHtml(catName)}</span>
                        ${stockBadge}
                    </div>
                    <button type="button" class="product-title js-open-product" data-id="${p.product_id}">
                        ${escapeHtml(p.product_name)}
                    </button>
                    <div class="rating-line">
                        &#9733; ${Number(p.rating || 4.7).toFixed(1)} <span>(${p.reviews_count || 50} reviews)</span>
                    </div>
                    <p class="product-desc">${escapeHtml(p.description)}</p>
                    <div class="product-footer">
                        <span class="price">${ShopFlowStore.formatMoney(p.price)}</span>
                        <div style="display:flex; gap:0.4rem;">
                            <button type="button" class="btn btn-secondary btn-sm js-open-product" data-id="${p.product_id}">Details</button>
                            <button type="button" class="btn btn-primary btn-sm js-add-cart" data-id="${p.product_id}" ${p.stock_quantity === 0 ? "disabled" : ""}>
                                + Cart
                            </button>
                        </div>
                    </div>
                </div>
            </article>
        `;
    }).join("");
}

function buildHomeView(db) {
    const activeCount = db.products.filter((p) => p.is_active).length;
    const products = getFilteredProducts(db);

    return `
        <section class="hero">
            <div>
                <span class="hero-badge">E-Commerce Order Management System</span>
                <h1>Discover Tech, Workspaces &amp; Everyday Essentials</h1>
                <p>Explore realistic catalog items, test real-time inventory cart updates, simulate demo payments, and manage everything from the Admin Dashboard.</p>
                <div class="hero-actions">
                    <button type="button" class="btn btn-success btn-lg" onclick="document.getElementById('catalog-section').scrollIntoView({behavior:'smooth'})">Browse Catalog</button>
                    <a href="admin.html" class="btn btn-secondary btn-lg">Open Admin Dashboard</a>
                </div>
            </div>
            <div class="hero-metrics">
                <div>
                    <div class="hero-stat-val">${activeCount}</div>
                    <div class="hero-stat-lbl">Active Products</div>
                </div>
                <div>
                    <div class="hero-stat-val">${db.categories.length}</div>
                    <div class="hero-stat-lbl">Categories</div>
                </div>
                <div>
                    <div class="hero-stat-val">${db.orders.length}</div>
                    <div class="hero-stat-lbl">Tracked Orders</div>
                </div>
                <div>
                    <div class="hero-stat-val">7 Tables</div>
                    <div class="hero-stat-lbl">MySQL Schema Sync</div>
                </div>
            </div>
        </section>

        <section class="trust-strip">
            <div class="trust-item"><strong>Live Inventory</strong><span>Stock updates automatically on order</span></div>
            <div class="trust-item"><strong>Demo Checkout</strong><span>Test Card, UPI &amp; COD statuses</span></div>
            <div class="trust-item"><strong>Order Tracking</strong><span>Full itemized customer history</span></div>
            <div class="trust-item"><strong>Admin Control</strong><span>Add, edit, archive &amp; fulfill orders</span></div>
        </section>

        <section id="catalog-section">
            <div class="catalog-toolbar">
                <div class="category-bar">
                    <button type="button" class="chip ${!state.selectedCategory ? "active" : ""}" data-cat="">All Products</button>
                    ${db.categories.map((c) => `
                        <button type="button" class="chip ${state.selectedCategory === c.category_id ? "active" : ""}" data-cat="${c.category_id}">
                            ${escapeHtml(c.category_name)}
                        </button>
                    `).join("")}
                </div>
                <div class="sort-wrap">
                    <label for="sort-select">Sort:</label>
                    <select id="sort-select">
                        <option value="featured" ${state.sortBy === "featured" ? "selected" : ""}>Featured</option>
                        <option value="price_asc" ${state.sortBy === "price_asc" ? "selected" : ""}>Price: Low to High</option>
                        <option value="price_desc" ${state.sortBy === "price_desc" ? "selected" : ""}>Price: High to Low</option>
                        <option value="rating" ${state.sortBy === "rating" ? "selected" : ""}>Top Rated</option>
                    </select>
                </div>
            </div>

            <p id="results-meta" style="margin-bottom:1rem; color:var(--text-muted); font-size:0.9rem;">
                Showing <strong>${products.length}</strong> product${products.length === 1 ? "" : "s"}
                ${state.searchQuery ? `for "<strong>${escapeHtml(state.searchQuery)}</strong>"` : ""}
            </p>

            <div class="product-grid" id="home-product-grid">
                ${buildProductCardsMarkup(db, products)}
            </div>
        </section>
    `;
}

function renderHomeProductsOnly() {
    const db = ShopFlowStore.load();
    const products = getFilteredProducts(db);
    const grid = document.getElementById("home-product-grid");
    const meta = document.getElementById("results-meta");
    if (!grid) return;
    grid.innerHTML = buildProductCardsMarkup(db, products);
    if (meta) {
        meta.innerHTML = `Showing <strong>${products.length}</strong> product${products.length === 1 ? "" : "s"}${state.searchQuery ? ` for "<strong>${escapeHtml(state.searchQuery)}</strong>"` : ""}`;
    }
    attachProductCardHandlers();
}

/* ============================================================================
   2. PRODUCT DETAIL VIEW
   ============================================================================ */
function buildProductDetailView(db) {
    const product = db.products.find((p) => p.product_id === state.activeProductId && p.is_active);
    if (!product) {
        return `
            <div class="card empty-state">
                <h2>Product not found</h2>
                <p>This item may have been archived or removed by an administrator.</p>
                <button type="button" class="btn btn-primary" id="back-to-shop-btn">Back to Shop</button>
            </div>
        `;
    }

    const catName = ShopFlowStore.getCategoryName(db, product.category_id);
    const related = db.products
        .filter((p) => p.is_active && p.category_id === product.category_id && p.product_id !== product.product_id)
        .slice(0, 4);

    return `
        <div class="breadcrumb">
            <a href="#home" id="crumb-home">Shop</a> &rsaquo;
            <a href="#cat" id="crumb-cat" data-cat="${product.category_id}">${escapeHtml(catName)}</a> &rsaquo;
            <span>${escapeHtml(product.product_name)}</span>
        </div>

        <section class="card detail-layout">
            <div class="detail-image">
                <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.product_name)}">
            </div>
            <div class="detail-info">
                <div>
                    <span class="category-tag">${escapeHtml(catName)}</span>
                    <h1>${escapeHtml(product.product_name)}</h1>
                    <div class="rating-line" style="margin-top:0.3rem;">
                        &#9733; ${Number(product.rating || 4.7).toFixed(1)} <span>(${product.reviews_count || 50} verified reviews)</span>
                    </div>
                </div>

                <div class="detail-price">${ShopFlowStore.formatMoney(product.price)}</div>

                <div>
                    ${product.stock_quantity === 0
                        ? `<span class="badge badge-danger">Out of Stock</span>`
                        : product.stock_quantity <= 5
                        ? `<span class="badge badge-warning">Low Stock (${product.stock_quantity} left)</span>`
                        : `<span class="badge badge-success">In Stock (${product.stock_quantity} units available)</span>`}
                </div>

                <p style="color:var(--text-muted);">${escapeHtml(product.description)}</p>

                <div class="spec-box">
                    <div><strong>Product ID:</strong> #${product.product_id}</div>
                    <div><strong>Category:</strong> ${escapeHtml(catName)}</div>
                    <div><strong>Shipping:</strong> Free over $100</div>
                    <div><strong>Warranty:</strong> 1-Year Standard</div>
                </div>

                <div style="display:flex; gap:0.75rem; align-items:flex-end; flex-wrap:wrap; margin-top:0.35rem;">
                    <div style="width:105px;">
                        <label for="detail-qty" style="display:block; font-size:0.84rem; font-weight:600; margin-bottom:0.3rem;">Quantity</label>
                        <input id="detail-qty" type="number" class="form-control" min="1" max="${Math.max(1, product.stock_quantity)}" value="1" ${product.stock_quantity === 0 ? "disabled" : ""}>
                    </div>
                    <button type="button" class="btn btn-primary btn-lg" id="detail-add-btn" data-id="${product.product_id}" ${product.stock_quantity === 0 ? "disabled" : ""}>
                        Add to Cart
                    </button>
                    <button type="button" class="btn btn-success btn-lg" id="detail-buy-btn" data-id="${product.product_id}" ${product.stock_quantity === 0 ? "disabled" : ""}>
                        Buy Now
                    </button>
                </div>
            </div>
        </section>

        ${related.length ? `
            <h2 style="margin-bottom:1rem;">More in ${escapeHtml(catName)}</h2>
            <div class="product-grid">
                ${buildProductCardsMarkup(db, related)}
            </div>
        ` : ""}
    `;
}

/* ============================================================================
   3. SHOPPING CART VIEW
   ============================================================================ */
function buildCartView(db) {
    const user = ShopFlowStore.getCurrentUser(db);
    if (!user) {
        return `
            <div class="card empty-state">
                <h2>Please sign in to view your cart</h2>
                <p>The Cart table links each cart item to a logged-in customer.</p>
                <button type="button" class="btn btn-primary" id="prompt-login-btn">Sign In / Switch User</button>
            </div>
        `;
    }

    const { items, subtotal, shipping, total, totalQty } = ShopFlowStore.getCartDetails(db);

    if (!items.length) {
        return `
            <div class="page-header">
                <h1>Shopping Cart (0 items)</h1>
                <button type="button" class="btn btn-secondary" id="back-to-shop-btn">Continue Shopping</button>
            </div>
            <div class="card empty-state">
                <h2>Your shopping cart is empty</h2>
                <p>Add products from the catalog to test cart quantities and checkout.</p>
                <button type="button" class="btn btn-primary" id="empty-shop-btn">Explore Catalog</button>
            </div>
        `;
    }

    const progressPct = Math.min(100, Math.round((subtotal / 100) * 100));

    return `
        <div class="page-header">
            <h1>Shopping Cart (${totalQty} item${totalQty === 1 ? "" : "s"})</h1>
            <div style="display:flex; gap:0.55rem;">
                <button type="button" class="btn btn-secondary" id="clear-cart-btn">Clear Cart</button>
                <button type="button" class="btn btn-secondary" id="back-to-shop-btn">Continue Shopping</button>
            </div>
        </div>

        <div class="two-col-layout">
            <div class="card">
                ${items.map((item) => `
                    <div class="cart-item">
                        <img src="${escapeHtml(item.product.image_url)}" alt="${escapeHtml(item.product.product_name)}">
                        <div>
                            <span class="category-tag">${escapeHtml(item.category_name)}</span>
                            <div>
                                <button type="button" class="product-title js-open-product" data-id="${item.product_id}">
                                    ${escapeHtml(item.product.product_name)}
                                </button>
                            </div>
                            <div style="color:var(--text-muted); font-size:0.88rem;">
                                ${ShopFlowStore.formatMoney(item.product.price)} each &middot; ${item.product.stock_quantity} in stock
                            </div>
                            <div style="margin-top:0.65rem; display:flex; gap:0.5rem; align-items:center; flex-wrap:wrap;">
                                <div class="qty-stepper">
                                    <button type="button" class="btn btn-secondary btn-sm js-cart-step" data-cart-id="${item.cart_id}" data-delta="-1">-</button>
                                    <input type="number" class="js-cart-input" data-cart-id="${item.cart_id}" min="1" max="${item.product.stock_quantity}" value="${item.quantity}">
                                    <button type="button" class="btn btn-secondary btn-sm js-cart-step" data-cart-id="${item.cart_id}" data-delta="1">+</button>
                                </div>
                                <button type="button" class="btn btn-danger btn-sm js-cart-remove" data-cart-id="${item.cart_id}">Remove</button>
                            </div>
                        </div>
                        <div style="font-weight:800; font-size:1.1rem;">
                            ${ShopFlowStore.formatMoney(item.line_total)}
                        </div>
                    </div>
                `).join("")}
            </div>

            <aside class="card summary-card">
                <h2 style="margin-bottom:0.85rem;">Order Summary</h2>
                <div style="font-size:0.84rem; color:var(--text-muted);">
                    ${subtotal >= 100
                        ? `<strong style="color:var(--success);">You unlocked Free Express Shipping!</strong>`
                        : `Add <strong>${ShopFlowStore.formatMoney(100 - subtotal)}</strong> more for Free Shipping.`}
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%;"></div></div>

                <div class="summary-row"><span>Subtotal</span><span>${ShopFlowStore.formatMoney(subtotal)}</span></div>
                <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? "Free" : ShopFlowStore.formatMoney(shipping)}</span></div>
                <div class="summary-total"><span>Total</span><span>${ShopFlowStore.formatMoney(total)}</span></div>

                <button type="button" class="btn btn-primary btn-block btn-lg" id="proceed-checkout-btn" style="margin-top:1.2rem;">
                    Proceed to Checkout
                </button>
            </aside>
        </div>
    `;
}

/* ============================================================================
   4. CHECKOUT VIEW
   ============================================================================ */
function buildCheckoutView(db) {
    const user = ShopFlowStore.getCurrentUser(db);
    const { items, subtotal, shipping, total, totalQty } = ShopFlowStore.getCartDetails(db);

    if (!user || !items.length) {
        return `
            <div class="card empty-state">
                <h2>Nothing to checkout</h2>
                <p>Your cart is empty. Add items first before proceeding to checkout.</p>
                <button type="button" class="btn btn-primary" id="back-to-shop-btn">Back to Shop</button>
            </div>
        `;
    }

    return `
        <div class="page-header">
            <h1>Checkout &amp; Demo Payment</h1>
            <button type="button" class="btn btn-secondary" id="back-to-cart-btn">&larr; Back to Cart</button>
        </div>

        <div class="two-col-layout">
            <form id="checkout-form" class="card summary-card" novalidate>
                <h2 style="margin-bottom:1rem;">1. Shipping Details</h2>
                <div class="form-grid-2">
                    <div class="form-group">
                        <label for="co-name">Recipient Name</label>
                        <input id="co-name" type="text" class="form-control" value="${escapeHtml(user.full_name)}" required>
                    </div>
                    <div class="form-group">
                        <label for="co-phone">Phone Number</label>
                        <input id="co-phone" type="text" class="form-control" value="${escapeHtml(user.phone || "")}" required>
                    </div>
                </div>
                <div class="form-group">
                    <label for="co-address">Full Delivery Address</label>
                    <textarea id="co-address" rows="3" class="form-control" required placeholder="House/Flat No, Street, City, Postal Code">${escapeHtml(user.address || "")}</textarea>
                    <div id="co-error" class="field-error"></div>
                </div>

                <h2 style="margin:1.35rem 0 0.75rem;">2. Payment Method (Demo Only)</h2>
                ${["Credit Card", "Debit Card", "UPI", "Cash on Delivery"].map((method, idx) => `
                    <label class="payment-option">
                        <span style="display:flex; align-items:center; gap:0.6rem;">
                            <input type="radio" name="payment_method" value="${method}" ${idx === 0 ? "checked" : ""}>
                            <strong>${method}</strong>
                        </span>
                        <span style="font-size:0.8rem; color:var(--text-muted);">${method === "Cash on Delivery" ? "Pay on arrival" : "Instant demo gateway"}</span>
                    </label>
                `).join("")}

                <div id="demo-outcome-panel" style="margin-top:1rem; padding:1rem; background:var(--surface-alt); border-radius:var(--radius-sm);">
                    <label for="demo-outcome" style="display:block; font-size:0.87rem; font-weight:700; margin-bottom:0.35rem;">
                        Demo Payment Simulation (Updates Payments Table)
                    </label>
                    <select id="demo-outcome" class="form-control">
                        <option value="Completed" selected>Simulate Payment Success (Completed)</option>
                        <option value="Pending">Simulate Payment Pending</option>
                        <option value="Failed">Simulate Payment Failure (Failed)</option>
                    </select>
                    <p class="form-hint">Academic demo mode: test how Orders and Payments status updates behave.</p>
                </div>

                <button type="submit" class="btn btn-success btn-block btn-lg" style="margin-top:1.3rem;">
                    Confirm &amp; Place Order (${ShopFlowStore.formatMoney(total)})
                </button>
            </form>

            <aside class="card summary-card">
                <h2 style="margin-bottom:1rem;">Order Summary (${totalQty})</h2>
                <div style="display:flex; flex-direction:column; gap:0.7rem; margin-bottom:1rem;">
                    ${items.map((i) => `
                        <div style="display:flex; justify-content:space-between; gap:0.75rem; font-size:0.92rem;">
                            <span>${escapeHtml(i.product.product_name)} &times; ${i.quantity}</span>
                            <strong>${ShopFlowStore.formatMoney(i.line_total)}</strong>
                        </div>
                    `).join("")}
                </div>
                <div class="summary-row"><span>Subtotal</span><span>${ShopFlowStore.formatMoney(subtotal)}</span></div>
                <div class="summary-row"><span>Shipping</span><span>${shipping === 0 ? "Free" : ShopFlowStore.formatMoney(shipping)}</span></div>
                <div class="summary-total"><span>Total Due</span><span>${ShopFlowStore.formatMoney(total)}</span></div>
            </aside>
        </div>
    `;
}

/* ============================================================================
   5. ORDER CONFIRMATION VIEW
   ============================================================================ */
function buildConfirmationView(db) {
    const order = db.orders.find((o) => o.order_id === state.lastConfirmedOrderId);
    if (!order) return buildOrdersView(db);

    const payment = db.payments.find((p) => p.order_id === order.order_id);
    const items = db.order_items.filter((oi) => oi.order_id === order.order_id);

    return `
        <section class="card confirmation-card">
            <div class="confirm-check">&#10003;</div>
            <div style="text-align:center; margin-bottom:1.5rem;">
                <span class="badge badge-info" style="margin-bottom:0.5rem;">Order Confirmation</span>
                <h1>Thank you! Order #${order.order_id} is Placed</h1>
                <p style="color:var(--text-muted); margin-top:0.35rem;">
                    Inserted into <code>Orders</code>, <code>Order_Items</code>, and <code>Payments</code> with automatic inventory deduction.
                </p>
            </div>

            <div class="spec-box" style="margin-bottom:1.25rem;">
                <div><strong>Order ID:</strong> #${order.order_id}</div>
                <div><strong>Order Status:</strong> ${escapeHtml(order.order_status)}</div>
                <div><strong>Payment Method:</strong> ${escapeHtml(payment ? payment.payment_method : "N/A")}</div>
                <div><strong>Payment Status:</strong> ${escapeHtml(payment ? payment.payment_status : "Pending")}</div>
                <div><strong>Transaction Ref:</strong> <code>${escapeHtml(payment ? payment.transaction_ref : "N/A")}</code></div>
                <div><strong>Total Amount:</strong> ${ShopFlowStore.formatMoney(order.total_amount)}</div>
            </div>

            <p style="font-size:0.9rem; margin-bottom:1rem;">
                <strong>Shipping Address:</strong> ${escapeHtml(order.shipping_address)}
            </p>

            <div class="table-wrap" style="margin-bottom:1.5rem;">
                <table>
                    <thead><tr><th>Product</th><th>Unit Price</th><th>Qty</th><th>Line Total</th></tr></thead>
                    <tbody>
                        ${items.map((oi) => {
                            const prod = db.products.find((p) => p.product_id === oi.product_id);
                            return `
                                <tr>
                                    <td>${escapeHtml(prod ? prod.product_name : "Product #" + oi.product_id)}</td>
                                    <td>${ShopFlowStore.formatMoney(oi.unit_price)}</td>
                                    <td>${oi.quantity}</td>
                                    <td>${ShopFlowStore.formatMoney(oi.unit_price * oi.quantity)}</td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>

            <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap;">
                <button type="button" class="btn btn-primary" id="goto-orders-btn">View Order History</button>
                <button type="button" class="btn btn-secondary" id="back-to-shop-btn">Continue Shopping</button>
            </div>
        </section>
    `;
}

/* ============================================================================
   6. ORDER HISTORY VIEW
   ============================================================================ */
function buildOrdersView(db) {
    const user = ShopFlowStore.getCurrentUser(db);
    if (!user) {
        return `
            <div class="card empty-state">
                <h2>Sign in to view Order History</h2>
                <p>Orders are linked to your customer account in the Orders table.</p>
                <button type="button" class="btn btn-primary" id="prompt-login-btn">Sign In</button>
            </div>
        `;
    }

    const orders = db.orders
        .filter((o) => o.user_id === user.user_id)
        .sort((a, b) => b.order_id - a.order_id);

    return `
        <div class="page-header">
            <div>
                <h1>Order History</h1>
                <p style="color:var(--text-muted);">Showing all orders for <strong>${escapeHtml(user.full_name)}</strong></p>
            </div>
            <button type="button" class="btn btn-primary" id="back-to-shop-btn">Shop More Products</button>
        </div>

        ${orders.length ? orders.map((order) => {
            const payment = db.payments.find((p) => p.order_id === order.order_id);
            const items = db.order_items.filter((oi) => oi.order_id === order.order_id);
            const orderBadge =
                order.order_status === "Delivered" ? "badge-success" :
                order.order_status === "Cancelled" ? "badge-danger" :
                order.order_status === "Shipped" ? "badge-info" : "badge-warning";
            const payBadge =
                payment && payment.payment_status === "Completed" ? "badge-success" :
                payment && payment.payment_status === "Failed" ? "badge-danger" :
                payment && payment.payment_status === "Refunded" ? "badge-muted" : "badge-warning";

            return `
                <article class="card order-card">
                    <div class="order-header">
                        <div>
                            <h3>Order #${order.order_id}</h3>
                            <p style="font-size:0.86rem; color:var(--text-muted);">
                                ${ShopFlowStore.formatDate(order.order_date)} &middot; Ship to: ${escapeHtml(order.shipping_address)}
                            </p>
                        </div>
                        <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                            <span class="badge ${orderBadge}">Order: ${escapeHtml(order.order_status)}</span>
                            <span class="badge ${payBadge}">Payment: ${escapeHtml(payment ? payment.payment_status : "Pending")} (${escapeHtml(payment ? payment.payment_method : "N/A")})</span>
                        </div>
                    </div>

                    <div class="table-wrap">
                        <table>
                            <thead><tr><th>Product</th><th>Unit Price</th><th>Qty</th><th>Line Total</th></tr></thead>
                            <tbody>
                                ${items.map((oi) => {
                                    const prod = db.products.find((p) => p.product_id === oi.product_id);
                                    return `
                                        <tr>
                                            <td>${escapeHtml(prod ? prod.product_name : "Product #" + oi.product_id)}</td>
                                            <td>${ShopFlowStore.formatMoney(oi.unit_price)}</td>
                                            <td>${oi.quantity}</td>
                                            <td>${ShopFlowStore.formatMoney(oi.unit_price * oi.quantity)}</td>
                                        </tr>
                                    `;
                                }).join("")}
                            </tbody>
                        </table>
                    </div>

                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-top:0.9rem;">
                        <span style="font-size:0.84rem; color:var(--text-muted);">Ref: <code>${escapeHtml(payment ? payment.transaction_ref : "N/A")}</code></span>
                        <div style="display:flex; align-items:center; gap:0.8rem;">
                            ${payment && (payment.payment_status === "Pending" || payment.payment_status === "Failed") && order.order_status !== "Cancelled"
                                ? `<button type="button" class="btn btn-success btn-sm js-retry-pay" data-order-id="${order.order_id}">Complete Demo Payment</button>`
                                : ""}
                            <strong style="font-size:1.1rem;">Total: ${ShopFlowStore.formatMoney(order.total_amount)}</strong>
                        </div>
                    </div>
                </article>
            `;
        }).join("") : `
            <div class="card empty-state">
                <h2>No orders yet</h2>
                <p>Place an order through Checkout to see it appear here.</p>
                <button type="button" class="btn btn-primary" id="back-to-shop-btn">Start Shopping</button>
            </div>
        `}
    `;
}

/* ============================================================================
   EVENT HANDLERS & MUTATIONS
   ============================================================================ */
function attachProductCardHandlers() {
    document.querySelectorAll(".js-open-product").forEach((el) => {
        el.addEventListener("click", () => {
            navigateTo("product", { activeProductId: Number(el.dataset.id) });
        });
    });

    document.querySelectorAll(".js-add-cart").forEach((btn) => {
        btn.addEventListener("click", () => {
            addToCart(Number(btn.dataset.id), 1);
        });
    });

    const clearBtn = document.getElementById("clear-filters-btn");
    if (clearBtn) {
        clearBtn.addEventListener("click", () => {
            state.selectedCategory = null;
            state.searchQuery = "";
            document.getElementById("search-input").value = "";
            renderApp();
        });
    }
}

function attachViewHandlers() {
    attachProductCardHandlers();

    document.querySelectorAll(".chip[data-cat]").forEach((chip) => {
        chip.addEventListener("click", () => {
            state.selectedCategory = chip.dataset.cat ? Number(chip.dataset.cat) : null;
            renderApp();
        });
    });

    const sortSel = document.getElementById("sort-select");
    if (sortSel) {
        sortSel.addEventListener("change", () => {
            state.sortBy = sortSel.value;
            renderHomeProductsOnly();
        });
    }

    const backShop = document.getElementById("back-to-shop-btn");
    if (backShop) backShop.addEventListener("click", () => navigateTo("home"));

    const emptyShop = document.getElementById("empty-shop-btn");
    if (emptyShop) emptyShop.addEventListener("click", () => navigateTo("home"));

    const crumbHome = document.getElementById("crumb-home");
    if (crumbHome) crumbHome.addEventListener("click", (e) => { e.preventDefault(); navigateTo("home"); });

    const crumbCat = document.getElementById("crumb-cat");
    if (crumbCat) {
        crumbCat.addEventListener("click", (e) => {
            e.preventDefault();
            navigateTo("home", { selectedCategory: Number(crumbCat.dataset.cat) });
        });
    }

    const detailAdd = document.getElementById("detail-add-btn");
    if (detailAdd) {
        detailAdd.addEventListener("click", () => {
            const qty = parseInt(document.getElementById("detail-qty").value || "1", 10);
            addToCart(Number(detailAdd.dataset.id), qty);
        });
    }

    const detailBuy = document.getElementById("detail-buy-btn");
    if (detailBuy) {
        detailBuy.addEventListener("click", () => {
            const qty = parseInt(document.getElementById("detail-qty").value || "1", 10);
            if (addToCart(Number(detailBuy.dataset.id), qty)) {
                navigateTo("checkout");
            }
        });
    }

    document.querySelectorAll(".js-cart-step").forEach((btn) => {
        btn.addEventListener("click", () => {
            updateCartQuantity(Number(btn.dataset.cartId), Number(btn.dataset.delta), true);
        });
    });

    document.querySelectorAll(".js-cart-input").forEach((input) => {
        input.addEventListener("change", () => {
            updateCartQuantity(Number(input.dataset.cartId), parseInt(input.value || "1", 10), false);
        });
    });

    document.querySelectorAll(".js-cart-remove").forEach((btn) => {
        btn.addEventListener("click", () => {
            removeFromCart(Number(btn.dataset.cartId));
        });
    });

    const clearCartBtn = document.getElementById("clear-cart-btn");
    if (clearCartBtn) {
        clearCartBtn.addEventListener("click", () => {
            const db = ShopFlowStore.load();
            db.cart = db.cart.filter((c) => c.user_id !== db.currentUserId);
            ShopFlowStore.save(db);
            renderApp();
            showToast("Shopping cart cleared.");
        });
    }

    const proceedBtn = document.getElementById("proceed-checkout-btn");
    if (proceedBtn) proceedBtn.addEventListener("click", () => navigateTo("checkout"));

    const backCart = document.getElementById("back-to-cart-btn");
    if (backCart) backCart.addEventListener("click", () => navigateTo("cart"));

    const checkoutForm = document.getElementById("checkout-form");
    if (checkoutForm) {
        const radios = checkoutForm.querySelectorAll("input[name='payment_method']");
        const panel = document.getElementById("demo-outcome-panel");
        const togglePanel = () => {
            const checked = checkoutForm.querySelector("input[name='payment_method']:checked");
            panel.style.display = checked && checked.value === "Cash on Delivery" ? "none" : "block";
        };
        radios.forEach((r) => r.addEventListener("change", togglePanel));
        togglePanel();

        checkoutForm.addEventListener("submit", (e) => {
            e.preventDefault();
            placeOrder();
        });
    }

    const gotoOrders = document.getElementById("goto-orders-btn");
    if (gotoOrders) gotoOrders.addEventListener("click", () => navigateTo("orders"));

    document.querySelectorAll(".js-retry-pay").forEach((btn) => {
        btn.addEventListener("click", () => {
            completeDemoPayment(Number(btn.dataset.orderId));
        });
    });

    const promptLogin = document.getElementById("prompt-login-btn");
    if (promptLogin) promptLogin.addEventListener("click", openAuthModal);
}

function addToCart(productId, qty) {
    const db = ShopFlowStore.load();
    if (!db.currentUserId) {
        openAuthModal();
        showToast("Please sign in first to add items to your cart.", "error");
        return false;
    }

    if (!Number.isInteger(qty) || qty <= 0) {
        showToast("Quantity must be at least 1.", "error");
        return false;
    }

    const product = db.products.find((p) => p.product_id === productId && p.is_active);
    if (!product) {
        showToast("Product unavailable.", "error");
        return false;
    }

    const existing = db.cart.find((c) => c.user_id === db.currentUserId && c.product_id === productId);
    const nextQty = (existing ? existing.quantity : 0) + qty;
    if (nextQty > product.stock_quantity) {
        showToast(`Only ${product.stock_quantity} unit(s) available in stock.`, "error");
        return false;
    }

    if (existing) {
        existing.quantity = nextQty;
    } else {
        db.cart.push({
            cart_id: db.nextIds.cart_id++,
            user_id: db.currentUserId,
            product_id: productId,
            quantity: qty
        });
    }

    ShopFlowStore.save(db);
    updateNavbarUI(db);
    showToast(`Added "${product.product_name}" to cart!`, "success");
    return true;
}

function updateCartQuantity(cartId, value, isDelta) {
    const db = ShopFlowStore.load();
    const item = db.cart.find((c) => c.cart_id === cartId && c.user_id === db.currentUserId);
    if (!item) return;

    const product = db.products.find((p) => p.product_id === item.product_id);
    const newQty = isDelta ? item.quantity + value : value;

    if (newQty <= 0) {
        db.cart = db.cart.filter((c) => c.cart_id !== cartId);
        ShopFlowStore.save(db);
        renderApp();
        showToast("Item removed from cart.");
        return;
    }

    if (product && newQty > product.stock_quantity) {
        showToast(`Max available stock is ${product.stock_quantity}.`, "error");
        renderApp();
        return;
    }

    item.quantity = newQty;
    ShopFlowStore.save(db);
    renderApp();
}

function removeFromCart(cartId) {
    const db = ShopFlowStore.load();
    db.cart = db.cart.filter((c) => !(c.cart_id === cartId && c.user_id === db.currentUserId));
    ShopFlowStore.save(db);
    renderApp();
    showToast("Item removed from cart.");
}

function placeOrder() {
    const address = document.getElementById("co-address").value.trim();
    const phone = document.getElementById("co-phone").value.trim();
    const errorEl = document.getElementById("co-error");

    if (address.length < 10) {
        errorEl.textContent = "Please enter a complete delivery address (at least 10 characters).";
        return;
    }
    if (phone.length < 7) {
        errorEl.textContent = "Please enter a valid phone number.";
        return;
    }
    errorEl.textContent = "";

    const method = document.querySelector("input[name='payment_method']:checked").value;
    const outcome = document.getElementById("demo-outcome").value;
    const paymentStatus = method === "Cash on Delivery" ? "Pending" : outcome;
    const orderStatus = paymentStatus === "Completed" ? "Processing" : "Pending";

    const db = ShopFlowStore.load();
    const { items, total } = ShopFlowStore.getCartDetails(db);
    if (!items.length) return;

    // Validate stock before committing
    for (const item of items) {
        if (item.quantity > item.product.stock_quantity) {
            showToast(`Insufficient stock for ${item.product.product_name}.`, "error");
            return;
        }
    }

    const orderId = db.nextIds.order_id++;
    const nowIso = new Date().toISOString();

    db.orders.push({
        order_id: orderId,
        user_id: db.currentUserId,
        total_amount: total,
        shipping_address: address,
        order_status: orderStatus,
        order_date: nowIso
    });

    for (const item of items) {
        db.order_items.push({
            order_item_id: db.nextIds.order_item_id++,
            order_id: orderId,
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.product.price
        });
        item.product.stock_quantity -= item.quantity;
    }

    db.payments.push({
        payment_id: db.nextIds.payment_id++,
        order_id: orderId,
        payment_method: method,
        amount: total,
        payment_status: paymentStatus,
        transaction_ref: ShopFlowStore.generateTxRef(method),
        payment_date: nowIso
    });

    // Clear user's cart
    db.cart = db.cart.filter((c) => c.user_id !== db.currentUserId);
    ShopFlowStore.save(db);

    showToast(`Order #${orderId} placed!`, paymentStatus === "Failed" ? "error" : "success");
    navigateTo("confirmation", { lastConfirmedOrderId: orderId });
}

function completeDemoPayment(orderId) {
    const db = ShopFlowStore.load();
    const order = db.orders.find((o) => o.order_id === orderId);
    const payment = db.payments.find((p) => p.order_id === orderId);
    if (!order || !payment) return;

    payment.payment_status = "Completed";
    payment.transaction_ref = ShopFlowStore.generateTxRef(payment.payment_method);
    payment.payment_date = new Date().toISOString();
    if (order.order_status === "Pending") {
        order.order_status = "Processing";
    }
    ShopFlowStore.save(db);
    renderApp();
    showToast(`Demo payment completed for Order #${orderId}!`, "success");
}

/* ============================================================================
   ACCOUNT MODAL (Switch Demo User or Register New Customer)
   ============================================================================ */
function openAuthModal() {
    renderAuthModalBody();
    document.getElementById("auth-modal").classList.add("open");
}

function closeAuthModal() {
    document.getElementById("auth-modal").classList.remove("open");
}

function renderAuthModalBody() {
    const db = ShopFlowStore.load();
    const current = ShopFlowStore.getCurrentUser(db);
    const body = document.getElementById("auth-modal-body");

    body.innerHTML = `
        <div style="margin-bottom:1rem; padding:0.85rem; background:var(--surface-alt); border-radius:var(--radius-sm); font-size:0.88rem;">
            <strong>Active Session:</strong> ${current ? `${escapeHtml(current.full_name)} (${escapeHtml(current.role)})` : "Guest (Not logged in)"}
        </div>

        <div class="form-group">
            <label for="switch-user-select">Quick Switch Demo Account</label>
            <select id="switch-user-select" class="form-control">
                ${db.users.map((u) => `
                    <option value="${u.user_id}" ${u.user_id === db.currentUserId ? "selected" : ""}>
                        ${escapeHtml(u.full_name)} — ${escapeHtml(u.email)} (${u.role})
                    </option>
                `).join("")}
            </select>
        </div>
        <button type="button" class="btn btn-primary btn-block" id="switch-user-btn" style="margin-bottom:1.25rem;">Use Selected Account</button>

        <hr style="border:none; border-top:1px solid var(--border); margin:1rem 0;">

        <h3 style="font-size:1rem; margin-bottom:0.75rem;">Or Register New Customer</h3>
        <form id="proto-register-form">
            <div class="form-group">
                <label for="reg-name">Full Name</label>
                <input id="reg-name" type="text" class="form-control" required minlength="2" placeholder="e.g. Priya Nair">
            </div>
            <div class="form-group">
                <label for="reg-email">Email</label>
                <input id="reg-email" type="email" class="form-control" required placeholder="priya@example.com">
            </div>
            <div class="form-group">
                <label for="reg-address">Address</label>
                <input id="reg-address" type="text" class="form-control" required placeholder="City, Street, Postal Code">
            </div>
            <button type="submit" class="btn btn-success btn-block">Register &amp; Sign In</button>
        </form>
    `;

    document.getElementById("switch-user-btn").addEventListener("click", () => {
        const uid = Number(document.getElementById("switch-user-select").value);
        const freshDb = ShopFlowStore.load();
        freshDb.currentUserId = uid;
        ShopFlowStore.save(freshDb);
        closeAuthModal();
        renderApp();
        showToast("Switched active account.", "success");
    });

    document.getElementById("proto-register-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("reg-name").value.trim();
        const email = document.getElementById("reg-email").value.trim().toLowerCase();
        const address = document.getElementById("reg-address").value.trim();

        const freshDb = ShopFlowStore.load();
        if (freshDb.users.some((u) => u.email === email)) {
            showToast("Email already registered.", "error");
            return;
        }
        const newId = freshDb.nextIds.user_id++;
        freshDb.users.push({
            user_id: newId,
            full_name: name,
            email,
            phone: "9800012345",
            address,
            role: "customer"
        });
        freshDb.currentUserId = newId;
        ShopFlowStore.save(freshDb);
        closeAuthModal();
        renderApp();
        showToast(`Welcome, ${name}!`, "success");
    });
}
