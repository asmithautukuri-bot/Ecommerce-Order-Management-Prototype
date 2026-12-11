// ============================================================================
// ShopFlow OMS - Separate Interactive Admin Dashboard Controller
// ============================================================================

const adminState = {
    tab: "overview",
    orderFilter: "All",
    productSearch: ""
};

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".admin-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
            adminState.tab = btn.dataset.tab;
            renderAdmin();
        });
    });

    document.getElementById("top-add-product-btn").addEventListener("click", () => openProductModal(null));
    document.getElementById("close-product-modal").addEventListener("click", closeProductModal);
    document.getElementById("product-modal").addEventListener("click", (e) => {
        if (e.target.id === "product-modal") closeProductModal();
    });
    document.getElementById("product-form").addEventListener("submit", saveProductForm);

    document.getElementById("admin-reset-btn").addEventListener("click", () => {
        if (confirm("Reset all prototype data back to initial defaults?")) {
            ShopFlowStore.reset();
            renderAdmin();
            showToast("Sample data restored.", "success");
        }
    });

    renderAdmin();
});

function showToast(message, type = "default") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast ${type === "error" ? "toast-error" : type === "success" ? "toast-success" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function renderAdmin() {
    const db = ShopFlowStore.load();
    document.getElementById("side-prod-count").textContent = db.products.length;
    document.getElementById("side-order-count").textContent = db.orders.length;

    document.querySelectorAll(".admin-tab").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === adminState.tab);
    });

    const root = document.getElementById("admin-root");
    if (adminState.tab === "overview") root.innerHTML = buildOverviewTab(db);
    else if (adminState.tab === "products") root.innerHTML = buildProductsTab(db);
    else if (adminState.tab === "orders") root.innerHTML = buildOrdersTab(db);

    attachAdminHandlers();
}

/* ============================================================================
   1. OVERVIEW & SALES ANALYTICS
   ============================================================================ */
