// ============================================================================
// ShopFlow Prototype Data Store (Mirrors the 7-Table MySQL Schema)
// Tables mirrored: Users, Categories, Products, Cart, Orders, Order_Items, Payments
// Persisted in localStorage so Storefront (index.html) and Admin (admin.html)
// stay synchronized in real time without a running database server.
// ============================================================================

const STORE_KEY = "shopflow_oms_prototype_v1";

const DEFAULT_DB = {
    categories: [
        { category_id: 1, category_name: "Electronics", description: "Smart gadgets, audio gear, and everyday tech accessories." },
        { category_id: 2, category_name: "Computers & Peripherals", description: "Keyboards, mice, monitors, and workstation essentials." },
        { category_id: 3, category_name: "Fashion & Apparel", description: "Modern casual wear, footwear, and everyday accessories." },
        { category_id: 4, category_name: "Home & Living", description: "Minimalist lighting, kitchen appliances, and workspace decor." },
        { category_id: 5, category_name: "Fitness & Outdoors", description: "Gear for workouts, running, hydration, and weekend travel." }
    ],
    products: [
        {
            product_id: 1,
            category_id: 1,
            product_name: "AeroSound Pro ANC Headphones",
            description: "Over-ear Bluetooth 5.3 wireless headphones with hybrid active noise cancellation, 40-hour battery life, dual-device pairing, and plush memory-foam ear cushions.",
            price: 129.99,
            stock_quantity: 25,
            image_url: "images/headphones.svg",
            rating: 4.8,
            reviews_count: 142,
            is_active: true
        },
        {
            product_id: 2,
            category_id: 1,
            product_name: "PulseFit AMOLED Smart Watch",
            description: "1.43-inch AMOLED fitness smartwatch featuring continuous heart-rate & SpO2 monitoring, built-in GPS, 100+ workout modes, and 7-day battery performance.",
            price: 179.50,
            stock_quantity: 18,
            image_url: "images/smartwatch.svg",
            rating: 4.7,
            reviews_count: 98,
            is_active: true
        },
        {
            product_id: 3,
            category_id: 2,
            product_name: "KeyCraft 75% Mechanical Keyboard",
            description: "Compact 75% hot-swappable mechanical keyboard with gasket mount, tactile switches, CNC aluminum frame, and warm white per-key backlighting.",
            price: 94.00,
            stock_quantity: 30,
            image_url: "images/keyboard.svg",
            rating: 4.9,
            reviews_count: 215,
            is_active: true
        },
        {
            product_id: 4,
            category_id: 2,
            product_name: "Precision Ergo Wireless Mouse",
            description: "Ergonomic 2.4GHz and Bluetooth mouse with 4000 DPI optical sensor, whisper-quiet switches, MagSpeed scroll wheel, and USB-C fast charging.",
            price: 44.99,
            stock_quantity: 40,
            image_url: "images/mouse.svg",
            rating: 4.6,
            reviews_count: 76,
            is_active: true
        },
        {
            product_id: 5,
            category_id: 3,
            product_name: "Urban Commuter 24L Backpack",
            description: "Water-resistant ballistic nylon 24L laptop backpack with suspended 16-inch laptop sleeve, hidden passport pocket, and breathable back panel.",
            price: 68.00,
            stock_quantity: 22,
            image_url: "images/backpack.svg",
            rating: 4.7,
            reviews_count: 119,
            is_active: true
        },
        {
            product_id: 6,
            category_id: 3,
            product_name: "Polarized Classic Sunglasses",
            description: "Hand-finished cellulose acetate frames paired with UV400 polarized anti-glare lenses and stainless-steel spring hinges.",
            price: 39.99,
            stock_quantity: 35,
            image_url: "images/sunglasses.svg",
            rating: 4.5,
            reviews_count: 64,
            is_active: true
        },
        {
            product_id: 7,
            category_id: 4,
            product_name: "Nordic Architect LED Desk Lamp",
            description: "Minimalist matte-aluminum desk lamp with 3 color temperatures (3000K-6000K), stepless touch dimming, glare-free diffuser, and built-in USB-C port.",
            price: 52.00,
            stock_quantity: 4,
            image_url: "images/lamp.svg",
            rating: 4.8,
            reviews_count: 89,
            is_active: true
        },
        {
            product_id: 8,
            category_id: 4,
            product_name: "BrewMaster Gooseneck Kettle",
            description: "Precision 0.9L electric pour-over kettle with 1-degree PID temperature control, brew stopwatch, and brushed food-grade stainless steel body.",
            price: 74.99,
            stock_quantity: 14,
            image_url: "images/kettle.svg",
            rating: 4.9,
            reviews_count: 153,
            is_active: true
        },
        {
            product_id: 9,
            category_id: 5,
            product_name: "StrideX Road Running Shoes",
            description: "Lightweight engineered-mesh running shoes with nitrogen-infused midsole foam and high-abrasion carbon rubber outsole for daily miles.",
            price: 112.00,
            stock_quantity: 16,
            image_url: "images/shoes.svg",
            rating: 4.7,
            reviews_count: 131,
            is_active: true
        },
        {
            product_id: 10,
            category_id: 5,
            product_name: "HydroPeak 1L Insulated Flask",
            description: "Double-wall vacuum insulated 18/8 stainless steel flask that keeps water icy cold for 24 hours or coffee piping hot for 12 hours.",
            price: 28.50,
            stock_quantity: 50,
            image_url: "images/bottle.svg",
            rating: 4.8,
            reviews_count: 204,
            is_active: true
        }
    ],
    users: [
        {
            user_id: 1,
            full_name: "Store Admin",
            email: "admin@shopflow.local",
            phone: "9990001111",
            address: "HQ Warehouse, Tech Park",
            role: "admin"
        },
        {
            user_id: 2,
            full_name: "Aarav Sharma",
            email: "customer@shopflow.local",
            phone: "9876543210",
            address: "42 MG Road, Indiranagar, Bengaluru 560038",
            role: "customer"
        }
    ],
    currentUserId: 2,
    cart: [
        { cart_id: 1, user_id: 2, product_id: 4, quantity: 1 }
    ],
    orders: [
        {
            order_id: 1001,
            user_id: 2,
            total_amount: 223.99,
            shipping_address: "42 MG Road, Indiranagar, Bengaluru 560038",
            order_status: "Delivered",
            order_date: "2026-12-04T10:15:00"
        },
        {
            order_id: 1002,
            user_id: 2,
            total_amount: 118.99,
            shipping_address: "42 MG Road, Indiranagar, Bengaluru 560038",
            order_status: "Pending",
            order_date: "2026-12-09T16:40:00"
        }
    ],
    order_items: [
        { order_item_id: 1, order_id: 1001, product_id: 1, quantity: 1, unit_price: 129.99 },
        { order_item_id: 2, order_id: 1001, product_id: 3, quantity: 1, unit_price: 94.00 },
        { order_item_id: 3, order_id: 1002, product_id: 9, quantity: 1, unit_price: 112.00 }
    ],
    payments: [
        {
            payment_id: 1,
            order_id: 1001,
            payment_method: "Credit Card",
            amount: 223.99,
            payment_status: "Completed",
            transaction_ref: "TXN-20261204-A9F21C",
            payment_date: "2026-12-04T10:15:05"
        },
        {
            payment_id: 2,
            order_id: 1002,
            payment_method: "Cash on Delivery",
            amount: 118.99,
            payment_status: "Pending",
            transaction_ref: "COD-20261209-B4D80E",
            payment_date: "2026-12-09T16:40:02"
        }
    ],
    nextIds: {
        product_id: 11,
        cart_id: 2,
        order_id: 1003,
        order_item_id: 4,
        payment_id: 3,
        user_id: 3
    }
};

