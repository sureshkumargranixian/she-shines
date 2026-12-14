/* eslint-disable no-console */
import { PrismaClient, type OrderStatus, type PaymentMethod } from "@prisma/client";
import bcrypt from "bcryptjs";
import { orderGst } from "../src/lib/pricing";
import { SETTING_DEFAULTS } from "../src/lib/settings";
import { assignInvoiceNumber } from "../src/lib/invoices";

const db = new PrismaClient();
const img = (k: string) => `/images/demo/${k}.webp`;
const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Deterministic pseudo-random for repeatable demo data
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];

const CATEGORIES: { name: string; group: string; image: string; banner: string; description: string; subs: string[] }[] = [
  { name: "Imitation Jewellery", group: "jewellery", image: "jewellery-pile", banner: "jewellery-pile-wide", description: "Temple, Kundan, oxidised and everyday gold-tone pieces.", subs: ["Earrings", "Studs", "Jhumkas", "Chandbalis", "Necklaces", "Chains", "Bangles", "Bracelets", "Rings", "Anklets", "Jewellery Sets", "Bridal Jewellery"] },
  { name: "Slippers & Footwear", group: "footwear", image: "glitter-heels", banner: "", description: "Comfortable flats, sandals and party wear for every step.", subs: ["Slippers", "Sandals", "Flats", "Casual Footwear", "Party Wear Footwear"] },
  { name: "Bags", group: "bags", image: "red-handbag", banner: "teal-bags-wide", description: "Handbags, slings, totes and clutches that carry your day.", subs: ["Handbags", "Sling Bags", "Shoulder Bags", "Tote Bags", "Clutches", "Backpacks", "Travel Bags"] },
  { name: "Wallets", group: "wallets", image: "brown-wallet", banner: "", description: "Slim wallets, card holders and coin purses.", subs: ["Women's Wallets", "Mini Wallets", "Card Holders", "Coin Purses"] },
  { name: "Gifts", group: "gifts", image: "gift-pink", banner: "gift-pattern-wide", description: "Thoughtful gifts for birthdays, anniversaries and every occasion.", subs: ["Birthday Gifts", "Anniversary Gifts", "Gift Sets", "Special Occasion Gifts", "Decorative Gifts", "Personalised Gifts"] },
  { name: "Watches", group: "watches", image: "watch-wood", banner: "watch-flatlay-wide", description: "Fashion, analogue and digital watches with easy style.", subs: ["Fashion Watches", "Casual Watches", "Digital Watches", "Analogue Watches", "Watch Gift Sets"] },
  { name: "Makeup & Beauty", group: "makeup", image: "palette-flatlay", banner: "palette-flatlay-wide", description: "Lipsticks, kajal, nail colours and complete makeup kits.", subs: ["Lipsticks", "Kajal", "Eyeliners", "Nail Polish", "Face Makeup", "Makeup Brushes", "Beauty Accessories", "Makeup Kits"] },
];

const ATTRIBUTES: Record<string, { key: string; label: string; type: string; options?: string[]; filterable?: boolean }[]> = {
  jewellery: [
    { key: "jewelleryType", label: "Jewellery type", type: "select", options: ["Temple", "Kundan", "Oxidised", "American Diamond", "Pearl", "Minimal", "Antique"], filterable: true },
    { key: "plating", label: "Plating", type: "select", options: ["Gold plated", "Rose gold plated", "Silver plated", "Rhodium plated", "Oxidised silver"], filterable: true },
    { key: "stoneType", label: "Stone type", type: "select", options: ["None", "Cubic zirconia", "Kundan", "Faux pearl", "Crystal", "Semi-precious"], filterable: true },
    { key: "skinCare", label: "Skin sensitivity information", type: "textarea" },
  ],
  footwear: [
    { key: "sizes", label: "Available sizes", type: "multiselect", options: ["35", "36", "37", "38", "39", "40", "41"] },
    { key: "soleType", label: "Sole type", type: "select", options: ["EVA", "Rubber", "PU", "TPR", "Cushioned"], filterable: true },
    { key: "heelHeight", label: "Heel height", type: "select", options: ["Flat", "Low (1–2 in)", "Mid (2–3 in)", "High (3+ in)"], filterable: true },
  ],
  bags: [
    { key: "compartments", label: "Compartments", type: "number" },
    { key: "closure", label: "Closure type", type: "select", options: ["Zip", "Magnetic snap", "Flap", "Drawstring", "Buckle", "Open top"], filterable: true },
    { key: "strap", label: "Strap", type: "select", options: ["Top handle", "Adjustable sling", "Shoulder", "Chain", "Detachable"], filterable: true },
  ],
  wallets: [
    { key: "compartments", label: "Card slots", type: "number" },
    { key: "closure", label: "Closure type", type: "select", options: ["Zip around", "Snap button", "Bi-fold", "Tri-fold", "Kiss lock"], filterable: true },
  ],
  watches: [
    { key: "dialShape", label: "Dial shape", type: "select", options: ["Round", "Square", "Rectangle", "Oval"], filterable: true },
    { key: "strapMaterial", label: "Strap material", type: "select", options: ["Leather", "Metal mesh", "Stainless steel", "Silicone", "Fabric"], filterable: true },
    { key: "displayType", label: "Display type", type: "select", options: ["Analogue", "Digital", "Smart"], filterable: true },
    { key: "movement", label: "Movement type", type: "select", options: ["Quartz", "Automatic", "Digital"] },
    { key: "waterResistance", label: "Water resistance", type: "select", options: ["Not water resistant", "Splash resistant", "30 m", "50 m"] },
  ],
  gifts: [
    { key: "occasion", label: "Occasion", type: "select", options: ["Birthday", "Anniversary", "Wedding", "Festive", "Thank you", "Just because"], filterable: true },
    { key: "giftType", label: "Gift type", type: "select", options: ["Hamper", "Keepsake", "Decor", "Accessory set", "Personalised"], filterable: true },
    { key: "personalisation", label: "Personalisation available", type: "boolean" },
    { key: "packaging", label: "Packaging options", type: "multiselect", options: ["Gift box", "Gift wrap", "Greeting card", "Ribbon"] },
  ],
  makeup: [
    { key: "shade", label: "Shade", type: "text" },
    { key: "netQuantity", label: "Net quantity", type: "text" },
    { key: "skinType", label: "Applicable skin type", type: "select", options: ["All skin types", "Oily", "Dry", "Combination", "Sensitive"], filterable: true },
    { key: "finish", label: "Finish", type: "select", options: ["Matte", "Satin", "Glossy", "Shimmer", "Natural"], filterable: true },
    { key: "ingredients", label: "Ingredients", type: "textarea" },
    { key: "mfgDate", label: "Manufacturing date", type: "date" },
    { key: "expiryDate", label: "Expiry date", type: "date" },
    { key: "usage", label: "Usage instructions", type: "textarea" },
  ],
  general: [],
};

/** Starter GST rates / HSN by category group — the owner should confirm these with their accountant. */
const GST: Record<string, { rate: number; hsn: string | null }> = {
  jewellery: { rate: 3, hsn: "7117" },
  footwear: { rate: 5, hsn: "6402" },
  bags: { rate: 18, hsn: "4202" },
  wallets: { rate: 18, hsn: "4202" },
  watches: { rate: 18, hsn: "9102" },
  gifts: { rate: 18, hsn: null },
  makeup: { rate: 18, hsn: "3304" },
};
const gstFor = (group: string) => GST[group] ?? { rate: 18, hsn: null };

const BRANDS = ["SHE SHINES Signature", "Aurelia", "Kaveri Crafts", "Mira Studio", "Petal & Co", "Luxe Lane", "Tempo", "Glow Theory", "Wrapsody"];

type P = {
  name: string;
  sub: string;
  price: number;
  mrp: number;
  images: string[];
  brand: string;
  color?: string;
  material?: string;
  occasion?: string;
  attrs?: Record<string, unknown>;
  flags?: ("best" | "new" | "trend" | "feat")[];
  sizes?: string[];
  shades?: string[];
  stock?: number;
  desc: string;
  dims?: [number, number, number, number]; // weight g, l, w, h cm
};

