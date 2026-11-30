/* ============================================================
   receipt.js  —  GoGrocer Payment Receipt
   Generates and displays a receipt after successful payment.
   Also handles PDF download and Print.
   ============================================================ */

/* ── jsPDF is loaded from CDN in cart.html ── */

/**
 * Generate a unique receipt number.
 * Format: RCT-YYYYMMDD-XXXXXXXX
 */
function generateReceiptNumber() {
    const now    = new Date();
    const date   = now.getFullYear().toString() +
                   String(now.getMonth() + 1).padStart(2, "0") +
                   String(now.getDate()).padStart(2, "0");
    const random = Math.random().toString(36).substring(2, 10).toUpperCase();
    return "RCT-" + date + "-" + random;
}

/**
 * Format a date/time string for display.
 */
function formatDateTime(isoString) {
    const d = new Date(isoString);
    return d.toLocaleDateString("en-GB", {
        day: "2-digit", month: "long", year: "numeric"
    }) + "  ·  " + d.toLocaleTimeString("en-GB", {
        hour: "2-digit", minute: "2-digit"
    });
}

/**
 * Format a number as Indonesian Rupiah.
 */
function formatRp(amount) {
    return "Rp " + Number(amount).toLocaleString("id-ID");
}

/**
 * Calculate discount savings from an item (if product has discount label).
 * Returns 0 if no discount.
 */
function calcItemDiscount(item) {
    /* Discount percentage is stored as e.g. "25% OFF" in dealProducts.
       We look it up from the global dealProducts if available. */
    if (typeof dealProducts !== "undefined" && dealProducts[item.id]) {
        const p = dealProducts[item.id];
        if (p.discount) {
            const pct = parseFloat(p.discount);
            if (!isNaN(pct)) {
                return Math.round(item.price * item.quantity * (pct / 100));
            }
        }
    }
    return 0;
}

/**
 * Build and inject the receipt HTML into #receipt-view.
 * @param {object} order  Order object from localStorage / Firestore
 * @param {object} user   Firebase user object (or null for guest)
 */
