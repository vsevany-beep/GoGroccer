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
   CAMERA BARCODE SCANNER  (Html5-Qrcode v2.3.8)
   ──────────────────────────────────────────────────────────
   Requirements met:
   1.  Html5Qrcode library loaded via CDN in index.html
   2.  #start-scanner button wired to click listener
   3.  Camera permission requested on start
   4.  Live preview rendered inside #reader
   5.  Barcodes detected automatically
   6.  Product looked up in dealProducts catalog
   7.  addToCart() called on match
   8.  Cart badge updated via saveCart() → updateCartBadge()
   9.  Debounce: same barcode ignored for 3 s after a scan
   10. #stop-scanner button stops the stream
   11. Errors: permission denied, no camera, unknown barcode
   12. Manual barcode form untouched and still works
========================================================== */
(function () {
    "use strict";

    /* ── DOM refs ─────────────────────────────────────── */
    const startBtn  = document.getElementById("start-scanner");
    const stopBtn   = document.getElementById("stop-scanner");
    const readerDiv = document.getElementById("reader");

    // Only run on pages that actually have the scanner section.
    if (!startBtn || !readerDiv) return;

    /* ── State ────────────────────────────────────────── */
    let scanner        = null;   // Html5Qrcode instance
    let isRunning      = false;
    let lastScannedCode = "";
    let debounceTimer  = null;
    const DEBOUNCE_MS  = 3000;   // ignore same barcode for 3 s

    /* ── Helpers ──────────────────────────────────────── */
    function setMessage(text, type) {
        showScannerMessage(text, type);  // existing function in uts.1.js
    }

    function setScannerRunning(running) {
        isRunning = running;
        startBtn.hidden = running;
        stopBtn.hidden  = !running;

        // Visual feedback on the reader container
        if (running) {
            readerDiv.classList.add("scanner-active");
        } else {
            readerDiv.classList.remove("scanner-active");
        }
    }

    /* ── Build camera config ──────────────────────────── */
    // facingMode "environment" = rear camera (better for barcodes).
    // Falls back gracefully to front camera if rear is unavailable.
    function getCameraConfig() {
        return {
            fps: 10,          // frames per second to analyse
            qrbox: { width: 280, height: 160 },  // scan region overlay
            aspectRatio: 1.5,
            videoConstraints: {
                facingMode: { ideal: "environment" }
            },
            rememberLastUsedCamera: true,
            showTorchButtonIfSupported: true
        };
    }

    /* ── Success callback (barcode detected) ──────────── */
    function onScanSuccess(decodedText) {
        // Debounce: skip if same code scanned within 3 s
        if (decodedText === lastScannedCode && debounceTimer) return;

        lastScannedCode = decodedText;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(function () {
            lastScannedCode = "";
        }, DEBOUNCE_MS);

        // Look up the product in the existing catalog
        const product = Object.values(dealProducts).find(
            function (item) { return item.barcode === decodedText; }
        );

        if (!product) {
            setMessage(
                "Barcode " + decodedText + " not found in our catalog.",
                "error"
            );
            return;
        }

        // Add to cart using the existing addToCart() function
        if (addToCart(product.id)) {
            setMessage(
                "✓ " + product.name + " added to your cart!",
                "success"
            );

            // Brief flash on the reader border to give visual feedback
            readerDiv.classList.add("scanner-flash");
            setTimeout(function () {
                readerDiv.classList.remove("scanner-flash");
            }, 400);
        }
    }

    /* ── Error callback (frame decode failure — not fatal) */
    // Html5-Qrcode fires this for every frame it cannot decode.
    // We suppress it to avoid console spam; real errors are handled
    // in the start() catch block below.
    function onScanError(/* errorMessage */) {
        // Intentionally silent — frame errors are normal during scanning.
    }

    /* ── Start scanner ────────────────────────────────── */
    function startScanner() {
        // Guard: Html5Qrcode library must be present
        if (typeof Html5Qrcode === "undefined") {
            setMessage(
                "Scanner library failed to load. " +
                "Please check your internet connection and refresh.",
                "error"
            );
            return;
        }

        // Guard: browser must support getUserMedia (HTTPS required)
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setMessage(
                "Camera access is not supported on this browser. " +
                "Please use Chrome, Safari 14+, or Firefox on HTTPS.",
                "error"
            );
            return;
        }

        setMessage("Requesting camera permission…", "info");
        setScannerRunning(true);

        // Create a fresh instance each time (required by Html5Qrcode API)
        scanner = new Html5Qrcode("reader", {
            verbose: false   // suppress internal debug logs
        });

        scanner.start(
            { facingMode: { ideal: "environment" } },
            getCameraConfig(),
            onScanSuccess,
            onScanError
        ).catch(function (err) {
            setScannerRunning(false);
            scanner = null;

            // Translate the most common error types into plain English
            const msg = (err && err.message) ? err.message.toLowerCase() : "";

            if (
                msg.includes("permission") ||
                msg.includes("denied") ||
                msg.includes("notallowederror")
            ) {
                setMessage(
                    "Camera permission denied. " +
                    "Please allow camera access in your browser settings and try again.",
                    "error"
                );
            } else if (
                msg.includes("notfound") ||
                msg.includes("devicenotfound") ||
                msg.includes("no camera")
            ) {
                setMessage(
                    "No camera found on this device. " +
                    "Please use the manual barcode entry below.",
                    "error"
                );
            } else if (
                msg.includes("notreadable") ||
                msg.includes("in use")
            ) {
                setMessage(
                    "Camera is already in use by another app. " +
                    "Close it and try again.",
                    "error"
                );
            } else {
                setMessage(
                    "Could not start the camera. " +
                    "Please use manual barcode entry below.",
                    "error"
                );
                console.error("Html5Qrcode start error:", err);
            }
        });
    }

    /* ── Stop scanner ─────────────────────────────────── */
    function stopScanner() {
        if (!scanner) {
            setScannerRunning(false);
            return;
        }
        scanner.stop()
            .then(function () {
                scanner.clear();  // removes the video element from #reader
                scanner = null;
                setScannerRunning(false);
                setMessage("Scanner stopped. Ready to scan again.", "info");
            })
            .catch(function (err) {
                // Even if stop() rejects, clean up state
                scanner = null;
                setScannerRunning(false);
                console.warn("Scanner stop warning:", err);
            });
    }

    /* ── Button event listeners ───────────────────────── */
    startBtn.addEventListener("click", function () {
        if (!isRunning) startScanner();
    });

    stopBtn.addEventListener("click", function () {
        if (isRunning) stopScanner();
    });

    /* ── Auto-stop when page becomes hidden ───────────── */
    // Prevents the camera stream from persisting when the user
    // navigates away or switches tabs on mobile.
    document.addEventListener("visibilitychange", function () {
        if (document.hidden && isRunning) {
            stopScanner();
        }
    });

}());
