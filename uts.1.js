/* =========================
   MOBILE HAMBURGER MENU
========================= */

const menuToggle = document.getElementById("menu-toggle");
const navLinks = document.getElementById("nav-links");

if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", function () {
        navLinks.classList.toggle("active");

        const isOpen = navLinks.classList.contains("active");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
    });
}


/* =========================
   PRODUCT CATALOG
========================= */

const dealProducts = {
    apple: {
        id: "apple",
        name: "Fuji Apples",
        price: 30000,
        stockCount: 10,
        barcode: "2000000000015",
        category: "fruits",
        discount: "25% OFF"
    },
    banana: {
        id: "banana",
        name: "Banana",
        price: 18000,
        stockCount: 25,
        barcode: "2000000000022",
        category: "fruits",
        discount: "10% OFF"
    },
    orange: {
        id: "orange",
        name: "Orange",
        price: 20000,
        stockCount: 22,
        barcode: "2000000000039",
        category: "fruits"
    },
    strawberry: {
        id: "strawberry",
        name: "Strawberries",
        price: 28000,
        stockCount: 14,
        barcode: "2000000000046",
        category: "fruits",
        discount: "15% OFF"
    },
    broccoli: {
        id: "broccoli",
        name: "Broccoli",
        price: 15000,
        stockCount: 18,
        barcode: "2000000000053",
        category: "vegetables"
    },
    carrot: {
        id: "carrot",
        name: "Carrots",
        price: 14000,
        stockCount: 20,
        barcode: "2000000000060",
        category: "vegetables"
    },
    milk: {
        id: "milk",
        name: "Fresh Milk",
        price: 18000,
        stockCount: 20,
        barcode: "2000000000077",
        category: "dairy",
        discount: "15% OFF"
    },
    cheese: {
        id: "cheese",
        name: "Cheese",
        price: 35000,
        stockCount: 12,
        barcode: "2000000000084",
        category: "dairy"
    },
    yogurt: {
        id: "yogurt",
        name: "Yogurt",
        price: 22000,
        stockCount: 8,
        barcode: "2000000000091",
        category: "dairy"
    },
    bread: {
        id: "bread",
        name: "Whole Grain Bread",
        price: 15000,
        stockCount: 18,
        barcode: "2000000000107",
        category: "bakery",
        discount: "10% OFF"
    },
    croissant: {
        id: "croissant",
        name: "Croissant",
        price: 20000,
        stockCount: 12,
        barcode: "2000000000114",
        category: "bakery"
    },
    orangejuice: {
        id: "orangejuice",
        name: "Orange Juice",
        price: 25000,
        stockCount: 10,
        barcode: "2000000000121",
        category: "beverages"
    }
};


/* =========================
   CART STORAGE
========================= */

const CART_KEY = "gogrocerCart";

function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch (error) {
        console.error("Unable to load cart:", error);
        return [];
    }
}

let cart = loadCart();

function saveCart() {
    try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
        updateCartBadge();
        return true;
    } catch (error) {
        console.error("Unable to save cart:", error);
        alert("Unable to save your cart. Please try again.");
        return false;
    }
}


/* =========================
   CART BADGE
========================= */

function updateCartBadge() {
    const badge = document.getElementById("cartBadge");
    if (!badge) return;

    const quantity = cart.reduce(
        (sum, item) => sum + (Number(item.quantity) || 0),
        0
    );

    badge.textContent = quantity;
}


/* =========================
   ADD PRODUCT TO CART
========================= */

function addToCart(productId) {
    const product = dealProducts[productId];
    if (!product) {
        showScannerMessage("Product not found.", "error");
        return false;
    }
    // Stock check: prevent adding more than stockCount
    if (typeof product.stockCount === "number") {
        const inCart = cart.find(item => item.id === productId);
        const currentQty = inCart ? inCart.quantity : 0;
        if (currentQty >= product.stockCount) {
            showScannerMessage(product.name + " is out of stock.", "error");
            showDealToast(product, 0, "outofstock");
            return false;
        }
    }
    const existing = cart.find(item => item.id === productId);
    if (existing) {
        existing.quantity = (Number(existing.quantity) || 0) + 1;
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity: 1
        });
    }
    if (!saveCart()) {
        if (existing) {
            existing.quantity -= 1;
        } else {
            cart.pop();
        }
        return false;
    }
    return true;
}


