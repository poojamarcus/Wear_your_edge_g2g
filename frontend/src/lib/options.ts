// Canonical option values — keep in sync with backend/app/engine/vocab.py
export type Option = { value: string; label: string };
const o = (value: string, label: string): Option => ({ value, label });

export const STYLES = [
  o("traditional_indian", "Traditional Indian"), o("western", "Western"), o("indo_western", "Indo-Western"),
  o("formal", "Formal"), o("casual", "Casual"), o("minimalist", "Minimalist"), o("elegant", "Elegant"),
  o("ethnic", "Ethnic"), o("contemporary", "Contemporary"), o("fusion", "Fusion fashion"),
];
export const SLEEVES = [
  o("full", "Full sleeves"), o("three_quarter", "Three-quarter sleeves"), o("half", "Half sleeves"),
  o("short", "Short sleeves"), o("sleeveless", "Sleeveless"), o("no_preference", "No preference"),
];
export const NECKLINES = [
  o("high", "High neckline"), o("round", "Round neck"), o("boat", "Boat neck"), o("collar", "Collar neck"),
  o("v_neck", "V-neck (I'll describe coverage)"), o("square", "Square neck"), o("other", "Other"),
  o("no_preference", "No preference"),
];
export const LENGTHS = [
  o("full_length", "Full-length"), o("ankle", "Ankle-length"), o("midi", "Midi"), o("knee", "Knee-length"),
  o("custom", "My own preferred length"), o("no_preference", "No preference"),
];
export const FITS = [
  o("relaxed", "Relaxed"), o("regular", "Regular"), o("slightly_fitted", "Slightly fitted"),
  o("oversized", "Oversized"), o("loose", "Loose and comfortable"),
];
export const PREFERS = [
  o("dupatta_or_shawl", "Prefer dupatta or shawl"), o("layered", "Prefer layered outfits"),
  o("higher_necklines", "Prefer higher necklines"), o("covered_shoulders", "Prefer covered shoulders"),
  o("covered_legs", "Prefer covered legs"), o("loose_fitting", "Prefer loose-fitting clothing"),
  o("non_transparent", "Prefer non-transparent fabrics"),
];
export const AVOIDS = [
  o("body_hugging", "Avoid body-hugging clothing"), o("backless", "Avoid backless outfits"),
  o("deep_necklines", "Avoid deep necklines"), o("short_dresses", "Avoid short dresses"),
  o("sleeveless", "Avoid sleeveless clothing"),
];