function buildOverviewTab(db) {
    const completedRevenue = db.payments
        .filter((p) => p.payment_status === "Completed")
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const pendingOrders = db.orders.filter((o) => o.order_status === "Pending" || o.order_status === "Processing").length;
    const activeProducts = db.products.filter((p) => p.is_active).length;
    const customers = db.users.filter((u) => u.role === "customer").length;
    const lowStock = db.products.filter((p) => p.is_active && p.stock_quantity <= 5);

    // Compute revenue by category from Order_Items (excluding Cancelled orders)
    const activeOrderIds = new Set(db.orders.filter((o) => o.order_status !== "Cancelled").map((o) => o.order_id));
    const catTotals = {};
    db.categories.forEach((c) => { catTotals[c.category_name] = 0; });

    db.order_items.forEach((oi) => {
        if (!activeOrderIds.has(oi.order_id)) return;
        const prod = db.products.find((p) => p.product_id === oi.product_id);
        if (!prod) return;
        const catName = ShopFlowStore.getCategoryName(db, prod.category_id);
        catTotals[catName] = (catTotals[catName] || 0) + oi.unit_price * oi.quantity;
    });
    const maxCatSales = Math.max(1, ...Object.values(catTotals));

    const recentOrders = [...db.orders].sort((a, b) => b.order_id - a.order_id).slice(0, 5);

    return `
        <div class="page-header">
            <div>
                <h1>Sales &amp; Operations Overview</h1>
                <p style="color:var(--text-muted);">Live KPIs computed from Orders, Order_Items, Payments, Products, and Users.</p>
            </div>
        </div>

        <div class="kpi-grid">
            <div class="card kpi-card">
                <div class="kpi-label">Completed Revenue</div>
                <div class="kpi-value" style="color:var(--success);">${ShopFlowStore.formatMoney(completedRevenue)}</div>
            </div>
            <div class="card kpi-card">
                <div class="kpi-label">Total Orders</div>
                <div class="kpi-value">${db.orders.length}</div>
            </div>
            <div class="card kpi-card">
                <div class="kpi-label">Pending / Processing</div>
                <div class="kpi-value" style="color:var(--warning);">${pendingOrders}</div>
            </div>
            <div class="card kpi-card">
                <div class="kpi-label">Active Products</div>
                <div class="kpi-value">${activeProducts}</div>
            </div>
            <div class="card kpi-card">
                <div class="kpi-label">Customers</div>
                <div class="kpi-value">${customers}</div>
            </div>
        </div>

        <div class="two-col-layout">
            <div class="card" style="padding:1.3rem;">
                <div class="page-header" style="margin-bottom:0.9rem;">
                    <h2>Recent Customer Orders</h2>
                    <button type="button" class="btn btn-secondary btn-sm js-switch-tab" data-tab="orders">Manage Orders</button>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Order Status</th><th>Payment</th></tr></thead>
                        <tbody>
                            ${recentOrders.map((o) => {
                                const user = db.users.find((u) => u.user_id === o.user_id);
                                const pay = db.payments.find((p) => p.order_id === o.order_id);
                                return `
                                    <tr>
                                        <td><strong>#${o.order_id}</strong></td>
                                        <td>${escapeHtml(user ? user.full_name : "Customer")}</td>
                                        <td>${ShopFlowStore.formatMoney(o.total_amount)}</td>
                                        <td><span class="badge ${o.order_status === "Delivered" ? "badge-success" : o.order_status === "Cancelled" ? "badge-danger" : "badge-warning"}">${escapeHtml(o.order_status)}</span></td>
                                        <td><span class="badge ${pay && pay.payment_status === "Completed" ? "badge-success" : "badge-warning"}">${escapeHtml(pay ? pay.payment_status : "Pending")}</span></td>
                                    </tr>
                                `;
                            }).join("")}
                        </tbody>
                    </table>
                </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:1.25rem;">
                <div class="card" style="padding:1.3rem;">
                    <h2 style="margin-bottom:0.9rem;">Sales by Category</h2>
                    ${Object.entries(catTotals).map(([name, val]) => {
                        const pct = Math.round((val / maxCatSales) * 100);
                        return `
                            <div style="margin-bottom:0.8rem;">
                                <div style="display:flex; justify-content:space-between; font-size:0.86rem; font-weight:600;">
                                    <span>${escapeHtml(name)}</span>
                                    <span>${ShopFlowStore.formatMoney(val)}</span>
                                </div>
                                <div class="progress-track" style="margin:0.3rem 0 0;"><div class="progress-fill" style="width:${pct}%;"></div></div>
                            </div>
                        `;
                    }).join("")}
                </div>

                <div class="card" style="padding:1.3rem;">
                    <h2 style="margin-bottom:0.75rem;">Low Stock Alerts (&le; 5)</h2>
                    ${lowStock.length ? lowStock.map((p) => `
                        <div style="display:flex; justify-content:space-between; align-items:center; padding:0.45rem 0; border-bottom:1px solid var(--border);">
                            <span style="font-size:0.9rem; font-weight:600;">${escapeHtml(p.product_name)}</span>
                            <button type="button" class="badge badge-warning js-edit-product" data-id="${p.product_id}" style="border:none; cursor:pointer;">${p.stock_quantity} left &middot; Restock</button>
                        </div>
                    `).join("") : `<p style="color:var(--success); font-weight:600; font-size:0.9rem;">All active products have healthy stock.</p>`}
                </div>
            </div>
        </div>
    `;
}

/* ============================================================================
   2. PRODUCTS MANAGEMENT TAB
   ============================================================================ */