function buildReceiptHTML(order, user) {
    const container = document.getElementById("receipt-view");
    if (!container) return;

    const receiptNo   = order.receiptNumber || generateReceiptNumber();
    const dateStr     = formatDateTime(order.createdAt || new Date().toISOString());
    const customerName  = user ? (user.displayName || "Guest") : (order.customerName || "Guest");
    const customerEmail = user ? (user.email || "—") : (order.customerEmail || "—");

    /* Persist receipt number on the order */
    order.receiptNumber = receiptNo;

    /* Calculate totals */
    let subtotal      = 0;
    let totalDiscount = 0;

    const itemRows = (order.items || []).map(function (item) {
        const lineTotal = item.price * item.quantity;
        const disc      = calcItemDiscount(item);
        subtotal      += lineTotal;
        totalDiscount += disc;

        return '<tr class="receipt-item-row">' +
            '<td class="receipt-td receipt-td--name">' + escapeHtml(item.name) + '</td>' +
            '<td class="receipt-td receipt-td--qty">' + item.quantity + '</td>' +
            '<td class="receipt-td receipt-td--price">' + formatRp(item.price) + '</td>' +
            '<td class="receipt-td receipt-td--total">' + formatRp(lineTotal) + '</td>' +
        '</tr>';
    }).join("");

    const grandTotal = subtotal - totalDiscount;

    const html =
    '<div class="receipt-card" id="receipt-card">' +

        /* ── Header ── */
        '<div class="receipt-header">' +
            '<div class="receipt-logo">GoGrocer<span class="receipt-logo-dot">.</span></div>' +
            '<p class="receipt-store-tagline">Smart Supermarket Shopping</p>' +
            '<div class="receipt-demo-badge">⚠️ DEMO / SIMULATED PAYMENT RECEIPT</div>' +
            '<p class="receipt-demo-note">' +
                'No real money has been transferred. This is a student project demo.' +
            '</p>' +
        '</div>' +

        /* ── Meta info ── */
        '<div class="receipt-meta">' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Receipt No.</span>' +
                '<span class="receipt-meta-value" id="receipt-number">' + receiptNo + '</span>' +
            '</div>' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Date &amp; Time</span>' +
                '<span class="receipt-meta-value">' + dateStr + '</span>' +
            '</div>' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Customer</span>' +
                '<span class="receipt-meta-value">' + escapeHtml(customerName) + '</span>' +
            '</div>' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Email</span>' +
                '<span class="receipt-meta-value">' + escapeHtml(customerEmail) + '</span>' +
            '</div>' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Payment Method</span>' +
                '<span class="receipt-meta-value">' + escapeHtml(order.paymentMethod || "—") + '</span>' +
            '</div>' +
            '<div class="receipt-meta-row">' +
                '<span class="receipt-meta-label">Order ID</span>' +
                '<span class="receipt-meta-value">' + escapeHtml(order.orderId || "—") + '</span>' +
            '</div>' +
        '</div>' +

        /* ── Item table ── */
        '<div class="receipt-items-wrap">' +
            '<table class="receipt-table">' +
                '<thead>' +
                    '<tr>' +
                        '<th class="receipt-th receipt-th--name">Product</th>' +
                        '<th class="receipt-th receipt-th--qty">Qty</th>' +
                        '<th class="receipt-th receipt-th--price">Unit Price</th>' +
                        '<th class="receipt-th receipt-th--total">Total</th>' +
                    '</tr>' +
                '</thead>' +
                '<tbody>' + itemRows + '</tbody>' +
            '</table>' +
        '</div>' +

        /* ── Totals ── */
        '<div class="receipt-totals">' +
            '<div class="receipt-total-row">' +
                '<span>Subtotal</span>' +
                '<span>' + formatRp(subtotal) + '</span>' +
            '</div>' +
            (totalDiscount > 0
                ? '<div class="receipt-total-row receipt-total-row--discount">' +
                      '<span>Discounts</span>' +
                      '<span>− ' + formatRp(totalDiscount) + '</span>' +
                  '</div>'
                : ''
            ) +
            '<div class="receipt-total-row receipt-total-row--grand">' +
                '<span>Total Payment</span>' +
                '<span>' + formatRp(grandTotal) + '</span>' +
            '</div>' +
        '</div>' +

        /* ── Status badge ── */
        '<div class="receipt-status">' +
            '<span class="receipt-paid-badge">✓ PAID (DEMO)</span>' +
        '</div>' +

        /* ── Action buttons ── */
        '<div class="receipt-actions">' +
            '<button type="button" class="receipt-btn receipt-btn--download" id="download-receipt-btn">' +
                '⬇ Download PDF' +
            '</button>' +
            '<button type="button" class="receipt-btn receipt-btn--print" id="print-receipt-btn">' +
                '🖨 Print Receipt' +
            '</button>' +
            '<a href="index.html" class="receipt-btn receipt-btn--continue">' +
                '🛒 Continue Shopping' +
            '</a>' +
        '</div>' +

    '</div>';

    container.innerHTML = html;

    /* ── Wire up buttons ── */
    document.getElementById("download-receipt-btn").addEventListener("click", function () {
        downloadReceiptPDF(order, customerName, customerEmail, subtotal, totalDiscount, grandTotal);
    });

    document.getElementById("print-receipt-btn").addEventListener("click", function () {
        window.print();
    });
}

/**
 * Download receipt as PDF using jsPDF.
 */