/* =========================
   SUCCESS / ERROR MESSAGE
========================= */

function showScannerMessage(message, type) {
    const scannerMessage = document.getElementById("scanner-message");

    if (!scannerMessage) {
        alert(message);
        return;
    }

    scannerMessage.textContent = message;
    if (type === "success") {
        scannerMessage.style.color = "#218838";
    } else if (type === "error") {
        scannerMessage.style.color = "#d62828";
    } else {
        scannerMessage.style.color = "#526358";  // neutral info
    }
}


/* =========================
   TODAY'S DEALS — ADD TO CART
   Event delegation on the grid container so it works
   after cards are re-rendered by filter/search.
========================= */

function handleDealCardClick(event) {
    const btn = event.target.closest(".add-to-cart");
    if (!btn) return;
    const card = btn.closest(".deal-card");
    if (!card) return;
    const productId = card.dataset.id;
    const product = dealProducts[productId];
    if (!product) return;
    if (addToCart(productId)) {
        const inCart = cart.find(item => item.id === productId);
        const qty = inCart ? inCart.quantity : 1;
        showDealToast(product, qty, "success");
    }
}

function attachDealCardListeners() {
    const grid = document.getElementById("deals-grid");
    if (!grid) return;
    grid.removeEventListener("click", handleDealCardClick);
    grid.addEventListener("click", handleDealCardClick);
}

/* =========================
   PRODUCT SEARCH & CATEGORY FILTER
========================= */

let activeCategory = "all";
let searchQuery    = "";

/* Real product photographs — Unsplash (free to use under Unsplash Licence)
   Sources: unsplash.com */
var PRODUCT_PHOTO_URLS = {
    /* ── Fruits ── */
    apple:       "https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?w=600&auto=format&fit=crop&q=80",
    banana:      "https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=600&auto=format&fit=crop&q=80",
    orange:      "https://images.unsplash.com/photo-1547514701-42782101795e?w=600&auto=format&fit=crop&q=80",
    strawberry:  "https://images.unsplash.com/photo-1464965911861-746a04b4bca6?w=600&auto=format&fit=crop&q=80",
    /* ── Vegetables ── */
    broccoli:    "https://images.unsplash.com/photo-1584270354949-c26b0d5b4a0c?w=600&auto=format&fit=crop&q=80",
    carrot:      "https://images.unsplash.com/photo-1633380110125-f6e685676160?w=600&auto=format&fit=crop&q=80",
    /* ── Dairy ── */
    milk:        "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=600&auto=format&fit=crop&q=80",
    cheese:      "https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=600&auto=format&fit=crop&q=80",
    yogurt:      "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=600&auto=format&fit=crop&q=80",
    /* ── Bakery ── */
    bread:       "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop&q=80",
    croissant:   "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop&q=80",
    /* ── Beverages ── */
    orangejuice: "https://images.unsplash.com/photo-1621506289937-a8e4df240d0b?w=600&auto=format&fit=crop&q=80"
};

function getProductImageSrc(product) {
    return PRODUCT_PHOTO_URLS[product.id] || "";
}

function getDiscountLabel(product) {
    return product.discount || null;
}

function formatPrice(price) {
    return "Rp " + price.toLocaleString("id-ID");
}

function getCategoryEmoji(category) {
    const map = {
        fruits: "🍎", vegetables: "🥦",
        dairy: "🥛", bakery: "🍞", beverages: "🧃"
    };
    return map[category] || "🛒";
}