const PRODUCTS: Record<string, P[]> = {
  "Imitation Jewellery": [
    { name: "Kaveri Temple Jhumkas", sub: "Jhumkas", price: 349, mrp: 699, images: ["shell-earrings", "mirror-earrings", "hoop-model"], brand: "Kaveri Crafts", color: "Gold", material: "Brass", occasion: "Festive", attrs: { jewelleryType: "Temple", plating: "Gold plated", stoneType: "Faux pearl", skinCare: "Nickel-free and lead-free. Keep away from perfume and water to preserve the plating." }, flags: ["best", "trend"], desc: "Classic temple-style jhumkas with a lightweight bell drop and faux-pearl fringe. Comfortable enough for a full day of celebrations.", dims: [24, 5, 2.5, 1] },
    { name: "Sapphire Leaf Drop Earrings", sub: "Earrings", price: 449, mrp: 899, images: ["leaf-earrings", "blue-earrings"], brand: "Aurelia", color: "Blue", material: "Alloy", occasion: "Party", attrs: { jewelleryType: "American Diamond", plating: "Rhodium plated", stoneType: "Cubic zirconia" }, flags: ["feat"], desc: "Statement drop earrings with sapphire-tone stones framed in sparkling CZ. Pairs beautifully with sarees and evening wear.", dims: [18, 4.5, 2, 1] },
    { name: "Heart Charm Pendant Necklace", sub: "Necklaces", price: 299, mrp: 599, images: ["heart-pendant", "silver-pendant"], brand: "SHE SHINES Signature", color: "Silver", material: "Alloy", occasion: "Daily wear", attrs: { jewelleryType: "Minimal", plating: "Silver plated", stoneType: "Cubic zirconia" }, flags: ["best", "new"], desc: "A dainty open-heart pendant on a fine 18-inch chain — the everyday piece she'll never take off.", dims: [8, 45, 1, 0.5] },
    { name: "Layered Coin Chain Necklace", sub: "Chains", price: 399, mrp: 749, images: ["layered-necklace", "layered-gold", "layered-necklace-3"], brand: "Mira Studio", color: "Gold", material: "Stainless steel", occasion: "Daily wear", attrs: { jewelleryType: "Minimal", plating: "Gold plated", stoneType: "None" }, flags: ["trend"], desc: "Three delicate layers with coin and bead accents. Tarnish-resistant stainless steel with 18k gold-tone plating.", dims: [12, 50, 1, 0.5] },
    { name: "Classic Pearl Strand Necklace", sub: "Necklaces", price: 549, mrp: 999, images: ["pearl-necklace", "necklace-model"], brand: "Aurelia", color: "White", material: "Faux pearl", occasion: "Wedding", attrs: { jewelleryType: "Pearl", plating: "Gold plated", stoneType: "Faux pearl" }, flags: ["feat", "best"], desc: "Lustrous faux-pearl strand with a secure lobster clasp. Timeless with silk sarees and western wear alike.", dims: [30, 42, 1, 1] },
    { name: "Rose Gold Filigree Bracelet", sub: "Bracelets", price: 379, mrp: 699, images: ["rosegold-bracelet", "bracelet-hands"], brand: "Mira Studio", color: "Rose gold", material: "Alloy", occasion: "Party", attrs: { jewelleryType: "Minimal", plating: "Rose gold plated", stoneType: "Crystal" }, flags: ["new"], desc: "Openwork filigree bracelet in a soft rose-gold finish with a fold-over clasp.", dims: [15, 19, 1.2, 0.5] },
    { name: "Crystal Tennis Bracelet", sub: "Bracelets", price: 499, mrp: 899, images: ["tennis-bracelet", "gold-chain-bracelet"], brand: "Aurelia", color: "Silver", material: "Brass", occasion: "Party", attrs: { jewelleryType: "American Diamond", plating: "Rhodium plated", stoneType: "Cubic zirconia" }, desc: "A continuous line of brilliant-cut CZ stones. Elegant on its own or stacked.", dims: [12, 18, 0.4, 0.4] },
    { name: "Blush Stone Cocktail Ring", sub: "Rings", price: 249, mrp: 499, images: ["pink-ring", "solitaire-ring"], brand: "SHE SHINES Signature", color: "Pink", material: "Brass", occasion: "Party", attrs: { jewelleryType: "American Diamond", plating: "Rose gold plated", stoneType: "Cubic zirconia" }, flags: ["trend"], sizes: ["6", "7", "8"], desc: "An emerald-cut blush stone with a halo of CZ. Adjustable comfort-fit band.", dims: [5, 2, 2, 1] },
    { name: "Gemstone Flower Ring", sub: "Rings", price: 279, mrp: 549, images: ["flower-ring", "stone-rings"], brand: "Kaveri Crafts", color: "Multicolour", material: "Brass", occasion: "Festive", attrs: { jewelleryType: "Antique", plating: "Silver plated", stoneType: "Crystal" }, desc: "A playful flower ring with multicolour crystal petals.", dims: [5, 2.5, 2.5, 1] },
    { name: "Gold-tone Stacking Ring Set", sub: "Jewellery Sets", price: 399, mrp: 799, images: ["gold-rings-box", "stone-rings"], brand: "Mira Studio", color: "Gold", material: "Stainless steel", occasion: "Daily wear", attrs: { jewelleryType: "Minimal", plating: "Gold plated", stoneType: "None" }, flags: ["new"], desc: "Set of four stackable rings in textured and plain finishes, presented in a gift box.", dims: [20, 8, 8, 3] },
    { name: "Bridal Kundan Necklace Set", sub: "Bridal Jewellery", price: 1499, mrp: 2999, images: ["necklace-model-2", "jewellery-pile", "pearl-necklace"], brand: "Kaveri Crafts", color: "Gold", material: "Brass", occasion: "Wedding", attrs: { jewelleryType: "Kundan", plating: "Gold plated", stoneType: "Kundan" }, flags: ["feat"], stock: 12, desc: "Statement Kundan necklace with matching earrings. Handset stones and pearl drops for your big day.", dims: [120, 25, 20, 3] },
    { name: "Minimal Gold Hoop Earrings", sub: "Studs", price: 199, mrp: 399, images: ["hoop-model", "mirror-earrings"], brand: "SHE SHINES Signature", color: "Gold", material: "Stainless steel", occasion: "Daily wear", attrs: { jewelleryType: "Minimal", plating: "Gold plated", stoneType: "None", skinCare: "Hypoallergenic stainless steel posts." }, flags: ["best"], desc: "Small, lightweight hoops for everyday wear. Waterproof and hypoallergenic.", dims: [6, 2, 2, 0.4] },
  ],
  "Slippers & Footwear": [
    { name: "Cloud Cork Comfort Sandals", sub: "Sandals", price: 599, mrp: 1199, images: ["cork-sandals"], brand: "Petal & Co", color: "Beige", material: "Faux suede", attrs: { soleType: "Cushioned", heelHeight: "Flat" }, flags: ["best"], sizes: ["36", "37", "38", "39", "40"], desc: "Contoured cork footbed with adjustable buckle straps. All-day comfort for errands and travel.", dims: [600, 28, 11, 6] },
    { name: "Maroon Platform Sandals", sub: "Casual Footwear", price: 799, mrp: 1499, images: ["platform-sandals"], brand: "Petal & Co", color: "Maroon", material: "PU leather", attrs: { soleType: "EVA", heelHeight: "Low (1–2 in)" }, flags: ["trend", "new"], sizes: ["36", "37", "38", "39"], desc: "Chunky lightweight platforms with crossover straps — height without the strain.", dims: [700, 26, 10, 9] },
    { name: "Glitter Party Pumps", sub: "Party Wear Footwear", price: 1099, mrp: 1999, images: ["glitter-heels"], brand: "Luxe Lane", color: "Rose gold", material: "Glitter PU", occasion: "Party", attrs: { soleType: "TPR", heelHeight: "High (3+ in)" }, flags: ["feat"], sizes: ["36", "37", "38", "39", "40"], desc: "Ombre glitter pumps with a cushioned insole for long nights out.", dims: [650, 25, 9, 12] },
    { name: "Azure Floral Stilettos", sub: "Party Wear Footwear", price: 1199, mrp: 2199, images: ["blue-heels"], brand: "Luxe Lane", color: "Blue", material: "PU leather", occasion: "Party", attrs: { soleType: "TPR", heelHeight: "High (3+ in)" }, sizes: ["37", "38", "39"], desc: "Printed pointed-toe stilettos that make any outfit the main event.", dims: [600, 25, 8, 13] },
    { name: "Sage Brogue Flats", sub: "Flats", price: 699, mrp: 1299, images: ["green-shoe"], brand: "Petal & Co", color: "Green", material: "Faux suede", attrs: { soleType: "Rubber", heelHeight: "Flat" }, sizes: ["36", "37", "38", "39", "40"], desc: "Soft faux-suede brogue flats with a grippy rubber sole.", dims: [550, 26, 9, 7] },
    { name: "Pastel Everyday Sneakers", sub: "Casual Footwear", price: 899, mrp: 1599, images: ["pastel-sneakers"], brand: "Tempo", color: "Multicolour", material: "Mesh", attrs: { soleType: "EVA", heelHeight: "Flat" }, flags: ["best", "trend"], sizes: ["36", "37", "38", "39", "40", "41"], desc: "Breathable pastel sneakers with a cushioned EVA sole.", dims: [700, 28, 11, 10] },
    { name: "Soft Slide Home Slippers", sub: "Slippers", price: 249, mrp: 449, images: ["cork-sandals"], brand: "Tempo", color: "Beige", material: "EVA", attrs: { soleType: "EVA", heelHeight: "Flat" }, flags: ["new"], sizes: ["36", "37", "38", "39", "40"], desc: "Featherlight, water-friendly slides for home and quick outings.", dims: [300, 26, 10, 4] },
  ],
  Bags: [
    { name: "Scarlet Top-Handle Handbag", sub: "Handbags", price: 1299, mrp: 2499, images: ["red-handbag", "teal-bags"], brand: "Luxe Lane", color: "Red", material: "Vegan leather", attrs: { compartments: 3, closure: "Flap", strap: "Top handle" }, flags: ["best", "feat"], desc: "Structured top-handle bag with a detachable sling strap and polished hardware.", dims: [650, 28, 12, 22] },
    { name: "Blush Chevron Sling Bag", sub: "Sling Bags", price: 799, mrp: 1499, images: ["pink-bag"], brand: "Petal & Co", color: "Pink", material: "Vegan leather", attrs: { compartments: 2, closure: "Magnetic snap", strap: "Chain" }, flags: ["trend"], desc: "Compact chevron sling with a chain strap — fits your phone, cards and lipstick.", dims: [380, 20, 7, 14] },
    { name: "Garden Print Satchel", sub: "Handbags", price: 1199, mrp: 2199, images: ["floral-bag"], brand: "Luxe Lane", color: "Multicolour", material: "Coated canvas", attrs: { compartments: 3, closure: "Zip", strap: "Top handle" }, flags: ["new"], desc: "Floral-print satchel with a roomy interior and zip pocket.", dims: [700, 30, 14, 24] },
    { name: "Teal Twin-Pocket Shoulder Bag", sub: "Shoulder Bags", price: 999, mrp: 1899, images: ["teal-bags", "red-handbag"], brand: "Luxe Lane", color: "Teal", material: "Vegan leather", attrs: { compartments: 3, closure: "Buckle", strap: "Shoulder" }, desc: "Rich teal shoulder bag with twin front pockets and turn-lock closure.", dims: [620, 29, 11, 23] },
    { name: "Studded Grey Crossbody", sub: "Sling Bags", price: 899, mrp: 1699, images: ["grey-bag"], brand: "Mira Studio", color: "Grey", material: "Vegan leather", attrs: { compartments: 2, closure: "Flap", strap: "Adjustable sling" }, flags: ["feat"], desc: "Soft grey crossbody with gold-tone studs and adjustable strap.", dims: [450, 22, 8, 16] },
    { name: "Everyday Black Tote", sub: "Tote Bags", price: 1099, mrp: 1999, images: ["black-tote"], brand: "SHE SHINES Signature", color: "Black", material: "Vegan leather", attrs: { compartments: 4, closure: "Zip", strap: "Shoulder" }, flags: ["best"], desc: "Laptop-friendly tote that goes from office to weekend. Fits a 14-inch laptop.", dims: [800, 38, 14, 30] },
    { name: "Mustard Buckle Shoulder Bag", sub: "Shoulder Bags", price: 949, mrp: 1799, images: ["yellow-bag"], brand: "Petal & Co", color: "Yellow", material: "Vegan leather", attrs: { compartments: 2, closure: "Buckle", strap: "Shoulder" }, desc: "Sunny mustard bag with a classic push-lock buckle.", dims: [600, 27, 10, 20] },
    { name: "Navy Commuter Backpack", sub: "Backpacks", price: 999, mrp: 1799, images: ["backpack"], brand: "Tempo", color: "Navy", material: "Polyester", attrs: { compartments: 4, closure: "Zip", strap: "Shoulder" }, flags: ["new"], desc: "Water-resistant backpack with padded laptop sleeve and hidden back pocket.", dims: [750, 30, 13, 42] },
    { name: "Burgundy Croc Evening Clutch", sub: "Clutches", price: 699, mrp: 1299, images: ["croc-bag"], brand: "Luxe Lane", color: "Maroon", material: "Croc-embossed PU", occasion: "Party", attrs: { compartments: 1, closure: "Magnetic snap", strap: "Detachable" }, desc: "Croc-embossed clutch with a detachable strap for evenings out.", dims: [300, 20, 5, 13] },
  ],
  Wallets: [
    { name: "Tan Bi-fold Wallet", sub: "Women's Wallets", price: 499, mrp: 899, images: ["brown-wallet"], brand: "SHE SHINES Signature", color: "Brown", material: "Vegan leather", attrs: { compartments: 8, closure: "Bi-fold" }, flags: ["best"], desc: "Slim bi-fold wallet with 8 card slots and a note compartment.", dims: [120, 11, 2, 9] },
    { name: "Burgundy Croc Mini Wallet", sub: "Mini Wallets", price: 399, mrp: 749, images: ["croc-bag", "brown-wallet"], brand: "Luxe Lane", color: "Maroon", material: "Croc-embossed PU", attrs: { compartments: 4, closure: "Snap button" }, flags: ["new"], desc: "Palm-sized wallet with a snap closure and coin pocket.", dims: [90, 10, 2, 8] },
    { name: "Blush Card Holder", sub: "Card Holders", price: 249, mrp: 449, images: ["pink-bag", "brown-wallet"], brand: "Petal & Co", color: "Pink", material: "Vegan leather", attrs: { compartments: 5, closure: "Snap button" }, flags: ["trend"], desc: "Slim card holder that slips into any clutch.", dims: [40, 10, 0.8, 7] },
    { name: "Zip-around Long Wallet", sub: "Women's Wallets", price: 599, mrp: 1099, images: ["brown-wallet", "grey-bag"], brand: "Mira Studio", color: "Brown", material: "Vegan leather", attrs: { compartments: 12, closure: "Zip around" }, desc: "Zip-around organiser wallet with phone pocket and 12 card slots.", dims: [180, 19, 2.5, 10] },
    { name: "Mustard Kiss-lock Coin Purse", sub: "Coin Purses", price: 199, mrp: 349, images: ["yellow-bag"], brand: "Petal & Co", color: "Yellow", material: "Vegan leather", attrs: { compartments: 1, closure: "Kiss lock" }, desc: "Retro kiss-lock coin purse for change, earbuds and keys.", dims: [50, 10, 3, 8] },
  ],
  Gifts: [
    { name: "Blush Ribbon Gift Box", sub: "Gift Sets", price: 699, mrp: 1199, images: ["gift-pink", "gift-kraft"], brand: "Wrapsody", color: "Pink", occasion: "Birthday", attrs: { occasion: "Birthday", giftType: "Hamper", personalisation: true, packaging: ["Gift box", "Ribbon", "Greeting card"] }, flags: ["best", "feat"], desc: "A ready-to-gift box with a mini jewellery piece, scented candle and handwritten note.", dims: [500, 22, 22, 10] },
    { name: "Kraft Keepsake Gift Hamper", sub: "Birthday Gifts", price: 899, mrp: 1499, images: ["gift-kraft", "gift-pink"], brand: "Wrapsody", color: "Beige", occasion: "Birthday", attrs: { occasion: "Birthday", giftType: "Hamper", personalisation: true, packaging: ["Gift wrap", "Ribbon"] }, flags: ["new"], desc: "Kraft-wrapped hamper with a stacking ring set, scrunchie and chocolates.", dims: [800, 26, 20, 12] },
    { name: "Anniversary Watch & Jewellery Set", sub: "Anniversary Gifts", price: 1599, mrp: 2799, images: ["watch-flatlay", "gold-rings-box"], brand: "Tempo", color: "Gold", occasion: "Anniversary", attrs: { occasion: "Anniversary", giftType: "Accessory set", personalisation: false, packaging: ["Gift box"] }, flags: ["feat"], desc: "A curated set with a slim analogue watch, bracelet and earrings in a velvet box.", dims: [400, 20, 15, 7] },
    { name: "Festive Surprise Gift Pack", sub: "Special Occasion Gifts", price: 499, mrp: 899, images: ["gift-sale", "gift-pattern"], brand: "Wrapsody", color: "Red", occasion: "Festive", attrs: { occasion: "Festive", giftType: "Hamper", personalisation: false, packaging: ["Gift box", "Ribbon"] }, flags: ["trend"], desc: "Three surprise accessories in festive packaging — perfect for Diwali and Pongal gifting.", dims: [450, 24, 18, 10] },
    { name: "Personalised Name Pendant", sub: "Personalised Gifts", price: 799, mrp: 1299, images: ["silver-pendant", "heart-pendant"], brand: "SHE SHINES Signature", color: "Silver", occasion: "Birthday", attrs: { occasion: "Birthday", giftType: "Personalised", personalisation: true, packaging: ["Gift box", "Greeting card"] }, desc: "Pendant engraved with a name of your choice (up to 10 letters). Ships in 4–6 days.", dims: [30, 8, 8, 3] },
    { name: "Gold Bow Decor Gift Wrap Set", sub: "Decorative Gifts", price: 299, mrp: 499, images: ["gift-pattern", "gift-kraft"], brand: "Wrapsody", color: "Black", occasion: "Festive", attrs: { occasion: "Festive", giftType: "Decor", personalisation: false, packaging: ["Gift wrap"] }, desc: "Premium gift wrap with gold bows, tags and ribbon for five gifts.", dims: [350, 40, 10, 5] },
  ],
  Watches: [
    { name: "Classic Leather Strap Watch", sub: "Analogue Watches", price: 1299, mrp: 2499, images: ["watch-wood", "watch-sunset"], brand: "Tempo", color: "Green", material: "Leather", attrs: { dialShape: "Round", strapMaterial: "Leather", displayType: "Analogue", movement: "Quartz", waterResistance: "30 m" }, flags: ["best", "feat"], desc: "Slim case with gold-tone indices on a soft leather strap.", dims: [80, 24, 4, 1] },
    { name: "Pearl White Smartwatch", sub: "Digital Watches", price: 1999, mrp: 3999, images: ["white-smartwatch", "digital-watch"], brand: "Tempo", color: "White", material: "Silicone", attrs: { dialShape: "Round", strapMaterial: "Silicone", displayType: "Smart", movement: "Digital", waterResistance: "50 m" }, flags: ["trend", "new"], desc: "Fitness and notification smartwatch with 7-day battery life.", dims: [60, 24, 4, 1.2] },
    { name: "Midnight Square Smartwatch", sub: "Digital Watches", price: 2199, mrp: 3999, images: ["digital-watch"], brand: "Tempo", color: "Black", material: "Silicone", attrs: { dialShape: "Square", strapMaterial: "Silicone", displayType: "Smart", movement: "Digital", waterResistance: "50 m" }, desc: "Bright square AMOLED display with heart-rate and sleep tracking.", dims: [65, 25, 4, 1.2] },
    { name: "Chronograph Steel Watch", sub: "Fashion Watches", price: 1499, mrp: 2799, images: ["watch-grey", "watch-black"], brand: "Tempo", color: "Silver", material: "Stainless steel", attrs: { dialShape: "Round", strapMaterial: "Leather", displayType: "Analogue", movement: "Quartz", waterResistance: "30 m" }, desc: "Sporty chronograph-style dial with a brushed steel case.", dims: [95, 25, 4, 1.2] },
    { name: "Sunset Minimal Watch", sub: "Casual Watches", price: 999, mrp: 1799, images: ["watch-sunset", "watch-wood"], brand: "Tempo", color: "Black", material: "Leather", attrs: { dialShape: "Round", strapMaterial: "Leather", displayType: "Analogue", movement: "Quartz", waterResistance: "Splash resistant" }, flags: ["new"], desc: "Clean minimal dial for everyday wear.", dims: [70, 23, 4, 1] },
    { name: "Bronze Statement Watch", sub: "Fashion Watches", price: 1799, mrp: 3299, images: ["watch-dark", "watch-red"], brand: "Luxe Lane", color: "Brown", material: "Stainless steel", attrs: { dialShape: "Round", strapMaterial: "Stainless steel", displayType: "Analogue", movement: "Quartz", waterResistance: "30 m" }, desc: "Bold bronze-tone case with layered dial details.", dims: [120, 26, 4, 1.4] },
    { name: "Watch & Bracelet Gift Set", sub: "Watch Gift Sets", price: 1399, mrp: 2599, images: ["watch-flatlay", "watch-red"], brand: "Tempo", color: "Rose gold", material: "Alloy", attrs: { dialShape: "Round", strapMaterial: "Metal mesh", displayType: "Analogue", movement: "Quartz", waterResistance: "Not water resistant" }, flags: ["feat"], desc: "Mesh-strap watch paired with a matching bracelet in a gift box.", dims: [200, 18, 12, 6] },
  ],
  "Makeup & Beauty": [
    { name: "Velvet Matte Lipstick", sub: "Lipsticks", price: 299, mrp: 499, images: ["lipstick", "makeup-flowers"], brand: "Glow Theory", color: "Nude", attrs: { netQuantity: "4.2 g", skinType: "All skin types", finish: "Matte", ingredients: "Ricinus communis seed oil, cera alba, kaolin, tocopheryl acetate, pigments.", usage: "Apply directly from the bullet. Line lips first for a sharper finish.", mfgDate: "2026-09-01", expiryDate: "2029-08-31" }, flags: ["best"], shades: ["Rose Nude", "Brick Red", "Berry Wine", "Coral Kiss"], desc: "Long-wear matte lipstick with a creamy, non-drying feel. 8-hour colour.", dims: [20, 8, 2, 2] },
    { name: "Intense Black Kajal", sub: "Kajal", price: 149, mrp: 249, images: ["mascara", "makeup-set"], brand: "Glow Theory", color: "Black", attrs: { netQuantity: "0.35 g", skinType: "Sensitive", finish: "Matte", ingredients: "Hydrogenated polyisobutene, ozokerite, iron oxides (CI 77499), vitamin E.", usage: "Glide along the waterline. Smudge with the tip for a smoky look.", mfgDate: "2026-08-15", expiryDate: "2028-08-14" }, flags: ["best", "trend"], desc: "Smudge-proof, waterproof kajal that stays put for up to 12 hours. Ophthalmologically tested.", dims: [10, 14, 1, 1] },
    { name: "Precision Liquid Eyeliner", sub: "Eyeliners", price: 199, mrp: 349, images: ["mascara"], brand: "Glow Theory", color: "Black", attrs: { netQuantity: "4 ml", skinType: "All skin types", finish: "Glossy", usage: "Start from the inner corner and draw outward in short strokes.", mfgDate: "2026-09-10", expiryDate: "2028-09-09" }, flags: ["new"], desc: "Ultra-fine felt tip for crisp wings, quick-dry formula.", dims: [12, 14, 1.2, 1.2] },
    { name: "Glossy Nail Colour Trio", sub: "Nail Polish", price: 249, mrp: 449, images: ["nail-polish"], brand: "Glow Theory", color: "Multicolour", attrs: { netQuantity: "3 × 6 ml", skinType: "All skin types", finish: "Glossy", usage: "Apply two thin coats; finish with a top coat.", mfgDate: "2026-07-20", expiryDate: "2028-07-19" }, desc: "Three chip-resistant shades with a gel-like shine. 7-free formula.", dims: [90, 10, 4, 6] },
    { name: "Nude Eyeshadow Palette", sub: "Face Makeup", price: 599, mrp: 999, images: ["palette-flatlay", "makeup-set"], brand: "Glow Theory", color: "Nude", attrs: { netQuantity: "12 × 1.2 g", skinType: "All skin types", finish: "Shimmer", usage: "Build colour with the brush; blend with clean fingertips.", mfgDate: "2026-06-01", expiryDate: "2029-05-31" }, flags: ["feat", "trend"], desc: "12 buttery mattes and shimmers in wearable warm nudes.", dims: [120, 16, 10, 1.5] },
    { name: "Pro Makeup Brush Set", sub: "Makeup Brushes", price: 449, mrp: 899, images: ["makeup-brushes", "makeup-set"], brand: "Glow Theory", color: "Rose gold", attrs: { netQuantity: "10 brushes", skinType: "All skin types", usage: "Wash weekly with mild shampoo; dry flat." }, flags: ["best"], desc: "Ten soft synthetic brushes for face and eyes with a travel pouch.", dims: [200, 20, 8, 4] },
    { name: "Radiance Glow Serum", sub: "Beauty Accessories", price: 549, mrp: 899, images: ["serum", "serum-wood"], brand: "Glow Theory", attrs: { netQuantity: "30 ml", skinType: "All skin types", finish: "Natural", ingredients: "Aqua, niacinamide 5%, sodium hyaluronate, glycerin, panthenol.", usage: "Apply 2–3 drops to clean skin morning and night.", mfgDate: "2026-10-01", expiryDate: "2028-09-30" }, flags: ["new"], desc: "Lightweight niacinamide serum for an even, dewy glow.", dims: [90, 4, 4, 11] },
    { name: "Everyday Glam Makeup Kit", sub: "Makeup Kits", price: 999, mrp: 1799, images: ["makeup-set", "skincare-flatlay", "makeup-flowers"], brand: "Glow Theory", attrs: { netQuantity: "6 items", skinType: "All skin types", finish: "Natural", usage: "Primer, compact, blush, kajal, lipstick and brush — everything for a 10-minute look.", mfgDate: "2026-09-01", expiryDate: "2028-08-31" }, flags: ["feat"], desc: "A complete starter kit with six essentials in a reusable pouch.", dims: [450, 22, 14, 7] },
  ],
};