function buildProductsTab(db) {
    const q = adminState.productSearch.toLowerCase();
    const list = db.products
        .filter((p) => !q || p.product_name.toLowerCase().includes(q) || ShopFlowStore.getCategoryName(db, p.category_id).toLowerCase().includes(q))
        .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.product_id - a.product_id);

    return `
        <div class="page-header">
            <div>
                <h1>Manage Products</h1>
                <p style="color:var(--text-muted);">Add new items, edit details, or delete/archive products with FK integrity.</p>
            </div>
            <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
                <input type="search" id="admin-prod-search" class="form-control" style="width:220px;" placeholder="Filter products..." value="${escapeHtml(adminState.productSearch)}">
                <button type="button" class="btn btn-primary" id="admin-add-prod-btn">+ Add Product</button>
            </div>
        </div>

        <div class="card table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Product</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${list.map((p) => `
                        <tr>
                            <td>#${p.product_id}</td>
                            <td>
                                <div style="display:flex; align-items:center; gap:0.7rem;">
                                    <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.product_name)}" style="width:46px; height:36px; object-fit:cover; border-radius:6px;">
                                    <strong>${escapeHtml(p.product_name)}</strong>
                                </div>
                            </td>
                            <td>${escapeHtml(ShopFlowStore.getCategoryName(db, p.category_id))}</td>
                            <td>${ShopFlowStore.formatMoney(p.price)}</td>
                            <td><span class="badge ${p.stock_quantity === 0 ? "badge-danger" : p.stock_quantity <= 5 ? "badge-warning" : "badge-success"}">${p.stock_quantity}</span></td>
                            <td>${p.is_active ? `<span class="badge badge-success">Active</span>` : `<span class="badge badge-muted">Archived</span>`}</td>
                            <td>
                                <div style="display:flex; gap:0.4rem;">
                                    <button type="button" class="btn btn-secondary btn-sm js-edit-product" data-id="${p.product_id}">Edit</button>
                                    ${p.is_active
                                        ? `<button type="button" class="btn btn-danger btn-sm js-delete-product" data-id="${p.product_id}">Delete</button>`
                                        : `<button type="button" class="btn btn-success btn-sm js-restore-product" data-id="${p.product_id}">Restore</button>`}
                                </div>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

/* ============================================================================
   3. CUSTOMER ORDERS TAB
   ============================================================================ */
function buildOrdersTab(db) {
    const statuses = ["All", "Pending", "Processing", "Shipped", "Delivered", "Cancelled"];
    const payStatuses = ["Pending", "Completed", "Failed", "Refunded"];

    let orders = [...db.orders].sort((a, b) => b.order_id - a.order_id);
    if (adminState.orderFilter !== "All") {
        orders = orders.filter((o) => o.order_status === adminState.orderFilter);
    }

    return `
        <div class="page-header">
            <div>
                <h1>Customer Orders &amp; Payments</h1>
                <p style="color:var(--text-muted);">Update fulfillment progress or demo payment status for any customer order.</p>
            </div>
        </div>

        <div class="category-bar" style="margin-bottom:1.25rem;">
            ${statuses.map((s) => `
                <button type="button" class="chip js-order-filter ${adminState.orderFilter === s ? "active" : ""}" data-status="${s}">${s}</button>
            `).join("")}
        </div>

        ${orders.length ? orders.map((order) => {
            const user = db.users.find((u) => u.user_id === order.user_id);
            const payment = db.payments.find((p) => p.order_id === order.order_id);
            const items = db.order_items.filter((oi) => oi.order_id === order.order_id);

            return `
                <article class="card order-card">
                    <div class="order-header">
                        <div>
                            <h3>Order #${order.order_id} &mdash; ${escapeHtml(user ? user.full_name : "Customer")}</h3>
                            <p style="font-size:0.85rem; color:var(--text-muted);">
                                ${escapeHtml(user ? user.email : "")} &middot; ${ShopFlowStore.formatDate(order.order_date)}
                            </p>
                            <p style="font-size:0.85rem; color:var(--text-muted);">
                                Ship to: ${escapeHtml(order.shipping_address)}
                            </p>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-size:1.2rem; font-weight:800;">${ShopFlowStore.formatMoney(order.total_amount)}</div>
                            <div style="font-size:0.82rem; color:var(--text-muted);">
                                ${escapeHtml(payment ? payment.payment_method : "N/A")} &middot; <code>${escapeHtml(payment ? payment.transaction_ref : "N/A")}</code>
                            </div>
                        </div>
                    </div>

                    <ul style="margin-left:1.2rem; margin-bottom:1rem; font-size:0.9rem;">
                        ${items.map((oi) => {
                            const prod = db.products.find((p) => p.product_id === oi.product_id);
                            return `<li>${escapeHtml(prod ? prod.product_name : "Product #" + oi.product_id)} &times; ${oi.quantity} (${ShopFlowStore.formatMoney(oi.unit_price)} each)</li>`;
                        }).join("")}
                    </ul>

                    <form class="js-order-update-form" data-order-id="${order.order_id}" style="display:flex; gap:0.85rem; flex-wrap:wrap; align-items:flex-end; background:var(--surface-alt); padding:0.9rem; border-radius:var(--radius-sm);">
                        <div>
                            <label style="display:block; font-size:0.78rem; font-weight:700; margin-bottom:0.25rem;">Order Status</label>
                            <select name="order_status" class="form-control">
                                ${statuses.slice(1).map((s) => `<option value="${s}" ${order.order_status === s ? "selected" : ""}>${s}</option>`).join("")}
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:0.78rem; font-weight:700; margin-bottom:0.25rem;">Payment Status</label>
                            <select name="payment_status" class="form-control">
                                ${payStatuses.map((ps) => `<option value="${ps}" ${payment && payment.payment_status === ps ? "selected" : ""}>${ps}</option>`).join("")}
                            </select>
                        </div>
                        <button type="submit" class="btn btn-primary">Save Status</button>
                    </form>
                </article>
            `;
        }).join("") : `
            <div class="card empty-state">
                <h2>No orders in "${escapeHtml(adminState.orderFilter)}"</h2>
                <p>Choose "All" above to view all customer orders.</p>
            </div>
        `}
    `;
}