function safeText(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

/* Global onerror handler for product images — avoids nested-quote issues
   in JS string concatenation. Hides the broken img so the placeholder shows. */
function gogrocerImgErr(img) {
    img.onerror = null;        // prevent infinite loop
    img.style.display = 'none'; // hide broken img; placeholder shows through
}

/* =========================
   BARCODE RENDERING
   Injects a real EAN-13 SVG barcode into a card element
   using the JsBarcode library (loaded in index.html).
========================= */
function renderBarcodeOnCard(card, barcode) {
    if (typeof JsBarcode === "undefined") return;
    var wrap = card.querySelector(".deal-card-barcode-wrap");
    if (!wrap) return;
    var svg = wrap.querySelector("svg");
    if (!svg) return;
    try {
        JsBarcode(svg, barcode, {
            format:       "EAN13",
            lineColor:    "#110072",
            width:        1.4,
            height:       40,
            displayValue: true,
            fontSize:     10,
            margin:       4,
            background:   "#ffffff"
        });
    } catch (e) {
        wrap.style.display = "none";
        console.warn("[GoGrocer] JsBarcode render failed for", barcode, e);
    }
}

function buildDealCard(product) {
    const card = document.createElement("div");
    card.className = "deal-card";
    card.dataset.id = product.id;
    card.dataset.category = product.category || "all";

    const imgSrc   = getProductImageSrc(product);
    const discount = getDiscountLabel(product);

    // ── Image container (1:1 aspect-ratio box) ──────────────
    let imgHtml = '<div class="deal-card-img-wrap">';
    if (imgSrc) {
        imgHtml += '<img src="' + imgSrc + '"'
                +  ' alt="' + safeText(product.name) + '"'
                +  ' loading="lazy"'
                +  ' crossorigin="anonymous"'
                +  ' onerror="gogrocerImgErr(this)"'
                +  '>';
    }
    imgHtml += '<div class="deal-card-placeholder" aria-hidden="true">'
            +  getCategoryEmoji(product.category)
            +  '</div>';   /* always present — hidden by img when it loads */
    imgHtml += '</div>';   /* /deal-card-img-wrap */

    // ── Card body (flex column, pushes button to bottom) ────
    let bodyHtml = '<div class="deal-card-body">';

    bodyHtml += '<h3>' + safeText(product.name) + '</h3>';

    bodyHtml += '<div class="deal-card-discount-wrap">';
    if (discount) {
        bodyHtml += '<span class="discount">' + safeText(discount) + '</span>';
    }
    bodyHtml += '</div>';

    bodyHtml += '<p class="price">' + formatPrice(product.price) + '</p>';

    if (typeof product.stockCount === "number") {
        const cls = product.stockCount <= 5
            ? "deal-card-stock deal-card-stock--low"
            : "deal-card-stock";
        const label = product.stockCount <= 5
            ? "Only " + product.stockCount + " left!"
            : "In stock: " + product.stockCount;
        bodyHtml += '<p class="' + cls + '">' + label + '</p>';
    }

    bodyHtml += '<div class="deal-card-spacer"></div>';
    bodyHtml += '<button type="button" class="add-to-cart">Add to Cart</button>';

    // ── EAN-13 barcode strip ─────────────────────────────
    if (product.barcode) {
        bodyHtml += '<div class="deal-card-barcode-wrap" aria-label="Barcode: ' + product.barcode + '">';
        bodyHtml += '<svg class="deal-card-barcode-svg"></svg>';
        bodyHtml += '</div>';
    }

    bodyHtml += '</div>'; /* /deal-card-body */

    card.innerHTML = imgHtml + bodyHtml;

    if (product.barcode) {
        renderBarcodeOnCard(card, product.barcode);
    }

    return card;
}

function renderDealsGrid() {
    const grid = document.getElementById("deals-grid");
    if (!grid) return;

    const q = searchQuery.trim().toLowerCase();

    const filtered = Object.values(dealProducts).filter(function (p) {
        const matchCat    = (activeCategory === "all") || (p.category === activeCategory);
        const matchSearch = !q || p.name.toLowerCase().includes(q);
        return matchCat && matchSearch;
    });

    grid.replaceChildren();

    if (filtered.length === 0) {
        const empty = document.createElement("p");
        empty.className = "deals-empty";
        empty.textContent =
            "No products found. Try a different search or category.";
        grid.appendChild(empty);
    } else {
        filtered.forEach(function (p) {
            grid.appendChild(buildDealCard(p));
        });
    }

    attachDealCardListeners();
}

/* =========================
   DEAL TOAST NOTIFICATIONS
   Global function — usable by deals cards and scanner.
========================= */
function showDealToast(product, qty, type) {
    // Delegate to the IIFE toast system if available,
    // otherwise fall back to a lightweight inline toast.
    const container = (function () {
        let el = document.getElementById("gg-toast-container");
        if (!el) {
            el = document.createElement("div");
            el.id = "gg-toast-container";
            document.body.appendChild(el);
        }
        return el;
    }());

    const icons = { success: "✅", error: "❌", outofstock: "⚠️" };
    const imgSrc = PRODUCT_PHOTO_URLS[product.id] || "";

    const toast = document.createElement("div");
    toast.className = "gg-toast gg-toast--" + (type === "success" ? "success" :
                       type === "outofstock" ? "warning" : "error");
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");

    let html = "";
    if (imgSrc) {
        html += '<img class="gg-toast__img" src="' + imgSrc +
                '" alt="" aria-hidden="true">';
    }
    html += '<div class="gg-toast__body">';
    html += '<span class="gg-toast__icon" aria-hidden="true">' +
            (icons[type] || "ℹ️") + "</span>";
    html += '<div class="gg-toast__text">';
    if (type === "success") {
        html += '<strong class="gg-toast__title">Added to cart!</strong>';
        html += '<p class="gg-toast__detail">' +
                product.name + "  ·  Rp " +
                product.price.toLocaleString("id-ID") +
                "  ·  Qty: " + qty + "</p>";
    } else if (type === "outofstock") {
        html += '<strong class="gg-toast__title">Out of stock</strong>';
        html += '<p class="gg-toast__detail">Sorry, ' +
                product.name + " is currently out of stock.</p>";
    } else {
        html += '<strong class="gg-toast__title">Not found</strong>';
        html += '<p class="gg-toast__detail">' + product.name + "</p>";
    }
    html += "</div></div>";
    html += '<button class="gg-toast__close" aria-label="Dismiss">×</button>';

    toast.innerHTML = html;
    toast.querySelector(".gg-toast__close").addEventListener("click", function () {
        dismissDealToast(toast);
    });

    container.appendChild(toast);
    requestAnimationFrame(function () {
        requestAnimationFrame(function () {
            toast.classList.add("gg-toast--visible");
        });
    });
    setTimeout(function () { dismissDealToast(toast); }, 3200);
}

function dismissDealToast(toast) {
    if (!toast || !toast.parentNode) return;
    toast.classList.remove("gg-toast--visible");
    toast.classList.add("gg-toast--hiding");
    setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    }, 350);
}

