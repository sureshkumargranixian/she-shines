/**
 * Downloads demo product/lifestyle photography from Unsplash (free licence)
 * and stores optimised WebP copies under public/images/demo.
 * Run once: `npm run images:fetch`. Images are committed, so this is only
 * needed to regenerate them.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export const DEMO_IMAGES: Record<string, string> = {
  // jewellery
  "pearl-necklace": "1515562141207-7a88fb7ce338",
  "leaf-earrings": "1535632066927-ab7c9ab60908",
  "heart-pendant": "1588444837495-c6cfeb53f32d",
  "layered-necklace": "1590548784585-643d2b9f2925",
  "pendant-chain": "1599643478518-a784e5dc4c8f",
  "flower-ring": "1602751584552-8ba73aad10e1",
  "pink-ring": "1603561591411-07134e71a2a9",
  "solitaire-ring": "1605100804763-247f67b3557e",
  "necklace-model": "1611085583191-a3b181a88401",
  "rosegold-bracelet": "1611591437281-460bfbe1220a",
  "shell-earrings": "1617038220319-276d3cfab638",
  "blue-earrings": "1630019852942-f89202989a59",
  "hoop-model": "1600721391776-b5cd0e0048f9",
  "gold-chain-bracelet": "1602173574767-37ac01994b2a",
  "mirror-earrings": "1603974372039-adc49044b6bd",
  "jewellery-pile": "1606760227091-3dd870d97f1d",
  "stone-rings": "1608042314453-ae338d80c427",
  "layered-gold": "1610694955371-d4a3e0ce4b52",
  "necklace-model-2": "1611652022419-a9419f74343d",
  "tennis-bracelet": "1619119069152-a2b331eb392a",
  "silver-pendant": "1596944924616-7b38e7cfac36",
  "bracelet-hands": "1599351431202-1e0f0137899a",
  "layered-necklace-3": "1601821765780-754fa98637c1",
  "gold-rings-box": "1584302179602-e4c3d3fd629d",
  // footwear
  "blue-heels": "1543163521-1bf539c55dd2",
  "green-shoe": "1560343090-f0409e92791a",
  "pastel-sneakers": "1595950653106-6c9ebd614d3a",
  "cork-sandals": "1603487742131-4160ec999306",
  "platform-sandals": "1562273138-f46be4ebdf33",
  "glitter-heels": "1581101767113-1677fc2beaa8",
  // bags & wallets
  "red-handbag": "1584917865442-de89df76afd3",
  "pink-bag": "1566150905458-1bf1fc113f0d",
  "floral-bag": "1591561954557-26941169b49e",
  "teal-bags": "1594223274512-ad4803739b7c",
  backpack: "1553062407-98eeb64c6a62",
  "grey-bag": "1559563458-527698bf5295",
  "croc-bag": "1575032617751-6ddec2089882",
  "black-tote": "1614179689702-355944cd0918",
  "yellow-bag": "1612902456551-333ac5afa26e",
  "brown-wallet": "1627123424574-724758594e93",
  // watches
  "white-smartwatch": "1523275335684-37898b6baf30",
  "watch-black": "1524805444758-089113d48a6d",
  "watch-grey": "1542496658-e33a6d0d50f6",
  "watch-wood": "1508057198894-247b23fe5ade",
  "watch-sunset": "1533139502658-0198f920d8e8",
  "watch-red": "1539874754764-5a96559165b0",
  "digital-watch": "1546868871-7041f2a55e12",
  "watch-dark": "1622434641406-a158123450f9",
  "watch-flatlay": "1576053139778-7e32f2ae3cfd",
  // gifts
  "gift-kraft": "1513201099705-a9746e1e201f",
  "gift-pink": "1549465220-1a8b9238cd48",
  "gift-sale": "1607083206869-4c7672e72a8a",
  "gift-pattern": "1607344645866-009c320b63e0",
  // makeup & beauty
  "palette-flatlay": "1512496015851-a90fb38ba796",
  "makeup-set": "1522335789203-aabd1fc54bc9",
  "makeup-brushes": "1596462502278-27bfdc403348",
  "skincare-flatlay": "1612817288484-6f916006741a",
  "cream-tube": "1620916566398-39f1143ab7be",
  "skincare-bottles": "1631729371254-42c2892f0e6e",
  serum: "1608571423902-eed4a5ad8108",
  lipstick: "1625093742435-6fa192b6fb10",
  mascara: "1631214540553-ff044a3ff1d4",
  "beauty-bottles": "1631730359585-38a4935cbec4",
  "makeup-flowers": "1571875257727-256c39da42af",
  "nail-polish": "1599948128020-9a44505b0d1b",
  "serum-wood": "1617897903246-719242758050",
  // lifestyle
  "shopping-woman": "1483985988355-763728e1935b",
  "woman-white": "1617019114583-affb34d1b3cd",
  "fashion-portrait": "1581044777550-4cfa60707c03",
  "red-dress": "1612336307429-8a898d10e223",
};

const BANNERS = ["shopping-woman", "woman-white", "fashion-portrait", "red-dress", "jewellery-pile", "palette-flatlay", "gift-pattern", "teal-bags", "watch-flatlay"];

async function main() {
  const out = path.join(process.cwd(), "public/images/demo");
  await fs.mkdir(out, { recursive: true });
  for (const [key, id] of Object.entries(DEMO_IMAGES)) {
    const target = path.join(out, `${key}.webp`);
    try {
      await fs.access(target);
      continue;
    } catch {}
    const res = await fetch(`https://images.unsplash.com/photo-${id}?w=1600&q=85`);
    if (!res.ok) throw new Error(`Failed ${key}: ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await sharp(buf).resize(1000, 1250, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 80 }).toFile(target);
    if (BANNERS.includes(key)) {
      await sharp(buf).resize(1920, 760, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 78 }).toFile(path.join(out, `${key}-wide.webp`));
      await sharp(buf).resize(900, 1100, { fit: "cover", position: sharp.strategy.attention }).webp({ quality: 78 }).toFile(path.join(out, `${key}-tall.webp`));
    }
    console.log("saved", key);
  }
}

if (process.argv[1]?.includes("fetch-demo-images")) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