/* ============================================================================
   ADMIN EVENT HANDLERS & CRUD ACTIONS
   ============================================================================ */
function attachAdminHandlers() {
    document.querySelectorAll(".js-switch-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
            adminState.tab = btn.dataset.tab;
            renderAdmin();
        });
    });

    const addBtn = document.getElementById("admin-add-prod-btn");
    if (addBtn) addBtn.addEventListener("click", () => openProductModal(null));

    const prodSearch = document.getElementById("admin-prod-search");
    if (prodSearch) {
        prodSearch.addEventListener("input", (e) => {
            adminState.productSearch = e.target.value;
            renderAdmin();
            const restored = document.getElementById("admin-prod-search");
            if (restored) {
                restored.focus();
                restored.setSelectionRange(restored.value.length, restored.value.length);
            }
        });
    }

    document.querySelectorAll(".js-edit-product").forEach((btn) => {
        btn.addEventListener("click", () => openProductModal(Number(btn.dataset.id)));
    });

    document.querySelectorAll(".js-delete-product").forEach((btn) => {
        btn.addEventListener("click", () => deleteOrArchiveProduct(Number(btn.dataset.id)));
    });

    document.querySelectorAll(".js-restore-product").forEach((btn) => {
        btn.addEventListener("click", () => {
            const db = ShopFlowStore.load();
            const prod = db.products.find((p) => p.product_id === Number(btn.dataset.id));
            if (prod) {
                prod.is_active = true;
                ShopFlowStore.save(db);
                renderAdmin();
                showToast(`Restored "${prod.product_name}" to active catalog.`, "success");
            }
        });
    });

    document.querySelectorAll(".js-order-filter").forEach((chip) => {
        chip.addEventListener("click", () => {
            adminState.orderFilter = chip.dataset.status;
            renderAdmin();
        });
    });

    document.querySelectorAll(".js-order-update-form").forEach((form) => {
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const orderId = Number(form.dataset.orderId);
            const orderStatus = form.querySelector("select[name='order_status']").value;
            const paymentStatus = form.querySelector("select[name='payment_status']").value;
            updateOrderStatus(orderId, orderStatus, paymentStatus);
        });
    });
}

function openProductModal(productId) {
    const db = ShopFlowStore.load();
    const catSelect = document.getElementById("pf-category");
    catSelect.innerHTML = db.categories.map((c) => `<option value="${c.category_id}">${escapeHtml(c.category_name)}</option>`).join("");

    if (productId) {
        const prod = db.products.find((p) => p.product_id === productId);
        if (!prod) return;
        document.getElementById("product-modal-title").textContent = `Edit Product #${prod.product_id}`;
        document.getElementById("pf-id").value = prod.product_id;
        document.getElementById("pf-name").value = prod.product_name;
        document.getElementById("pf-category").value = prod.category_id;
        document.getElementById("pf-image").value = prod.image_url;
        document.getElementById("pf-price").value = prod.price;
        document.getElementById("pf-stock").value = prod.stock_quantity;
        document.getElementById("pf-desc").value = prod.description;
        document.getElementById("pf-active").checked = prod.is_active;
    } else {
        document.getElementById("product-modal-title").textContent = "Add New Product";
        document.getElementById("pf-id").value = "";
        document.getElementById("pf-name").value = "";
        document.getElementById("pf-image").value = "images/default.svg";
        document.getElementById("pf-price").value = "";
        document.getElementById("pf-stock").value = "15";
        document.getElementById("pf-desc").value = "";
        document.getElementById("pf-active").checked = true;
    }

    document.getElementById("product-modal").classList.add("open");
}