function initFilterAndSearch() {
    // Category tab clicks
    const tabsContainer = document.getElementById("category-tabs");
    if (tabsContainer) {
        tabsContainer.addEventListener("click", function (e) {
            const btn = e.target.closest(".cat-tab");
            if (!btn) return;
            tabsContainer.querySelectorAll(".cat-tab").forEach(function (t) {
                t.classList.remove("cat-tab--active");
                t.setAttribute("aria-pressed", "false");
            });
            btn.classList.add("cat-tab--active");
            btn.setAttribute("aria-pressed", "true");
            activeCategory = btn.dataset.category;
            renderDealsGrid();
        });
    }

    // Search input
    const searchInput = document.getElementById("deals-search");
    if (searchInput) {
        searchInput.addEventListener("input", function () {
            searchQuery = searchInput.value;
            renderDealsGrid();
        });
        const clearBtn = document.getElementById("deals-search-clear");
        if (clearBtn) {
            clearBtn.addEventListener("click", function () {
                searchInput.value = "";
                searchQuery = "";
                searchInput.focus();
                renderDealsGrid();
            });
        }
    }

    // Initial render
    renderDealsGrid();
}

if (document.getElementById("deals-grid")) {
    initFilterAndSearch();
}


/* =========================
   BARCODE INPUT FORM
========================= */

