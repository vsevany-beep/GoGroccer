/* =========================
   CART AND PAYMENT
========================= */

const CART_KEY  = "gogrocerCart";
const ORDER_KEY = "gogrocerDemoOrder";

let cart = [];


/* =========================
   LOAD CART (to get the previous saved cart)
========================= */

function loadCart() {
    try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY));

        if (!Array.isArray(saved)) return [];

        return saved.filter(item =>
            item &&
            typeof item.id === "string" &&
            typeof item.name === "string" &&
            Number.isFinite(Number(item.price)) &&
            Number.isInteger(Number(item.quantity)) &&
            Number(item.price) >= 0 &&
            Number(item.quantity) > 0
        ).map(item => ({
            id: item.id,
            name: item.name,
            price: Number(item.price),
            quantity: Number(item.quantity)
        }));
    } catch (error) {
        console.error("Unable to load cart:", error);
        return [];
    }
}

cart = loadCart();


/* =========================
   FORMAT PRICE 
========================= */

function formatRupiah(amount) {
    return "Rp " + amount.toLocaleString("id-ID");
}

function getTotal() {
    return cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );
}


/* =========================
   SAVE CART (to persist cart data)
========================= */

function saveCart() {
    try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
        updateBadge();
        return true;
    } catch (error) {
        console.error("Unable to save cart:", error);
        alert("Could not save your cart. Please try again.");
        return false;
    }
}


/* =========================
   UPDATE CART BADGE (to reflect the current cart item count)
========================= */

function updateBadge() {
    const badge = document.getElementById("cartBadge");

    if (badge) {
        badge.textContent = cart.reduce(
            (sum, item) => sum + item.quantity,
            0
        );
    }
}


/* =========================
   RENDER CART (to display cart items)
========================= */

function renderCart() {
    const container = document.getElementById("cart-items");
    const totalElement = document.getElementById("cart-total");
    const payButton = document.getElementById("pay-button");

    if (!container || !totalElement || !payButton) return;

    container.replaceChildren();

    if (cart.length === 0) {
        const message = document.createElement("p");
        message.textContent =
            "Your cart is empty. Add some groceries first.";

        container.appendChild(message);
        payButton.disabled = true;
    } else {
        payButton.disabled = false;

        cart.forEach((item, index) => {
            const row = document.createElement("div");
            row.className = "cart-item";

            const info = document.createElement("div");
            info.className = "cart-item-info";

            const name = document.createElement("h3");
            name.textContent = item.name;

            const price = document.createElement("p");
            price.textContent = formatRupiah(item.price) + " each";

            const subtotal = document.createElement("p");
            subtotal.textContent =
                "Subtotal: " +
                formatRupiah(item.price * item.quantity);

            info.append(name, price, subtotal);

            const controls = document.createElement("div");
            controls.className = "quantity-controls";

            const minus = document.createElement("button");
            minus.type = "button";
            minus.className = "quantity-btn";
            minus.textContent = "−";
            minus.setAttribute("aria-label", "Decrease quantity");

            minus.addEventListener("click", () => {
                changeQuantity(index, -1);
            });

            const quantity = document.createElement("span");
            quantity.textContent = item.quantity;

            const plus = document.createElement("button");
            plus.type = "button";
            plus.className = "quantity-btn";
            plus.textContent = "+";
            plus.setAttribute("aria-label", "Increase quantity");

            plus.addEventListener("click", () => {
                changeQuantity(index, 1);
            });

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "remove-btn";
            remove.textContent = "Remove";

            remove.addEventListener("click", () => {
                removeItem(index);
            });

            controls.append(minus, quantity, plus, remove);
            row.append(info, controls);
            container.appendChild(row);
        });
    }

    totalElement.textContent = formatRupiah(getTotal());
    updateBadge();
}


/* =========================
   CHANGE QUANTITY
========================= */

function changeQuantity(index, amount) {
    if (!cart[index]) return;

    cart[index].quantity += amount;

    if (cart[index].quantity <= 0) {
        cart.splice(index, 1);
    }

    if (saveCart()) {
        renderCart();
    }
}


/* =========================
   REMOVE ITEM
========================= */

function removeItem(index) {
    if (!cart[index]) return;

    cart.splice(index, 1);

    if (saveCart()) {
        renderCart();
    }
}


/* =========================
   SHOW EXIT QR
========================= */

