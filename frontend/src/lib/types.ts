export type Source = "owned" | "purchase" | "optional";

export interface LookPiece {
  role?: string;
  description?: string;
  colour?: string;
  fabric?: string;
  fit?: string;
  sleeve?: string;
  neckline?: string;
  length?: string;
  source: Source;
  wardrobe_item_id?: string | null;
  image_path?: string | null;
  type?: string;
  why?: string;
}

export interface Look {
  title?: string;
  theme?: string;
  day?: string;
  outfit: { pieces: LookPiece[]; layering?: string; dupatta_or_shawl?: string };
  footwear?: LookPiece;
  accessories?: LookPiece[];
  makeup?: Record<string, string>;
  hairstyle?: { style?: string; accessories?: string; instructions?: string };
  colour_palette?: string[];
  explanation?: Record<string, string>;
  missing?: string[];
  notes?: string;
}

export interface LooksResponse {
  recommendation_id: string;
  looks: Look[];
  removed_for_rules: { title?: string; reasons: string[] }[];
  clarifications: string[];
}

export interface WardrobeItem {
  id: string;
  user_id: string;
  kind: "clothing" | "footwear" | "accessory" | "makeup";
  category: string;
  name: string | null;
  colour: string | null;
  colour_hex: string[];
  pattern: string | null;
  fabric: string | null;
  design: string | null;
  sleeve_type: string | null;
  neckline: string | null;
  length: string | null;
  fit: string | null;
  style: string | null;
  occasions: string[];
  size: string | null;
  notes: string | null;
  image_path: string | null;
  ai_attributes: Record<string, unknown> | null;
  ai_confirmed: boolean;
  purchase_price: number | null;
  times_worn: number;
  last_worn_at: string | null;
  favourite: boolean;
  created_at: string;
}

export interface Occasion {
  slug: string;
  name: string;
  category: string;
  guidance: string;
  extra_questions: { key: string; label: string }[];
  sort_order: number;
}

export interface SavedLook {
  id: string;
  title: string;
  occasion_slug: string | null;
  look: Look;
  moodboard_path: string | null;
  favourite: boolean;
  recommendation_id: string | null;
  created_at: string;
}