const DEMO_REVIEWS = [
  { name: "Priya S.", rating: 5, title: "Looks premium", body: "Lovely finish and very lightweight. Got compliments at a family function." },
  { name: "Divya R.", rating: 4, title: "Good value", body: "Quality is good for the price. Delivery to Coimbatore took 3 days." },
  { name: "Meena K.", rating: 5, title: "Perfect gift", body: "Bought this for my sister's birthday — beautifully packed." },
  { name: "Harini V.", rating: 4, title: "Nice, true to photos", body: "Colour is exactly like the pictures. Would buy again." },
  { name: "Lakshmi P.", rating: 3, title: "Okay", body: "Decent product, packaging could be better." },
];

async function main() {
  console.log("Clearing existing data…");
  // Order matters for FK constraints
  await db.$transaction([
    db.payment.deleteMany(), db.orderStatusHistory.deleteMany(), db.returnRequest.deleteMany(), db.orderItem.deleteMany(), db.order.deleteMany(),
    db.cartItem.deleteMany(), db.cart.deleteMany(), db.wishlistItem.deleteMany(), db.review.deleteMany(), db.collectionProduct.deleteMany(),
    db.collection.deleteMany(), db.productImage.deleteMany(), db.productVariant.deleteMany(), db.product.deleteMany(), db.category.deleteMany(),
    db.brand.deleteMany(), db.attributeDefinition.deleteMany(), db.banner.deleteMany(), db.promoMessage.deleteMany(), db.priceCollection.deleteMany(),
    db.coupon.deleteMany(), db.page.deleteMany(), db.faq.deleteMany(), db.menuItem.deleteMany(), db.setting.deleteMany(), db.searchTerm.deleteMany(), db.invoiceCounter.deleteMany(),
    db.searchLog.deleteMany(), db.deliveryZone.deleteMany(), db.bulkEnquiry.deleteMany(), db.notification.deleteMany(), db.contentDocument.deleteMany(),
    db.address.deleteMany(), db.otpRequest.deleteMany(), db.customer.deleteMany(), db.auditLog.deleteMany(), db.adminUser.deleteMany(), db.messageLog.deleteMany(),
    db.contactMessage.deleteMany(), db.webhookEvent.deleteMany(),
  ]);

  console.log("Admins…");
  await db.adminUser.createMany({
    data: [
      { name: "Store Owner", email: "owner@sheshines.in", passwordHash: await bcrypt.hash("SheShines@2026", 12), role: "SUPER_ADMIN" },
      { name: "Store Manager", email: "manager@sheshines.in", passwordHash: await bcrypt.hash("Manager@2026", 12), role: "MANAGER" },
      { name: "Catalogue Editor", email: "editor@sheshines.in", passwordHash: await bcrypt.hash("Editor@2026", 12), role: "EDITOR" },
      { name: "Support Desk", email: "support@sheshines.in", passwordHash: await bcrypt.hash("Support@2026", 12), role: "SUPPORT" },
    ],
  });

  console.log("Attributes & brands…");
  for (const [group, defs] of Object.entries(ATTRIBUTES)) {
    for (const [i, d] of defs.entries()) {
      await db.attributeDefinition.create({ data: { group, key: d.key, label: d.label, type: d.type, options: d.options ?? [], filterable: !!d.filterable, sortOrder: i } });
    }
  }
  const brandIds: Record<string, string> = {};
  for (const [i, b] of BRANDS.entries()) brandIds[b] = (await db.brand.create({ data: { name: b, slug: slugify(b), sortOrder: i } })).id;

  console.log("Categories & products…");
  const catIds: Record<string, string> = {};
  const subIds: Record<string, string> = {};
  const productIds: Record<string, string[]> = {};
  const allProducts: { id: string; price: number; mrp: number; name: string; sku: string; image: string; cat: string; rate: number; hsn: string | null }[] = [];
  let skuN = 1001;
  for (const [ci, c] of CATEGORIES.entries()) {
    const cat = await db.category.create({
      data: { name: c.name, slug: slugify(c.name), description: c.description, image: img(c.image), bannerImage: c.banner ? img(c.banner) : null, attributeGroup: c.group, gstRate: gstFor(c.group).rate, hsnCode: gstFor(c.group).hsn, sortOrder: ci, featured: true, seoTitle: `${c.name} for Women — Shop Online`, seoDescription: `${c.description} Shop ${c.name.toLowerCase()} online at SHE SHINES with COD and fast delivery across Tamil Nadu.` },
    });
    catIds[c.name] = cat.id;
    productIds[c.name] = [];
    for (const [si, s] of c.subs.entries()) {
      const products = PRODUCTS[c.name].filter((p) => p.sub === s);
      const sub = await db.category.create({
        data: { name: s, slug: slugify(s) + (await db.category.findUnique({ where: { slug: slugify(s) } }) ? `-${slugify(c.name)}` : ""), parentId: cat.id, attributeGroup: c.group, sortOrder: si, image: products[0] ? img(products[0].images[0]) : img(c.image) },
      });
      subIds[`${c.name}/${s}`] = sub.id;
    }
    for (const p of PRODUCTS[c.name]) {
      const sku = `SS-${c.group.slice(0, 3).toUpperCase()}-${skuN++}`;
      const flags = p.flags ?? [];
      const variantDefs = p.sizes ?? p.shades;
      const perVariant = variantDefs ? Math.round((p.stock ?? 40) / variantDefs.length) : 0;
      const stock = variantDefs ? perVariant * variantDefs.length : p.stock ?? 20 + Math.floor(rand() * 60);
      const prod = await db.product.create({
        data: {
          name: p.name,
          slug: slugify(p.name),
          sku,
          description: `<p>${p.desc}</p><ul><li>Carefully quality-checked before dispatch</li><li>Ships in protective SHE SHINES packaging</li></ul>`,
          shortDescription: p.desc.split(". ")[0].replace(/\.$/, "") + ".",
          categoryId: subIds[`${c.name}/${p.sub}`],
          brandId: brandIds[p.brand],
          price: p.price,
          mrp: p.mrp,
          stock,
          color: p.color,
          material: p.material,
          occasion: p.occasion,
          attributes: { ...(p.attrs ?? {}), ...(p.sizes && c.group === "footwear" ? { sizes: p.sizes } : {}) } as object,
          tags: [c.group, slugify(p.sub), ...(p.color ? [p.color.toLowerCase()] : [])],
          isBestSeller: flags.includes("best"),
          isNewArrival: flags.includes("new"),
          isTrending: flags.includes("trend"),
          isFeatured: flags.includes("feat"),
          weightGrams: p.dims?.[0],
          lengthCm: p.dims?.[1],
          widthCm: p.dims?.[2],
          heightCm: p.dims?.[3],
          viewCount: Math.floor(rand() * 900),
          createdAt: new Date(Date.now() - Math.floor(rand() * 60) * 86400000),
          images: { create: p.images.map((k, i) => ({ url: img(k), alt: `${p.name}${i ? ` — view ${i + 1}` : ""}`, sortOrder: i })) },
          variants: variantDefs
            ? {
                create: variantDefs.map((v, i) => ({
                  sku: `${sku}-${slugify(v).toUpperCase()}`,
                  ...(p.sizes ? { size: v } : { shade: v }),
                  stock: i === variantDefs.length - 1 ? Math.max(2, perVariant - 6) : perVariant,
                  sortOrder: i,
                })),
              }
            : undefined,
        },
      });
      productIds[c.name].push(prod.id);
      allProducts.push({ id: prod.id, price: p.price, mrp: p.mrp, name: p.name, sku, image: img(p.images[0]), cat: c.name, rate: gstFor(c.group).rate, hsn: gstFor(c.group).hsn });
    }
  }
  // Fix variant stock totals
  for (const p of await db.product.findMany({ include: { variants: true } })) {
    if (p.variants.length) await db.product.update({ where: { id: p.id }, data: { stock: p.variants.reduce((s, v) => s + v.stock, 0) } });
  }
  // Limited-time offers: the price returns to priceAfterSale automatically when the timer ends.
  const simple = await db.product.findMany({ where: { variants: { none: {} } }, orderBy: { sku: "asc" }, select: { id: true, price: true, mrp: true } });
  for (const [k, p] of simple.filter((_, i) => i % 9 === 4).slice(0, 5).entries()) {
    const after = Math.min(p.mrp, Math.round((p.price + (p.mrp - p.price) * 0.5) / 10) * 10 - 1);
    if (after > p.price) await db.product.update({ where: { id: p.id }, data: { saleEndsAt: new Date(Date.now() + (k + 1) * 26 * 3600000), priceAfterSale: after } });
  }
  // A few genuinely low-stock items (stock is real; the badge reads it).
  for (const p of simple.filter((_, i) => i % 7 === 3).slice(0, 4)) await db.product.update({ where: { id: p.id }, data: { stock: 2 + (p.price % 3) } });

  // Frequently bought together: neighbours in other categories
  for (const p of allProducts) {
    const others = allProducts.filter((o) => o.cat !== p.cat);
    await db.product.update({ where: { id: p.id }, data: { boughtTogether: [pick(others).id, pick(others).id].filter((v, i, a) => a.indexOf(v) === i) } });
  }

  console.log("Merchandising…");
  const bannerData = [
    { title: "The festive edit", subtitle: "Temple jhumkas, Kundan sets and gifting picks — up to 50% off", buttonLabel: "Shop jewellery", link: "/c/imitation-jewellery", desktopImage: img("jewellery-pile-wide"), mobileImage: img("jewellery-pile-tall"), textColor: "light" },
    { title: "New season, new bag", subtitle: "Structured totes and slings from ₹799", buttonLabel: "Explore bags", link: "/c/bags", desktopImage: img("teal-bags-wide"), mobileImage: img("teal-bags-tall"), textColor: "light" },
    { title: "Glow, everyday", subtitle: "Kajal, lip colour and kits starting at ₹149", buttonLabel: "Shop beauty", link: "/c/makeup-and-beauty", desktopImage: img("palette-flatlay-wide"), mobileImage: img("palette-flatlay-tall"), textColor: "light" },
    { title: "Gifts she'll keep", subtitle: "Ready-to-gift boxes, wrapped with care", buttonLabel: "Find a gift", link: "/c/gifts", desktopImage: img("gift-pattern-wide"), mobileImage: img("gift-pattern-tall"), textColor: "light" },
  ];
  for (const [i, b] of bannerData.entries()) await db.banner.create({ data: { ...b, sortOrder: i } });

  await db.promoMessage.createMany({
    data: [
      { text: "Special deals just for you — use SHINE10 for 10% off your first order", link: "/offers", sortOrder: 0 },
      { text: "Free delivery on orders above ₹499 across Tamil Nadu", link: "/pages/shipping-policy", sortOrder: 1, bgColor: "#F7E1E1", textColor: "#231C20" },
      { text: "New arrivals are here — fresh jewellery and bags every week", link: "/products?sort=newest", sortOrder: 2 },
    ],
  });

  const collections = [
    { title: "Everyday Essentials", image: "layered-gold", description: "Pieces you'll reach for every single day.", picks: ["Minimal Gold Hoop Earrings", "Heart Charm Pendant Necklace", "Tan Bi-fold Wallet", "Intense Black Kajal", "Everyday Black Tote", "Soft Slide Home Slippers"] },
    { title: "Jewellery Collection", image: "necklace-model", description: "Temple, pearl and Kundan favourites.", picks: PRODUCTS["Imitation Jewellery"].map((p) => p.name).slice(0, 8) },
    { title: "Bags We Love", image: "red-handbag", description: "Our team's most-carried bags.", picks: PRODUCTS.Bags.map((p) => p.name).slice(0, 6) },
    { title: "Beauty Picks", image: "makeup-flowers", description: "Bestselling beauty under ₹1,000.", picks: PRODUCTS["Makeup & Beauty"].map((p) => p.name) },
    { title: "Perfect Gifts", image: "gift-kraft", description: "Thoughtful, ready-to-gift and beautifully packed.", picks: [...PRODUCTS.Gifts.map((p) => p.name), "Watch & Bracelet Gift Set"] },
    { title: "Trending Accessories", image: "watch-flatlay", description: "What Tamil Nadu is shopping this week.", picks: ["Pearl White Smartwatch", "Blush Chevron Sling Bag", "Pastel Everyday Sneakers", "Blush Stone Cocktail Ring", "Layered Coin Chain Necklace", "Blush Card Holder"] },
  ];
  const nameToId = Object.fromEntries(allProducts.map((p) => [p.name, p.id]));
  for (const [i, c] of collections.entries()) {
    await db.collection.create({
      data: { title: c.title, slug: slugify(c.title), description: c.description, image: img(c.image), sortOrder: i, products: { create: c.picks.filter((n) => nameToId[n]).map((n, j) => ({ productId: nameToId[n], sortOrder: j })) } },
    });
  }

  await db.priceCollection.createMany({
    data: [
      { label: "Under ₹199", slug: "under-199", minPrice: 0, maxPrice: 199, tagline: "Little treats", image: img("hoop-model"), sortOrder: 0 },
      { label: "Under ₹299", slug: "under-299", minPrice: 0, maxPrice: 299, tagline: "Everyday finds", image: img("lipstick"), sortOrder: 1 },
      { label: "Under ₹499", slug: "under-499", minPrice: 0, maxPrice: 499, tagline: "Gift-worthy", image: img("pearl-necklace"), sortOrder: 2 },
      { label: "Premium Picks", slug: "premium-picks", minPrice: 1000, maxPrice: null, tagline: "Splurge-worthy", image: img("red-handbag"), sortOrder: 3 },
    ],
  });

  await db.coupon.createMany({
    data: [
      { code: "SHINE10", title: "10% off your first order", description: "Up to ₹200 off on your first SHE SHINES order.", type: "PERCENT", value: 10, maxDiscount: 200, minOrder: 299, firstOrderOnly: true },
      { code: "FLAT100", title: "₹100 off on ₹999+", description: "Flat ₹100 off on orders of ₹999 or more.", type: "FIXED", value: 100, minOrder: 999 },
      { code: "JEWEL20", title: "20% off jewellery", description: "20% off imitation jewellery, up to ₹300.", type: "PERCENT", value: 20, maxDiscount: 300, minOrder: 499, scope: "category", categoryIds: [catIds["Imitation Jewellery"]] },
      { code: "FREESHIP", title: "Free delivery", description: "Free delivery on any order above ₹299.", type: "FREE_SHIPPING", value: 0, minOrder: 299 },
      { code: "GLOW15", title: "15% off beauty", description: "15% off Makeup & Beauty, up to ₹150.", type: "PERCENT", value: 15, maxDiscount: 150, minOrder: 399, scope: "category", categoryIds: [catIds["Makeup & Beauty"]], endsAt: new Date(Date.now() + 45 * 86400000) },
    ],
  });

  await db.deliveryZone.createMany({
    data: [
      { name: "Chennai", pincodePrefix: "600", deliveryDays: 2, sortOrder: 0 },
      { name: "Coimbatore", pincodePrefix: "641", deliveryDays: 3, sortOrder: 1 },
      { name: "Madurai", pincodePrefix: "625", deliveryDays: 3, sortOrder: 2 },
      { name: "Rest of Tamil Nadu", pincodePrefix: "6", deliveryDays: 4, sortOrder: 3 },
    ],
  });

  await db.searchTerm.createMany({ data: ["jhumkas", "sling bag", "kajal", "smartwatch", "gift box", "pearl necklace", "sandals", "lipstick"].map((term, i) => ({ term, sortOrder: i })) });

  console.log("Content…");
  const pages: [string, string, string][] = [
    ["about-us", "About us", "<p>SHE SHINES started in Chennai with a simple idea: beautiful accessories should feel special without costing a fortune.</p><p>We curate imitation jewellery, footwear, bags, wallets, watches, beauty and gifts — and quality-check every piece before it reaches you.</p><h3>What we promise</h3><ul><li>Honest pricing and genuine discounts</li><li>Careful packaging, every order</li><li>Friendly support in English and Tamil</li></ul>"],
    ["contact-us", "Contact us", "<p>We're here to help, Monday to Saturday, 10 am – 7 pm.</p><ul><li>Phone / WhatsApp: +91 98765 43210</li><li>Email: care@sheshines.in</li><li>Address: Anna Nagar, Chennai, Tamil Nadu 600040</li></ul>"],
    ["customer-support", "Customer support", "<p>Track your order from <a href=\"/account/orders\">My Orders</a>, request a return within 7 days of delivery, or reach us on WhatsApp for quick help.</p>"],
    ["shipping-policy", "Shipping policy", "<p>We ship across India from Chennai. Orders are dispatched within 1–2 working days.</p><ul><li>Chennai: 1–2 days</li><li>Rest of Tamil Nadu: 3–5 days</li><li>Rest of India: 5–8 days</li></ul><p>Delivery is free on orders above ₹499; otherwise a ₹49 fee applies. Cash on Delivery carries a ₹29 handling fee.</p>"],
    ["returns-and-refunds", "Returns & refunds", "<p>Not happy? Request a return within 7 days of delivery from My Orders. Items must be unused with original tags and packaging.</p><p>For hygiene reasons, earrings, makeup and personalised gifts can only be returned if damaged or incorrect.</p><p>Refunds go back to your original payment method within 5–7 working days after the return is received. COD refunds are made to your UPI or bank account.</p>"],
    ["privacy-policy", "Privacy policy", "<p>We collect only the details needed to process your orders — your name, phone number, address and optional email. We never sell your data.</p><p>Payments are processed securely by our payment partner; we never store card details.</p>"],
    ["terms-and-conditions", "Terms & conditions", "<p>By using this website you agree to these terms. Prices and availability may change without notice. Product colours may vary slightly due to screen settings and lighting.</p>"],
  ];
  for (const [slug, title, html] of pages) await db.page.create({ data: { slug, title, content: html, draftContent: html, publishedAt: new Date(), seoTitle: title, seoDescription: `${title} — SHE SHINES` } });

  await db.faq.createMany({
    data: [
      { topic: "Orders", question: "How do I track my order?", answer: "Log in and open My Orders. Once shipped you'll see the courier and tracking number.", sortOrder: 0 },
      { topic: "Orders", question: "Can I cancel my order?", answer: "Yes — you can cancel from My Orders until the order is shipped.", sortOrder: 1 },
      { topic: "Payments", question: "Is Cash on Delivery available?", answer: "Yes, on most PIN codes for orders up to ₹5,000. A small COD handling fee applies.", sortOrder: 2 },
      { topic: "Payments", question: "Which payment methods do you accept?", answer: "UPI, debit and credit cards, net banking and Cash on Delivery.", sortOrder: 3 },
      { topic: "Products", question: "Is the jewellery skin-friendly?", answer: "Our jewellery is nickel- and lead-free. Keep it away from water and perfume to make the plating last longer.", sortOrder: 4 },
      { topic: "Returns", question: "How do returns work?", answer: "Request a return within 7 days of delivery from My Orders. We'll arrange a pickup and refund once received.", sortOrder: 5 },
    ],
  });

  const header = [
    ["Jewellery", "/c/imitation-jewellery"], ["Footwear", "/c/slippers-and-footwear"], ["Bags", "/c/bags"], ["Wallets", "/c/wallets"], ["Watches", "/c/watches"], ["Beauty", "/c/makeup-and-beauty"], ["Gifts", "/c/gifts"], ["Offers", "/offers"],
  ];
  for (const [i, [label, href]] of header.entries()) await db.menuItem.create({ data: { menu: "header", label, href, sortOrder: i, highlight: label === "Offers" } });
  const footerMenus: Record<string, [string, string][]> = {
    "footer-shop": [["New arrivals", "/products?sort=newest"], ["Best sellers", "/products?sort=popular"], ["Offers", "/offers"], ["Gift shop", "/c/gifts"], ["Bulk orders", "/bulk-order"]],
    "footer-help": [["Customer support", "/pages/customer-support"], ["Shipping policy", "/pages/shipping-policy"], ["Returns & refunds", "/pages/returns-and-refunds"], ["FAQs", "/faqs"], ["Track order", "/account/orders"]],
    "footer-company": [["About us", "/pages/about-us"], ["Contact us", "/pages/contact-us"], ["Privacy policy", "/pages/privacy-policy"], ["Terms & conditions", "/pages/terms-and-conditions"]],
  };
  for (const [menu, items] of Object.entries(footerMenus)) for (const [i, [label, href]] of items.entries()) await db.menuItem.create({ data: { menu, label, href, sortOrder: i } });

  const sid = () => Math.random().toString(36).slice(2, 10);
  const homeLayout = {
    sections: [
      { id: sid(), type: "promo-strip", enabled: true, config: {} },
      { id: sid(), type: "hero", enabled: true, config: { interval: 5 } },
      { id: sid(), type: "category-circles", enabled: true, config: {} },
      { id: sid(), type: "trust", enabled: true, config: { items: [
        { icon: "truck", title: "Free delivery over ₹499", text: "Across Tamil Nadu" },
        { icon: "wallet", title: "Cash on Delivery", text: "Pay when it arrives" },
        { icon: "rotate", title: "7-day returns", text: "Easy pickups" },
        { icon: "shield", title: "Secure payments", text: "UPI, cards & net banking" },
      ] } },
      { id: sid(), type: "product-rail", enabled: true, title: "Best sellers", subtitle: "Most loved by our customers this month", config: { source: "bestseller", limit: 10, viewAllLink: "/products?sort=popular" } },
      { id: sid(), type: "featured-categories", enabled: true, title: "Shop by category", subtitle: "From temple jhumkas to everyday totes", config: { limit: 8, buttonLabel: "Shop now" } },
      { id: sid(), type: "product-rail", enabled: true, title: "New arrivals", subtitle: "Fresh in this week", config: { source: "new", limit: 10, viewAllLink: "/products?sort=newest" } },
      { id: sid(), type: "collections", enabled: true, title: "Curated for you", subtitle: "Edits put together by our stylists", config: { collectionIds: [] } },
      { id: sid(), type: "product-rail", enabled: true, title: "Trending now", config: { source: "trending", limit: 10, viewAllLink: "/collections/trending-accessories" } },
      { id: sid(), type: "budget", enabled: true, title: "Shop by budget", subtitle: "Great finds at every price", config: {} },
      { id: sid(), type: "promo-banner", enabled: true, title: "Gifts she'll keep forever", subtitle: "Ready-to-gift boxes with free gift wrap on orders above ₹699", config: { image: img("gift-pattern-wide"), mobileImage: img("gift-pattern-tall"), buttonLabel: "Shop gifts", link: "/c/gifts" } },
      { id: sid(), type: "product-rail", enabled: true, title: "Customer favourites", subtitle: "Top rated by shoppers like you", config: { source: "favourites", limit: 10, viewAllLink: "/products" } },
      { id: sid(), type: "recently-viewed", enabled: true, title: "Recently viewed", config: {} },
      { id: sid(), type: "product-rail", enabled: true, title: "Recommended for you", config: { source: "recommended", limit: 10, viewAllLink: "/products" } },
      { id: sid(), type: "bulk-order", enabled: true, title: "Shopping for a group or business?", subtitle: "Return gifts, bridal parties, corporate gifting or resale — get special pricing on bulk orders.", config: { buttonLabel: "ENQUIRE NOW", image: img("gift-kraft") } },
      { id: sid(), type: "social", enabled: true, title: "Follow the shine", subtitle: "New drops, styling ideas and offers — first on Instagram.", config: {} },
    ],
  };
  await db.contentDocument.create({ data: { key: "home", draft: homeLayout, published: homeLayout, publishedAt: new Date() } });

  console.log("Demo customers, orders & reviews…");
  const names = ["Anitha", "Kavya", "Revathi", "Sangeetha", "Nandhini", "Pooja", "Swetha", "Gayathri", "Deepa", "Keerthana", "Janani", "Abirami", "Ramya", "Sowmya", "Bhavani"];
  const cities = [["Chennai", "Chennai", "600040"], ["Coimbatore", "Coimbatore", "641002"], ["Madurai", "Madurai", "625001"], ["Tiruchirappalli", "Tiruchirappalli", "620001"], ["Salem", "Salem", "636001"], ["Tirunelveli", "Tirunelveli", "627001"]];
  const customers = [];
  for (const [i, n] of names.entries()) {
    const city = pick(cities);
    const c = await db.customer.create({
      data: {
        phone: `98${String(40000000 + i * 1373).padStart(8, "0")}`,
        name: `${n} ${pick(["R", "S", "K", "M", "V"])}.`,
        createdAt: new Date(Date.now() - Math.floor(rand() * 120) * 86400000),
        city: city[0],
        pincode: city[2],
        addresses: { create: { fullName: n, phone: `98${String(40000000 + i * 1373).padStart(8, "0")}`, house: `${10 + i}`, street: `${pick(["Gandhi", "Nehru", "Kamaraj", "Bharathi"])} Street`, area: pick(["Anna Nagar", "RS Puram", "KK Nagar", "Fairlands", "Thillai Nagar"]), city: city[0], district: city[1], state: "Tamil Nadu", pincode: city[2], isDefault: true } },
      },
      include: { addresses: true },
    });
    customers.push(c);
  }
  const statuses: OrderStatus[] = ["DELIVERED", "DELIVERED", "DELIVERED", "DELIVERED", "SHIPPED", "CONFIRMED", "PROCESSING", "PENDING", "CANCELLED", "OUT_FOR_DELIVERY"];
  const methods: PaymentMethod[] = ["UPI", "UPI", "COD", "CARD", "COD", "NETBANKING"];
  // A few genuinely popular products this week, so "Selling fast" shows on real (demo) sales data.
  const hot = allProducts.filter((_, i) => i % 11 === 2).slice(0, 4);
  for (let i = 0; i < 70; i++) {
    const c = pick(customers);
    const a = c.addresses[0];
    const isHot = i < 24;
    const daysAgo = isHot ? Math.floor(rand() * 6) : Math.floor(rand() * 90);
    const placedAt = new Date(Date.now() - daysAgo * 86400000 - Math.floor(rand() * 36000000));
    let status = pick(statuses);
    if (daysAgo < 2 && status === "DELIVERED") status = "CONFIRMED";
    if (daysAgo > 10 && ["PENDING", "CONFIRMED", "PROCESSING", "OUT_FOR_DELIVERY"].includes(status)) status = "DELIVERED";
    const method = pick(methods);
    const lines = [...(isHot ? [hot[i % hot.length]] : []), ...Array.from({ length: (isHot ? 0 : 1) + Math.floor(rand() * 2) }, () => pick(allProducts))].filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx);
    const items = lines.map((p) => ({ productId: p.id, name: p.name, sku: p.sku, image: p.image, categoryName: p.cat, mrp: p.mrp, price: p.price, quantity: 1 + (rand() > 0.8 ? 1 : 0), gstRate: p.rate, hsnCode: p.hsn }));
    const subtotal = items.reduce((s, x) => s + x.price * x.quantity, 0);
    const mrpTotal = items.reduce((s, x) => s + x.mrp * x.quantity, 0);
    const shippingFee = subtotal >= 499 ? 0 : 49;
    const codFee = method === "COD" ? 29 : 0;
    const total = subtotal + shippingFee + codFee;
    const main = items.reduce((b, x) => (x.price * x.quantity > b.price * b.quantity ? x : b), items[0]);
    const gst = orderGst(items.map((x) => ({ total: x.price * x.quantity, rate: x.gstRate })), 0, shippingFee + codFee, main.gstRate);
    const paid = method !== "COD" ? (status === "PENDING" ? "PENDING" : "PAID") : status === "DELIVERED" ? "PAID" : "COD_PENDING";
    await db.order.create({
      data: {
        orderNumber: `SS${String(placedAt.getFullYear()).slice(2)}${String(placedAt.getMonth() + 1).padStart(2, "0")}${String(placedAt.getDate()).padStart(2, "0")}${String(10000 + i * 7)}`,
        customerId: c.id,
        status,
        paymentMethod: method,
        paymentStatus: status === "CANCELLED" && method !== "COD" ? "REFUNDED" : (paid as "PAID"),
        subtotal, mrpTotal, shippingFee, codFee, total,
        taxablePaise: gst.taxablePaise, gstPaise: gst.gstPaise, chargesGstPaise: gst.chargesGstPaise, interState: a.state !== "Tamil Nadu",
        shipName: a.fullName, shipPhone: a.phone, shipHouse: a.house, shipStreet: a.street, shipArea: a.area, shipCity: a.city, shipDistrict: a.district, shipState: a.state, shipPincode: a.pincode,
        billName: a.fullName, billPhone: a.phone, billAddress: [a.house, a.street, a.area].join(", "), billCity: a.city, billState: a.state, billPincode: a.pincode,
        seller: SETTING_DEFAULTS.company,
        courier: ["SHIPPED", "DELIVERED", "OUT_FOR_DELIVERY"].includes(status) ? "Delhivery" : null,
        trackingNumber: ["SHIPPED", "DELIVERED", "OUT_FOR_DELIVERY"].includes(status) ? `DLV${100000 + i}` : null,
        estimatedDelivery: new Date(placedAt.getTime() + 4 * 86400000),
        isDemo: true,
        stockRestored: status === "CANCELLED",
        placedAt,
        items: { create: items.map((x, k) => ({ ...x, total: x.price * x.quantity, taxablePaise: gst.lines[k].taxablePaise, gstPaise: gst.lines[k].gstPaise })) },
        history: { create: [{ status: "CONFIRMED", note: "Demo order", by: "seed", createdAt: placedAt }, ...(status !== "CONFIRMED" ? [{ status, by: "seed", createdAt: new Date(placedAt.getTime() + 86400000) }] : [])] },
        payments: { create: { provider: method === "COD" ? "cod" : "razorpay", amount: total, status: paid as "PAID", method: method.toLowerCase() } },
      },
    });
    if (status !== "CANCELLED") for (const x of items) await db.product.update({ where: { id: x.productId }, data: { soldCount: { increment: x.quantity } } });
  }

  // Demo reviews (clearly flagged; the storefront labels them "Demo review")
  for (const p of allProducts) {
    const n = Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const r = DEMO_REVIEWS[(i + p.name.length) % DEMO_REVIEWS.length];
      await db.review.create({ data: { productId: p.id, name: r.name, rating: r.rating, title: r.title, body: r.body, status: "APPROVED", isDemo: true, createdAt: new Date(Date.now() - Math.floor(rand() * 40) * 86400000) } });
    }
    const agg = await db.review.aggregate({ where: { productId: p.id, status: "APPROVED" }, _avg: { rating: true }, _count: true });
    await db.product.update({ where: { id: p.id }, data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count } });
  }

  await db.bulkEnquiry.createMany({
    data: [
      { name: "Revathi M.", mobile: "9840012345", whatsapp: "9840012345", businessName: "Revathi Boutique", category: "Imitation Jewellery", requirements: "Temple jhumkas and bangles for resale, mixed designs", quantity: "200 pieces", location: "Madurai", status: "NEW" },
      { name: "Arun K.", mobile: "9003112233", businessName: "Bloom Events", category: "Gifts", requirements: "Return gifts for a wedding — small gift boxes with jewellery", quantity: "150 boxes", location: "Chennai", status: "CONTACTED" },
      { name: "Sneha P.", mobile: "9787654321", businessName: "TechNova Pvt Ltd", category: "Watches", requirements: "Women's day corporate gifting — watches with branded packaging", quantity: "80 units", location: "Coimbatore", status: "QUOTED" },
    ],
  });

  // Remember which records are demo-only so `npm run db:clear-demo` can remove exactly these.
  const demoEnquiries = await db.bulkEnquiry.findMany({ select: { id: true } });
  // Demo sales get invoice numbers in date order, as they would have in real life.
  const sold = await db.order.findMany({ where: { status: { not: "PENDING" } }, orderBy: { placedAt: "asc" }, select: { id: true, placedAt: true } });
  for (const o of sold) await assignInvoiceNumber(o.id, o.placedAt);
  await db.setting.create({ data: { key: "demo", value: { customerIds: customers.map((c) => c.id), enquiryIds: demoEnquiries.map((e) => e.id) } } });

  await db.notification.createMany({
    data: [
      { type: "system", title: "Welcome to your SHE SHINES admin", body: "Demo data is loaded. Replace products, banners and content anytime.", link: "/admin" },
      { type: "enquiry", title: "New bulk enquiry from Revathi Boutique", link: "/admin/r/enquiries" },
    ],
  });

  console.log("Done ✔");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