function showExitQR(order) {
    const cartView = document.getElementById("cart-view");
    const exitView = document.getElementById("exit-view");

    if (!cartView || !exitView) return;

    cartView.hidden = true;
    exitView.hidden = false;

    document.getElementById("order-id").textContent = order.orderId;
    document.getElementById("payment-method").textContent =
        order.paymentMethod;
    document.getElementById("order-total").textContent =
        formatRupiah(order.total);

    const qrContainer = document.getElementById("exit-qr");
    qrContainer.replaceChildren();

    if (typeof QRCode === "undefined") {
        qrContainer.textContent =
            "QR library unavailable. Check your internet connection.";
    } else {
        new QRCode(qrContainer, {
            text: JSON.stringify({
                type:    "GOGROCER_DEMO_EXIT",
                orderId: order.orderId,
                token:   order.exitToken
            }),
            width:        220,
            height:       220,
            correctLevel: QRCode.CorrectLevel.M
        });
    }

    /* ── Build payment receipt ── */
    if (window.GGReceipt && typeof window.GGReceipt.buildReceiptHTML === "function") {
        const user = window.GGUser || null;
        window.GGReceipt.buildReceiptHTML(order, user);
    }

    /* ── Save order to Firestore ────────────────────────────────── */
    // Returns a Promise so the payment handler can await completion.
    // We use onAuthStateChanged to wait for auth resolution instead of
    // reading auth.currentUser synchronously (which can still be null
    // while Firebase is restoring the session from IndexedDB).
    return new Promise(function (resolve) {
        import("./auth.js").then(function (mod) {
            // onAuthStateChanged fires immediately with the current user
            // once Firebase has resolved the auth state — guaranteed non-null
            // for a signed-in user even on first page load after session restore.
            const unsubscribe = mod.onAuthChange(function (user) {
                unsubscribe(); // listen only once
                if (!user || !user.uid) {
                    console.warn("[GoGrocer] No signed-in user — order not saved to Firestore.");
                    resolve({ saved: false, reason: "unauthenticated" });
                    return;
                }
                mod.saveOrderToFirestore(order, user.uid)
                    .then(function (docId) {
                        console.info("[GoGrocer] Order saved to Firestore:", docId);
                        resolve({ saved: true, docId: docId });
                    })
                    .catch(function (err) {
                        console.error("[GoGrocer] Firestore save failed:", err);
                        resolve({ saved: false, reason: "firestore-error", err: err });
                    });
            });
        }).catch(function (err) {
            console.error("[GoGrocer] Could not load auth.js:", err);
            resolve({ saved: false, reason: "auth-module-error", err: err });
        });
    });
}


/* =========================
   DEMO PAYMENT (no real payment processing)
========================= */

const paymentForm = document.getElementById("payment-form");

if (paymentForm) {
    paymentForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (cart.length === 0) {
            alert("Your cart is empty. Add products before paying.");
            return;
        }

        const selected = paymentForm.querySelector(
            'input[name="paymentMethod"]:checked'
        );

        if (!selected) {
            alert("Please choose a payment method.");
            return;
        }

        const payButton = document.getElementById("pay-button");
        payButton.disabled = true;

        const order = {
            orderId: "GG-" + Date.now(),
            paymentMethod: selected.value,
            total: getTotal(),
            items: cart.map(item => ({ ...item })),
            paid: true,
            exitToken:
                typeof crypto.randomUUID === "function"
                    ? crypto.randomUUID()
                    : "demo-" + Date.now(),
            createdAt: new Date().toISOString()
        };

        try {
            // Demo only: no real payment is processed.
            localStorage.setItem(ORDER_KEY, JSON.stringify(order));
            localStorage.removeItem(CART_KEY);
            cart = [];
            updateBadge();

            // Show QR + receipt immediately (good UX), then await Firestore save.
            const saveResult = await showExitQR(order);

            if (saveResult && saveResult.saved === false) {
                if (saveResult.reason === "unauthenticated") {
                    console.warn("[GoGrocer] Order shown but not saved — user not authenticated.");
                } else {
                    // Firestore write failed — the QR is already shown, so we
                    // don't block the user, but we surface a visible warning.
                    console.error("[GoGrocer] Order display succeeded but Firestore save failed:", saveResult.err);
                    const exitView = document.getElementById("exit-view");
                    if (exitView) {
                        const warn = document.createElement("p");
                        warn.style.cssText =
                            "margin:12px 0;padding:10px 14px;border-radius:8px;" +
                            "background:#fff5e6;color:#a35c00;font-size:13px;text-align:center;";
                        warn.textContent =
                            "⚠ Your receipt and QR code are ready, but your order could not " +
                            "be saved to your account history. Please check your connection.";
                        exitView.insertBefore(warn, exitView.querySelector(".receipt-wrap") || exitView.lastElementChild);
                    }
                }
            }
        } catch (error) {
            console.error("Unable to complete demo checkout:", error);
            alert("Could not complete the demo checkout. Please try again.");
            payButton.disabled = false;
        }
    });
}


/* =========================
   INITIALIZE CART PAGE (to set up the cart view)
========================= */

function initializeCartPage() {
    const cartView = document.getElementById("cart-view");
    const exitView = document.getElementById("exit-view");

    // Always show the cart when opening cart.html.
    if (cartView) {
        cartView.hidden = false;
    }

    if (exitView) {
        exitView.hidden = true;
    }

    // Do not automatically reopen a previously saved QR.
    renderCart();
}

// Prepares the cart page when it opens
initializeCartPage();