const ShopFlowStore = {
    load() {
        try {
            const raw = localStorage.getItem(STORE_KEY);
            if (!raw) {
                const clone = structuredClone(DEFAULT_DB);
                this.save(clone);
                return clone;
            }
            return JSON.parse(raw);
        } catch {
            const clone = structuredClone(DEFAULT_DB);
            this.save(clone);
            return clone;
        }
    },

    save(db) {
        localStorage.setItem(STORE_KEY, JSON.stringify(db));
    },

    reset() {
        const clone = structuredClone(DEFAULT_DB);
        this.save(clone);
        return clone;
    },

    getCurrentUser(db) {
        if (!db.currentUserId) return null;
        return db.users.find((u) => u.user_id === db.currentUserId) || null;
    },

    getCategoryName(db, categoryId) {
        const cat = db.categories.find((c) => c.category_id === Number(categoryId));
        return cat ? cat.category_name : "General";
    },

    getCartCount(db) {
        if (!db.currentUserId) return 0;
        return db.cart
            .filter((item) => item.user_id === db.currentUserId)
            .reduce((sum, item) => sum + item.quantity, 0);
    },

    getCartDetails(db) {
        if (!db.currentUserId) {
            return { items: [], subtotal: 0, shipping: 0, total: 0, totalQty: 0 };
        }
        const items = db.cart
            .filter((c) => c.user_id === db.currentUserId)
            .map((c) => {
                const product = db.products.find((p) => p.product_id === c.product_id);
                if (!product) return null;
                return {
                    ...c,
                    product,
                    category_name: this.getCategoryName(db, product.category_id),
                    line_total: Number((product.price * c.quantity).toFixed(2))
                };
            })
            .filter(Boolean);

        const subtotal = Number(items.reduce((s, i) => s + i.line_total, 0).toFixed(2));
        const shipping = subtotal === 0 ? 0 : subtotal >= 100 ? 0 : 6.99;
        const total = Number((subtotal + shipping).toFixed(2));
        const totalQty = items.reduce((s, i) => s + i.quantity, 0);
        return { items, subtotal, shipping, total, totalQty };
    },

    generateTxRef(method) {
        const prefix = method === "Cash on Delivery" ? "COD" : "TXN";
        const d = new Date();
        const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
        const rand = Math.random().toString(16).slice(2, 8).toUpperCase();
        return `${prefix}-${ymd}-${rand}`;
    },

    formatMoney(val) {
        return `$${Number(val || 0).toFixed(2)}`;
    },

    formatDate(iso) {
        if (!iso) return "";
        const d = new Date(iso);
        return d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    }
};
