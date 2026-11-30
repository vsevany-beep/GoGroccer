// api/chat.js — GoGrocer AI Chat Endpoint
// =========================================
// Vercel Serverless Function (Node.js runtime).
// Called by chatbot.js with:  POST /api/chat
//   body: { message: string, history: Array<{role, text}> }
// Returns:  { reply: string }  |  { error: string }
//
// The GEMINI_API_KEY environment variable must be set in your
// Vercel project settings (Dashboard → Settings → Environment Variables).
// It is never sent to the browser.

import { GoogleGenAI } from "@google/genai";

// ── Product catalog (must stay in sync with uts.1.js) ──────────────────
const PRODUCT_CATALOG = [
  { id:"apple",       name:"Fuji Apples",       price:30000, stock:10, barcode:"2000000000015", category:"fruits",     discount:"25% OFF" },
  { id:"banana",      name:"Banana",             price:18000, stock:25, barcode:"2000000000022",      category:"fruits",     discount:"10% OFF" },
  { id:"orange",      name:"Orange",             price:20000, stock:22, barcode:"2000000000039",  category:"fruits"                        },
  { id:"strawberry",  name:"Strawberries",       price:28000, stock:14, barcode:"2000000000046",  category:"fruits",     discount:"15% OFF" },
  { id:"broccoli",    name:"Broccoli",           price:15000, stock:18, barcode:"2000000000053",  category:"vegetables"                    },
  { id:"carrot",      name:"Carrots",            price:14000, stock:20, barcode:"2000000000060",  category:"vegetables"                    },
  { id:"milk",        name:"Fresh Milk",         price:18000, stock:20, barcode:"2000000000077", category:"dairy",      discount:"15% OFF" },
  { id:"cheese",      name:"Cheese",             price:35000, stock:12, barcode:"2000000000084",  category:"dairy"                         },
  { id:"yogurt",      name:"Yogurt",             price:22000, stock:8,  barcode:"2000000000091",  category:"dairy"                         },
  { id:"bread",       name:"Whole Grain Bread",  price:15000, stock:18, barcode:"2000000000107",  category:"bakery",     discount:"10% OFF" },
  { id:"croissant",   name:"Croissant",          price:20000, stock:12, barcode:"2000000000114",  category:"bakery"                        },
  { id:"orangejuice", name:"Orange Juice",       price:25000, stock:10, barcode:"2000000000121",  category:"beverages"                     },
];

// ── System instruction ─────────────────────────────────────────────────
function buildSystemInstruction() {
  const catalogText = PRODUCT_CATALOG.map(p => {
    const parts = [
      `- ${p.name} (${p.category})`,
      `  Price: Rp ${p.price.toLocaleString()}`,
      `  Stock: ${p.stock}`,
      `  Barcode: ${p.barcode}`,
    ];
    if (p.discount) parts.push(`  Discount: ${p.discount}`);
    return parts.join("\n");
  }).join("\n");

  return (
    "You are GoGrocer AI Assistant, the official virtual shopping assistant for GoGrocer supermarket.\n" +
    "Help customers with grocery shopping, product discovery, product categories, barcode scanning, and checkout.\n" +
    "Respond in the customer's language — English or Indonesian. Be friendly, professional, and concise.\n" +
    "Only provide product prices, stock, discounts, and barcode information from the catalog below.\n" +
    "Never invent information or claim that an order or payment has been completed without confirmation.\n\n" +
    "=== GoGrocer Product Catalog ===\n" +
    catalogText + "\n\n" +
    "=== How GoGrocer Works ===\n" +
    "1. Browse products in Today's Deals section.\n" +
    "2. Scan product barcodes with the camera scanner, or type a barcode manually.\n" +
    "3. Review cart — adjust quantities or remove items.\n" +
    "4. Choose a payment method (QRIS, E-Wallet, Debit Card) and confirm.\n" +
    "5. Show the exit QR code at the gate.\n"
  );
}

// ── Safety limits ──────────────────────────────────────────────────────
const MAX_MESSAGE_LENGTH = 500;
const MAX_HISTORY_TURNS  = 10;   // keep last N user+model pairs

// ── Main handler ───────────────────────────────────────────────────────
export default async function handler(req, res) {
  // Only POST is accepted
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed." });
  }

  // ── API key guard ─────────────────────────────────────────────────
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    console.error("[GoGrocer /api/chat] GEMINI_API_KEY is not set.");
    return res.status(503).json({
      error:
        "The AI assistant is not configured. " +
        "GEMINI_API_KEY is missing from the environment.",
    });
  }

  // ── Parse request body ────────────────────────────────────────────
  let message = "";
  let history = [];
  try {
    message = String(req.body?.message || "").trim().slice(0, MAX_MESSAGE_LENGTH);
    history = Array.isArray(req.body?.history) ? req.body.history : [];
  } catch {
    return res.status(400).json({ error: "Invalid request body." });
  }

  if (!message) {
    return res.status(400).json({ error: "Message cannot be empty." });
  }

  // ── Build contents array (history + current message) ─────────────
  // Format:  [{role:"user"|"model", parts:[{text:string}]}]
  const recentHistory = history.slice(-MAX_HISTORY_TURNS * 2);
  const contents = recentHistory
    .filter(turn => turn.role && turn.text)
    .map(turn => ({
      role:  turn.role === "ai" ? "model" : "user",   // normalise "ai" → "model"
      parts: [{ text: String(turn.text) }],
    }));

  // Append the new user message
  contents.push({ role: "user", parts: [{ text: message }] });

  // ── Call Gemini ───────────────────────────────────────────────────
  const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();

  let reply = "";
  try {
    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(),
        maxOutputTokens: 512,
        temperature: 0.7,
      },
    });

    reply = response.text || "";
  } catch (err) {
    console.error("[GoGrocer /api/chat] Gemini error:", err?.message ?? err);

    // Map common Gemini error messages to friendly text
    const msg = String(err?.message ?? "").toLowerCase();
    if (msg.includes("api_key_invalid") || msg.includes("api key not valid")) {
      return res.status(502).json({
        error:
          "The AI assistant API key is invalid. " +
          "Please check GEMINI_API_KEY in Vercel environment settings.",
      });
    }
    if (msg.includes("quota") || msg.includes("rate limit")) {
      return res.status(429).json({
        error: "The AI assistant is temporarily busy. Please try again in a moment.",
      });
    }
    if (msg.includes("safety")) {
      return res.status(200).json({
        reply: "I'm sorry, I can't respond to that request. How else can I help you with your shopping?",
      });
    }
    return res.status(500).json({
      error: "The AI assistant encountered an error. Please try again.",
    });
  }

  if (!reply.trim()) {
    return res.status(500).json({
      error: "Received an empty response. Please try again.",
    });
  }

  return res.status(200).json({ reply });
}