const barcodeForm = document.getElementById("barcode-form");
const barcodeInput = document.getElementById("barcode-input");

if (barcodeForm && barcodeInput) {
    barcodeForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const enteredBarcode = barcodeInput.value.trim();

        const product = Object.values(dealProducts).find(
            item => item.barcode === enteredBarcode
        );

        if (!product) {
            showScannerMessage(
                "Product not found. Please check the barcode.",
                "error"
            );
            return;
        }

        if (addToCart(product.id)) {
            showScannerMessage(
                product.name + " has successfully been added to your cart!",
                "success"
            );

            barcodeInput.value = "";

            window.setTimeout(function () {
                window.location.href = "cart.html";
            }, 1500);
        }
    });
}


/* =========================
   INITIALIZE CART BADGE
========================= */

updateCartBadge();

/* ==========================================================
   CAMERA BARCODE SCANNER  —  GoGrocer v2
   ──────────────────────────────────────────────────────────
   Fixes applied vs previous version:
   A. formatsToSupport now passed to the Html5Qrcode CONSTRUCTOR
      (not to start()), which is the only place ZXing respects it.
   B. useBarCodeDetectorIfSupported set to false in constructor so
      ZXing always runs and our format list is honoured. The native
      BarcodeDetector API (Chrome 2.3.4+) ignores formatsToSupport.
   C. videoConstraints removed from getCameraConfig(); camera
      constraint belongs only as first arg to start().
   D. EAN-13 leading-zero fix: ZXing sometimes strips a leading "0"
      from 13-digit EAN barcodes, returning 12 digits. We pad back.
   E. Full toast notification system (Part 3).
   F. Debounce per product (Part 4).
   G. Barcode debug display on every scan attempt.
========================================================== */
(function () {
    "use strict";

    /* ── DOM refs ──────────────────────────────────────────── */
    var startBtn  = document.getElementById("start-scanner");
    var stopBtn   = document.getElementById("stop-scanner");
    var readerDiv = document.getElementById("reader");

    // Only run on pages that have the scanner section.
    if (!startBtn || !readerDiv) return;

    /* ── State ─────────────────────────────────────────────── */
    var scanner         = null;
    var isRunning       = false;
    var lastScannedCode = "";
    var debounceTimer   = null;
    var DEBOUNCE_MS     = 3000;

    /* ── Product image map (for toast display) ─────────────── */
    var PRODUCT_IMAGES = PRODUCT_PHOTO_URLS;

    /* ════════════════════════════════════════════════════════
       TOAST NOTIFICATION SYSTEM
    ════════════════════════════════════════════════════════ */
    var toastContainer = null;

    function getToastContainer() {
        if (!toastContainer) {
            toastContainer = document.createElement("div");
            toastContainer.id = "gg-toast-container";
            document.body.appendChild(toastContainer);
        }
        return toastContainer;
    }

    /**
     * Show a toast notification.
     * @param {object} opts
     *   opts.type      – "success" | "error" | "warning"
     *   opts.title     – bold heading text
     *   opts.body      – detail text (optional)
     *   opts.imgSrc    – product image URL (optional)
     *   opts.duration  – ms before auto-dismiss (default 3200)
     */
    function showToast(opts) {
        var container = getToastContainer();
        var type      = opts.type    || "success";
        var title     = opts.title   || "";
        var body      = opts.body    || "";
        var imgSrc    = opts.imgSrc  || "";
        var duration  = opts.duration != null ? opts.duration : 3200;

        var icons = { success: "✅", error: "❌", warning: "⚠️" };

        // Build toast element
        var toast = document.createElement("div");
        toast.className = "gg-toast gg-toast--" + type;
        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");

        var html = "";

        // Product image (optional)
        if (imgSrc) {
            html += '<img class="gg-toast__img" src="' + imgSrc +
                    '" alt="" aria-hidden="true">';
        }

        html += '<div class="gg-toast__body">';
        html += '<span class="gg-toast__icon" aria-hidden="true">' +
                (icons[type] || "ℹ️") + "</span>";
        html += '<div class="gg-toast__text">';
        if (title) {
            html += '<strong class="gg-toast__title">' +
                    escapeHtml(title) + "</strong>";
        }
        if (body) {
            html += '<p class="gg-toast__detail">' +
                    escapeHtml(body) + "</p>";
        }
        html += "</div>"; // .gg-toast__text
        html += "</div>"; // .gg-toast__body

        // Close button
        html += '<button class="gg-toast__close" aria-label="Dismiss">' +
                "×</button>";

        toast.innerHTML = html;

        // Close on button click
        toast.querySelector(".gg-toast__close").addEventListener(
            "click",
            function () { dismissToast(toast); }
        );

        container.appendChild(toast);

        // Animate in (allow paint first)
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                toast.classList.add("gg-toast--visible");
            });
        });

        // Auto-dismiss
        if (duration > 0) {
            setTimeout(function () { dismissToast(toast); }, duration);
        }

        return toast;
    }

    function dismissToast(toast) {
        if (!toast || !toast.parentNode) return;
        toast.classList.remove("gg-toast--visible");
        toast.classList.add("gg-toast--hiding");
        setTimeout(function () {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 350);
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    /* ── Success toast ─────────────────────────────────────── */
    function toastProductAdded(product, quantity) {
        var qty = quantity || 1;
        // Delegate to the global showDealToast so both the
        // scanner and the deals cards share one toast system.
        if (typeof showDealToast === "function") {
            showDealToast(product, qty, "success");
        }
    }

    function toastNotFound(barcode) {
        var fakeProduct = { id: "unknown", name: "Barcode " + barcode + " not in catalog", price: 0 };
        if (typeof showDealToast === "function") {
            showDealToast(fakeProduct, 0, "error");
        }
    }

    function toastOutOfStock(product) {
        if (typeof showDealToast === "function") {
            showDealToast(product, 0, "outofstock");
        }
    }

    /* ════════════════════════════════════════════════════════
       INLINE STATUS MESSAGE (keeps existing #scanner-message)
    ════════════════════════════════════════════════════════ */
    function setMessage(text, type) {
        showScannerMessage(text, type);
    }

    /* ════════════════════════════════════════════════════════
       SCANNER UI HELPERS
    ════════════════════════════════════════════════════════ */
    function setScannerRunning(running) {
        isRunning        = running;
        startBtn.hidden  = running;
        if (stopBtn) stopBtn.hidden = !running;

        if (running) {
            readerDiv.classList.add("scanner-active");
        } else {
            readerDiv.classList.remove("scanner-active");
        }
    }

    /* ════════════════════════════════════════════════════════
       EAN-13 LEADING-ZERO FIX
       ZXing (the decoder inside Html5Qrcode) sometimes returns
       12 digits for a 13-digit EAN-13, stripping the leading "0".
       We detect this and pad back so catalog lookups succeed.
    ════════════════════════════════════════════════════════ */
    function normaliseBarcode(raw) {
        var s = raw.trim();

        // Check whether any product has a 13-digit barcode whose
        // leading "0" was stripped.
        var padded = "0" + s;
        var products = Object.values(dealProducts);
        for (var i = 0; i < products.length; i++) {
            if (products[i].barcode === padded) return padded;
        }

        return s;
    }

    /* ════════════════════════════════════════════════════════
       SCAN SUCCESS CALLBACK
    ════════════════════════════════════════════════════════ */
    function onScanSuccess(decodedText, decodedResult) {
        var code = normaliseBarcode(decodedText);

        // ── Debug: always show the detected barcode value ──
        setMessage("Scanned: " + code, "info");

        // ── Debounce: ignore same code within cooldown window ──
        if (code === lastScannedCode && debounceTimer) return;

        lastScannedCode = code;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
            lastScannedCode = "";
        }, DEBOUNCE_MS);

        // ── Product lookup ─────────────────────────────────
        var product = null;
        var products = Object.values(dealProducts);
        for (var i = 0; i < products.length; i++) {
            if (products[i].barcode === code) {
                product = products[i];
                break;
            }
        }

        if (!product) {
            toastNotFound(code);
            setMessage("Not found: " + code, "error");
            return;
        }

        // ── Stock check ────────────────────────────────────
        if (typeof product.stockCount === "number" &&
            product.stockCount <= 0) {
            toastOutOfStock(product);
            setMessage(product.name + " is out of stock.", "error");
            return;
        }

        // ── Add to cart ────────────────────────────────────
        if (addToCart(product.id)) {
            // Find current quantity in cart for the toast
            var cartItem = cart.find(function (item) {
                return item.id === product.id;
            });
            var qty = cartItem ? cartItem.quantity : 1;

            toastProductAdded(product, qty);
            setMessage("✓ " + product.name + " added to cart!", "success");

            // Green flash on the reader border
            readerDiv.classList.add("scanner-flash");
            setTimeout(function () {
                readerDiv.classList.remove("scanner-flash");
            }, 500);
        }
    }

    /* ── Frame error callback — silent (normal during scanning) */
    function onScanError() {
        // Intentionally suppressed — every unreadable frame fires this.
    }

    /* ════════════════════════════════════════════════════════
       START SCANNER
       KEY FIXES:
       - formatsToSupport goes in the CONSTRUCTOR config
       - useBarCodeDetectorIfSupported: false → ZXing always runs
       - videoConstraints removed from start() config
    ════════════════════════════════════════════════════════ */
    function startScanner() {
        if (typeof Html5Qrcode === "undefined") {
            setMessage(
                "Scanner library failed to load. " +
                "Check your internet connection and refresh.",
                "error"
            );
            showToast({
                type: "error",
                title: "Scanner unavailable",
                body: "Html5-Qrcode library did not load. Refresh the page."
            });
            return;
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMessage(
                "Camera access is not supported on this browser. " +
                "Use Chrome, Safari 14.5+, or Firefox on HTTPS.",
                "error"
            );
            return;
        }

        setMessage("Requesting camera permission…", "info");
        setScannerRunning(true);

        // ─────────────────────────────────────────────────
        // CONSTRUCTOR — formatsToSupport MUST go here.
        // useBarCodeDetectorIfSupported: false ensures ZXing
        // runs (instead of native BarcodeDetector which ignores
        // our format list).
        // ─────────────────────────────────────────────────
        var formats = [];
        if (typeof Html5QrcodeSupportedFormats !== "undefined") {
            var F = Html5QrcodeSupportedFormats;
            // Core formats needed for GoGrocer barcodes
            var wanted = [
                "CODE_128",   // our test PDF barcodes
                "EAN_13",     // standard grocery barcodes
                "EAN_8",
                "UPC_A",
                "UPC_E",
                "QR_CODE"     // keep QR support as well
            ];
            wanted.forEach(function (name) {
                if (typeof F[name] !== "undefined") {
                    formats.push(F[name]);
                }
            });
        }
        // If the enum isn't available fall back to no restriction
        // (all formats), which is better than crashing.
        var constructorConfig = {
            verbose: false,
            useBarCodeDetectorIfSupported: false
        };
        if (formats.length > 0) {
            constructorConfig.formatsToSupport = formats;
        }

        scanner = new Html5Qrcode("reader", constructorConfig);

        // ─────────────────────────────────────────────────
        // START — camera constraint is first arg,
        // scan config (fps, qrbox) is second arg.
        // No videoConstraints here.
        // ─────────────────────────────────────────────────
        // ── iOS Safari compatibility notes ───────────────────────
        // 1. qrbox must be a plain static object, NOT a function.
        //    A function receives w=0,h=0 on iOS before the video
        //    stream is attached, producing a zero/negative scan
        //    region that crashes start() (issues #820, #298).
        // 2. aspectRatio is omitted entirely.
        //    iOS 17+ Safari treats it as a hard getUserMedia
        //    constraint and throws OverconstrainedError or produces
        //    a black screen (issues #846, #890). Desktop/Android
        //    are unaffected by its absence.
        var scanConfig = {
            fps: 15,
            qrbox: { width: 250, height: 150 },
            rememberLastUsedCamera: true,
            showTorchButtonIfSupported: true
        };

        scanner.start(
            { facingMode: "environment" },
            scanConfig,
            onScanSuccess,
            onScanError
        ).then(function () {
            setMessage("Camera ready — point at a barcode.", "info");
        }).catch(function (err) {
            setScannerRunning(false);
            scanner = null;

            var msg = err && err.message
                ? err.message.toLowerCase()
                : String(err).toLowerCase();

            console.error("[GoGrocer scanner] start() error:", err);

            if (msg.includes("permission") || msg.includes("denied") ||
                msg.includes("notallowed")) {
                setMessage(
                    "Camera permission denied. Allow camera access in " +
                    "your browser settings and try again.",
                    "error"
                );
                showToast({
                    type: "error",
                    title: "Camera permission denied",
                    body: "Go to browser Settings → Site permissions → " +
                          "Camera and allow this site."
                });
            } else if (msg.includes("notfound") ||
                       msg.includes("devicenotfound")) {
                setMessage(
                    "No camera detected. Use manual barcode entry below.",
                    "error"
                );
            } else if (msg.includes("notreadable") ||
                       msg.includes("in use")) {
                setMessage(
                    "Camera is in use by another app. Close it and retry.",
                    "error"
                );
            } else if (msg.includes("insecure") ||
                       msg.includes("https")) {
                setMessage(
                    "Camera requires HTTPS. " +
                    "Open this page over https:// or localhost.",
                    "error"
                );
            } else if (msg.includes("overconstrained") ||
                       (err && err.name === "OverconstrainedError")) {
                // iOS Safari: aspectRatio or other constraint rejected
                setMessage(
                    "Camera configuration not supported on this device. " +
                    "Please use manual barcode entry below.",
                    "error"
                );
            } else if (msg.includes("abort") ||
                       (err && err.name === "AbortError")) {
                // iOS Safari: stream was interrupted mid-start
                setMessage(
                    "Camera was interrupted. Please tap Start again.",
                    "error"
                );
            } else {
                // Log the raw error for debugging without exposing
                // internal strings to the user.
                console.error("[GoGrocer scanner] start() unhandled error:", err);
                setMessage(
                    "Could not start camera. Please try again or " +
                    "use manual barcode entry below.",
                    "error"
                );
            }
        });
    }

    /* ════════════════════════════════════════════════════════
       STOP SCANNER
    ════════════════════════════════════════════════════════ */
    function stopScanner() {
        if (!scanner) {
            setScannerRunning(false);
            return;
        }
        scanner.stop()
            .then(function () {
                scanner.clear();
                scanner = null;
                setScannerRunning(false);
                setMessage("Scanner stopped. Ready to scan again.", "info");
            })
            .catch(function (err) {
                scanner = null;
                setScannerRunning(false);
                console.warn("[GoGrocer scanner] stop() warning:", err);
            });
    }

    /* ── Button listeners ──────────────────────────────────── */
    startBtn.addEventListener("click", function () {
        if (!isRunning) startScanner();
    });

    if (stopBtn) {
        stopBtn.addEventListener("click", function () {
            if (isRunning) stopScanner();
        });
    }

    /* ── Auto-stop when tab/page hidden ───────────────────── */
    document.addEventListener("visibilitychange", function () {
        if (document.hidden && isRunning) stopScanner();
    });

}());