function downloadReceiptPDF(order, customerName, customerEmail, subtotal, totalDiscount, grandTotal) {
    if (typeof window.jspdf === "undefined" && typeof jsPDF === "undefined") {
        alert("PDF library not loaded. Please check your internet connection and try again.");
        return;
    }

    /* jsPDF is exposed either as window.jspdf.jsPDF or as global jsPDF */
    const JsPDF = (window.jspdf && window.jspdf.jsPDF) ? window.jspdf.jsPDF : jsPDF;
    const pdf   = new JsPDF({ unit: "mm", format: "a5", orientation: "portrait" });

    const W    = pdf.internal.pageSize.getWidth();
    let   y    = 14;
    const lm   = 14;   // left margin
    const rm   = W - 14; // right margin

    /* Color helpers */
    const navy   = [17, 0, 114];
    const gold   = [244, 207, 0];
    const grey   = [82, 99, 88];
    const black  = [30, 30, 30];
    const red    = [163, 38, 38];

    /* ── Header ── */
    pdf.setFillColor(...navy);
    pdf.rect(0, 0, W, 24, "F");

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.setTextColor(255, 255, 255);
    pdf.text("GoGrocer", lm, y + 6);
    pdf.setTextColor(...gold);
    pdf.text(".", lm + pdf.getTextWidth("GoGrocer"), y + 6);

    pdf.setFontSize(8);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(220, 220, 240);
    pdf.text("DEMO / SIMULATED PAYMENT RECEIPT", lm, y + 13);

    y = 32;

    /* ── Receipt title ── */
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.setTextColor(...navy);
    pdf.text("Payment Receipt", lm, y);

    y += 8;

    /* ── Meta rows ── */
    const meta = [
        ["Receipt No.", order.receiptNumber || "—"],
        ["Date & Time", formatDateTime(order.createdAt || new Date().toISOString())],
        ["Customer",    customerName],
        ["Email",       customerEmail],
        ["Payment",     order.paymentMethod || "—"],
        ["Order ID",    order.orderId || "—"]
    ];

    pdf.setFontSize(9);
    meta.forEach(function ([label, value]) {
        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(...grey);
        pdf.text(label, lm, y);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(...black);
        pdf.text(String(value), lm + 36, y);
        y += 6;
    });

    y += 4;

    /* ── Divider ── */
    pdf.setDrawColor(...navy);
    pdf.setLineWidth(0.3);
    pdf.line(lm, y, rm, y);
    y += 5;

    /* ── Table header ── */
    pdf.setFillColor(...navy);
    pdf.rect(lm - 1, y - 4, rm - lm + 2, 7, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    pdf.text("Product",    lm,      y);
    pdf.text("Qty",        lm + 60, y, { align: "right" });
    pdf.text("Unit Price", lm + 83, y, { align: "right" });
    pdf.text("Total",      rm,      y, { align: "right" });
    y += 7;

    /* ── Items ── */
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);

    (order.items || []).forEach(function (item, i) {
        if (i % 2 === 0) {
            pdf.setFillColor(245, 243, 255);
            pdf.rect(lm - 1, y - 4, rm - lm + 2, 6.5, "F");
        }
        pdf.setTextColor(...black);
        pdf.text(item.name,                             lm,      y);
        pdf.text(String(item.quantity),                 lm + 60, y, { align: "right" });
        pdf.text(formatRp(item.price),                  lm + 83, y, { align: "right" });
        pdf.text(formatRp(item.price * item.quantity),  rm,      y, { align: "right" });
        y += 6.5;
    });

    y += 3;
    pdf.setDrawColor(...navy);
    pdf.line(lm, y, rm, y);
    y += 5;

    /* ── Totals ── */
    pdf.setFontSize(9);

    function totalRow(label, value, bold, colorArr) {
        pdf.setFont("helvetica", bold ? "bold" : "normal");
        pdf.setTextColor(...(colorArr || grey));
        pdf.text(label, lm, y);
        pdf.text(value, rm, y, { align: "right" });
        y += 6.5;
    }

    totalRow("Subtotal", formatRp(subtotal), false);
    if (totalDiscount > 0) {
        totalRow("Discounts", "− " + formatRp(totalDiscount), false, red);
    }
    pdf.setDrawColor(200, 200, 220);
    pdf.line(lm, y, rm, y);
    y += 5;
    totalRow("TOTAL PAYMENT", formatRp(grandTotal), true, navy);

    y += 6;

    /* ── Paid stamp ── */
    pdf.setFontSize(10);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(33, 136, 56);
    pdf.text("✓  PAID (DEMO)", W / 2, y, { align: "center" });

    y += 8;

    /* ── Footer ── */
    pdf.setFontSize(7.5);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(160, 160, 160);
    pdf.text("This is a demo receipt. No real money has been transferred.", W / 2, y, { align: "center" });
    y += 5;
    pdf.text("© " + new Date().getFullYear() + " GoGrocer — Smart Supermarket Shopping", W / 2, y, { align: "center" });

    pdf.save("GoGrocer-Receipt-" + (order.receiptNumber || "receipt") + ".pdf");
}

/**
 * Simple HTML escaper.
 */
function escapeHtml(str) {
    return String(str || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

/* ── Export for use in cart.js (via script tag) ── */
window.GGReceipt = {
    buildReceiptHTML,
    downloadReceiptPDF,
    generateReceiptNumber
};
