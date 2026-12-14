export type AttrDef = { id: string; group: string; key: string; label: string; type: string; options: string[]; required: boolean };
export type CatOpt = { id: string; name: string; parentId: string | null; parentName: string | null; group: string; gstRate: number | null; hsnCode: string | null };
export type TaxDefaults = { defaultGstRate: number; newProductsPriceIncludesGst: boolean };
export type Img = { url: string; alt: string | null };
export type Variant = { id?: string; sku: string; size: string | null; color: string | null; shade: string | null; price: number | null; mrp: number | null; stock: number; active: boolean };

export type ProductValue = {
  id?: string;
  name: string; slug: string; sku: string; shortDescription: string; description: string; categoryId: string; brandId: string;
  mrp: number | ""; price: number | ""; stock: number; lowStockAt: number; weightGrams: number | null; lengthCm: number | null; widthCm: number | null; heightCm: number | null;
  color: string; material: string; occasion: string; tags: string[]; attributes: Record<string, unknown>;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED"; isFeatured: boolean; isBestSeller: boolean; isNewArrival: boolean; isTrending: boolean; codAvailable: boolean; returnable: boolean;
  seoTitle: string; seoDescription: string; images: Img[]; variants: Variant[]; boughtTogether: string[];
  /** null = inherit from the category. */
  gstRate: number | null; hsnCode: string; priceIncludesGst: boolean;
  /** ISO string for <input type="datetime-local"> handling, "" = no timed offer. */
  saleEndsAt: string; priceAfterSale: number | null;
};

export const EMPTY_PRODUCT: ProductValue = {
  name: "", slug: "", sku: "", shortDescription: "", description: "", categoryId: "", brandId: "", mrp: "", price: "", stock: 0, lowStockAt: 5,
  weightGrams: null, lengthCm: null, widthCm: null, heightCm: null, color: "", material: "", occasion: "", tags: [], attributes: {},
  status: "DRAFT", isFeatured: false, isBestSeller: false, isNewArrival: true, isTrending: false, codAvailable: true, returnable: true,
  seoTitle: "", seoDescription: "", images: [], variants: [], boughtTogether: [],
  gstRate: null, hsnCode: "", priceIncludesGst: true, saleEndsAt: "", priceAfterSale: null,
};