function closeProductModal() {
    document.getElementById("product-modal").classList.remove("open");
}

function saveProductForm(e) {
    e.preventDefault();
    const idRaw = document.getElementById("pf-id").value;
    const name = document.getElementById("pf-name").value.trim();
    const categoryId = Number(document.getElementById("pf-category").value);
    const imageUrl = document.getElementById("pf-image").value;
    const price = parseFloat(document.getElementById("pf-price").value);
    const stock = parseInt(document.getElementById("pf-stock").value, 10);
    const desc = document.getElementById("pf-desc").value.trim();
    const isActive = document.getElementById("pf-active").checked;

    if (name.length < 2 || desc.length < 10 || isNaN(price) || price < 0 || isNaN(stock) || stock < 0) {
        showToast("Please enter valid product details.", "error");
        return;
    }

    const db = ShopFlowStore.load();
    if (idRaw) {
        const prod = db.products.find((p) => p.product_id === Number(idRaw));
        if (prod) {
            prod.product_name = name;
            prod.category_id = categoryId;
            prod.image_url = imageUrl;
            prod.price = Number(price.toFixed(2));
            prod.stock_quantity = stock;
            prod.description = desc;
            prod.is_active = isActive;
            showToast(`Updated "${name}".`, "success");
        }
    } else {
        db.products.push({
            product_id: db.nextIds.product_id++,
            category_id: categoryId,
            product_name: name,
            description: desc,
            price: Number(price.toFixed(2)),
            stock_quantity: stock,
            image_url: imageUrl,
            rating: 4.8,
            reviews_count: 1,
            is_active: isActive
        });
        showToast(`Added "${name}" to catalog!`, "success");
    }

    ShopFlowStore.save(db);
    closeProductModal();
    renderAdmin();
}

function deleteOrArchiveProduct(productId) {
    const db = ShopFlowStore.load();
    const prod = db.products.find((p) => p.product_id === productId);
    if (!prod) return;

    const hasOrders = db.order_items.some((oi) => oi.product_id === productId);
    if (hasOrders) {
        prod.is_active = false;
        db.cart = db.cart.filter((c) => c.product_id !== productId);
        ShopFlowStore.save(db);
        renderAdmin();
        showToast(`"${prod.product_name}" has order history, so it was archived to preserve FK integrity.`);
    } else {
        if (!confirm(`Permanently delete "${prod.product_name}"?`)) return;
        db.products = db.products.filter((p) => p.product_id !== productId);
        db.cart = db.cart.filter((c) => c.product_id !== productId);
        ShopFlowStore.save(db);
        renderAdmin();
        showToast(`Deleted "${prod.product_name}".`, "success");
    }
}

function updateOrderStatus(orderId, newOrderStatus, newPaymentStatus) {
    const db = ShopFlowStore.load();
    const order = db.orders.find((o) => o.order_id === orderId);
    const payment = db.payments.find((p) => p.order_id === orderId);
    if (!order) return;

    const oldStatus = order.order_status;
    if (oldStatus !== "Cancelled" && newOrderStatus === "Cancelled") {
        db.order_items
            .filter((oi) => oi.order_id === orderId)
            .forEach((oi) => {
                const prod = db.products.find((p) => p.product_id === oi.product_id);
                if (prod) prod.stock_quantity += oi.quantity;
            });
    }

    order.order_status = newOrderStatus;
    if (payment) {
        payment.payment_status = newPaymentStatus;
    }

    ShopFlowStore.save(db);
    renderAdmin();
    showToast(`Order #${orderId} updated (${newOrderStatus} / Payment: ${newPaymentStatus}).`, "success");
}
