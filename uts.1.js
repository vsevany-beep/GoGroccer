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
    scannerMessage.style.color =
        type === "success" ? "#218838" : "#d62828";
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