export const AGE_RANGES = ["Under 18", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"].map((v) => o(v, v));
export const LANGUAGES = ["English", "Hindi", "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Bengali", "Gujarati", "Punjabi", "Urdu", "Odia", "Other"].map((v) => o(v, v));
export const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL", "Custom"].map((v) => o(v, v));

export const SKIN_TONES = [
  o("fair", "Fair"), o("light", "Light"), o("medium", "Medium"), o("wheatish", "Wheatish"),
  o("olive", "Olive"), o("tan", "Tan"), o("brown", "Brown"), o("deep", "Deep"),
];
export const UNDERTONES = [o("warm", "Warm"), o("cool", "Cool"), o("neutral", "Neutral"), o("unsure", "Not sure")];
export const SKIN_TYPES = ["Normal", "Dry", "Oily", "Combination", "Sensitive"].map((v) => o(v.toLowerCase(), v));
export const MAKEUP_PREFS = ["No makeup", "Minimal", "Natural", "Soft glam", "Bold", "Kajal only", "Matte finish", "Dewy finish", "Fragrance-free products"].map((v) => o(v, v));
export const HAIR_COLOURS = ["Black", "Dark brown", "Brown", "Light brown", "Grey / silver", "Coloured / highlighted"].map((v) => o(v, v));
export const HAIR_LENGTHS = ["Very short", "Short", "Shoulder-length", "Medium", "Long", "Very long"].map((v) => o(v, v));
export const HAIR_TEXTURES = ["Straight", "Wavy", "Curly", "Coily", "Fine", "Thick"].map((v) => o(v, v));
export const HAIRSTYLES = ["Open hair", "Braid", "Bun", "Low bun", "Ponytail", "Half-up", "Side braid", "Covered with scarf / dupatta", "Hijab", "Flowers / gajra"].map((v) => o(v, v));

export const COLOURS = ["Black", "White", "Ivory", "Beige", "Grey", "Navy", "Royal blue", "Sky blue", "Teal", "Bottle green", "Mehendi green", "Mint", "Mustard", "Yellow", "Orange", "Peach", "Coral", "Red", "Maroon", "Wine", "Pink", "Rani pink", "Lavender", "Purple", "Brown", "Rust", "Gold", "Silver"].map((v) => o(v, v));
export const FABRICS = ["Cotton", "Linen", "Silk", "Khadi", "Chanderi", "Georgette", "Chiffon", "Crepe", "Rayon", "Muslin", "Denim", "Wool", "Organza", "Net", "Velvet", "Polyester"].map((v) => o(v, v));
export const FOOTWEAR_PREFS = ["Flats", "Sandals", "Low heels only", "Block heels", "No high heels", "Sneakers", "Juttis / mojaris", "Kolhapuris", "Closed shoes", "Slippers"].map((v) => o(v, v));
export const JEWELLERY_PREFS = ["Minimal / simple", "Everyday gold-tone", "Silver / oxidised", "Statement pieces", "Traditional temple jewellery", "Kundan / polki", "Pearls", "No jewellery"].map((v) => o(v, v));

export const WARDROBE_KINDS = [
  o("clothing", "Clothing"), o("footwear", "Footwear"), o("accessory", "Accessories & jewellery"), o("makeup", "Makeup"),
];
export const WARDROBE_CATEGORIES: Record<string, string[]> = {
  clothing: ["Top", "Shirt", "Blouse", "Kurti", "Kurta set", "Salwar suit", "Anarkali", "Saree", "Lehenga", "Dress", "Gown", "Jeans", "Trousers", "Palazzo", "Churidar", "Leggings", "Skirt", "Ethnic skirt", "Dupatta", "Shawl", "Jacket", "Ethnic jacket", "Blazer", "Cardigan", "Co-ord set", "Other"],
  footwear: ["Flats", "Sandals", "Heels", "Sneakers", "Juttis", "Kolhapuris", "Shoes", "Slippers", "Other"],
  accessory: ["Earrings", "Necklace", "Bangles", "Bracelet", "Ring", "Watch", "Handbag", "Clutch", "Tote", "Hair accessory", "Belt", "Scarf", "Other"],
  makeup: ["Foundation", "Concealer", "Lipstick", "Kajal / eyeliner", "Eyeshadow", "Blush", "Highlighter", "Mascara", "Other makeup"],
};
export const ITEM_SLEEVES = [o("full", "Full"), o("three_quarter", "Three-quarter"), o("half", "Half"), o("short", "Short"), o("cap", "Cap"), o("sleeveless", "Sleeveless")];
export const ITEM_NECKLINES = [o("high", "High"), o("round", "Round"), o("boat", "Boat"), o("collar", "Collar"), o("v_neck", "V-neck"), o("square", "Square"), o("other", "Other")];
export const ITEM_LENGTHS = [o("full_length", "Full-length"), o("ankle", "Ankle"), o("midi", "Midi"), o("knee", "Knee"), o("above_knee", "Above knee"), o("hip", "Hip"), o("thigh", "Thigh"), o("waist", "Waist")];
export const ITEM_FITS = [o("relaxed", "Relaxed"), o("regular", "Regular"), o("slightly_fitted", "Slightly fitted"), o("oversized", "Oversized"), o("loose", "Loose")];
export const ITEM_STYLES = STYLES;

export const MAKEUP_LOOKS = [
  o("everyday", "Everyday natural"), o("college", "College"), o("office", "Office"), o("traditional", "Traditional"),
  o("birthday", "Birthday"), o("wedding_guest", "Wedding guest"), o("festival", "Festival"), o("party", "Party"),
  o("minimal", "Minimal"), o("professional", "Professional"),
];
export const PLANNER_ACTIVITIES = ["College", "Office", "Daily activities", "Event", "Family function", "Travel", "Rest day"].map((v) => o(v, v));

export const label = (opts: Option[], v?: string | null) => opts.find((x) => x.value === v)?.label ?? v ?? "";
