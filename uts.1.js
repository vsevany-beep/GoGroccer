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
        name: "Fresh Fuji Apples",
        price: 30000,
        stockCount: 10,
        barcode: "08419247912648"
    },

    milk: {
        id: "milk",
        name: "Fresh Milk",
        price: 18000,
        barcode: "13423526346363"
    },

    bread: {
        id: "bread",
        name: "Whole Grain Bread",
        price: 15000,
        barcode: "1234567890123"
    },

    banana: {
        id: "banana",
        name: "Banana",
        price: 18000,
        barcode: "878655554"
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
        // Restore the previous cart if saving fails.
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
   TODAY'S DEALS BUTTONS
========================= */

document.querySelectorAll(".deal-card").forEach(card => {
    const button = card.querySelector(".add-to-cart");

    if (!button) return;

    button.addEventListener("click", function () {
        const productId = card.dataset.id;

        if (addToCart(productId)) {
            alert(dealProducts[productId].name + " added to your cart!");
        }
    });
});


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
    var PRODUCT_IMAGES = {
        apple:  "redApple.png",
        milk:   "freshmilk.png",
        bread:  "bread.png",
        banana: ""   // no image file for banana yet
    };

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
        showToast({
            type:   "success",
            title:  "Added to cart!",
            body:   product.name + "  ·  Rp " +
                    product.price.toLocaleString("id-ID") +
                    "  ·  Qty: " + qty,
            imgSrc: PRODUCT_IMAGES[product.id] || ""
        });
    }

    function toastNotFound(barcode) {
        showToast({
            type:  "error",
            title: "Product not found",
            body:  "Barcode " + barcode + " is not in our catalog. " +
                   "Please try again."
        });
    }

    function toastOutOfStock(product) {
        showToast({
            type:  "warning",
            title: "Out of stock",
            body:  "Sorry, " + product.name +
                   " is currently out of stock."
        });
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
            { facingMode: { ideal: "environment" } },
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
                // ── DIAGNOSTIC: surface exact error on-screen ──
                // Shows the full raw value Html5Qrcode rejected with,
                // readable on iPhone without a connected debugger.
                var rawErr    = String(err);
                var errType   = typeof err;
                var errName   = (err && err.name)    ? String(err.name)    : "(none)";
                var errMsg    = (err && err.message) ? String(err.message) : "(none)";
                var hasMedia  = typeof navigator !== "undefined" &&
                                navigator.mediaDevices ? "yes" : "no";
                var hasGUM    = typeof navigator !== "undefined" &&
                                navigator.mediaDevices &&
                                navigator.mediaDevices.getUserMedia ? "yes" : "no";

                console.error("[GoGrocer DIAG] err:", err);
                console.error("[GoGrocer DIAG] typeof err:", errType);
                console.error("[GoGrocer DIAG] err.name:", errName);
                console.error("[GoGrocer DIAG] err.message:", errMsg);
                console.error("[GoGrocer DIAG] navigator.mediaDevices:", hasMedia);
                console.error("[GoGrocer DIAG] getUserMedia available:", hasGUM);

                setMessage(
                    "Scanner error: " + rawErr,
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

