// Configurator options for a product page. A product can set its own sizes and
// colours (size_options / color_options); NULL falls back to these defaults,
// and an empty list hides that picker.

export const DEFAULT_SIZES = ["Small", "Medium", "Large", "XL"];
export const DEFAULT_COLORS = ["Black", "White", "Navy", "Red", "Blue", "Green"];

const SWATCHES: Record<string, string> = {
  black: "#111111",
  white: "#ffffff",
  navy: "#101532",
  red: "#ed1e2c",
  blue: "#1f5bd8",
  green: "#2e9e5b",
  yellow: "#fba919",
  grey: "#8a8a8f",
  gray: "#8a8a8f",
  silver: "#c0c0c4",
  gold: "#c9a227",
  orange: "#f2711c",
  pink: "#e86aa1",
  purple: "#6b3fa0",
  maroon: "#7a1424",
  brown: "#7b4b2a",
  beige: "#e8dcc4",
  cream: "#f3ead8",
  khaki: "#bdb07a",
  natural: "#efe6d2",
};

/** Sizes only make sense for things people wear. */
function wearable(category: string) {
  return /apparel|wear|shirt|hoodie|polo|cap|jacket|uniform/i.test(category);
}

type OptionSource = {
  category: string;
  size_options?: string[] | null | undefined;
  color_options?: string[] | null | undefined;
};

export function sizeOptions(product: OptionSource) {
  if (Array.isArray(product.size_options)) return product.size_options.filter(Boolean);
  return wearable(product.category) ? DEFAULT_SIZES : [];
}

export function colorOptions(product: OptionSource) {
  if (Array.isArray(product.color_options)) return product.color_options.filter(Boolean);
  return DEFAULT_COLORS;
}

/** A CSS colour for a named option, or null when the name isn't a known colour. */
export function swatchFor(name: string) {
  const key = name.trim().toLowerCase();
  if (SWATCHES[key]) return SWATCHES[key];
  if (/^#[0-9a-f]{3,8}$/i.test(key)) return key;
  return null;
}

/**
 * Admin text field → stored value. "Red, Navy" → ["Red", "Navy"]; blank → null
 * (use the defaults); "none" → [] (hide the picker).
 */
export function parseOptionList(input: string): string[] | null {
  const values = input
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (values.length === 1 && values[0]!.toLowerCase() === "none") return [];
  return values.length ? [...new Set(values)] : null;
}

/** Stored value → admin text field, the inverse of parseOptionList. */
export function formatOptionList(values: string[] | null | undefined) {
  if (!Array.isArray(values)) return "";
  return values.length ? values.join(", ") : "none";
}
