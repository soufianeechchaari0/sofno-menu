import { z } from "zod";

const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "Lien https invalide");
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ExtractedItem = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(300).default(""),
  price: z.number().min(0).max(100000),
});
export const ExtractedCategory = z.object({
  name: z.string().trim().min(1).max(80),
  items: z.array(ExtractedItem).min(1).max(100),
});
export const ExtractedMenu = z.object({
  legible: z.boolean(),
  categories: z.array(ExtractedCategory).max(30),
  brand_color: hex.nullable().default(null),
});
export type ExtractedMenu = z.infer<typeof ExtractedMenu>;

export const PublishInput = z.object({
  name: z.string().trim().min(1).max(80),
  whatsapp: z.string().regex(/^\d{8,15}$/, "WhatsApp : chiffres seulement, avec indicatif").or(z.literal("")),
  maps_url: httpsUrl,
  instagram_url: httpsUrl,
  facebook_url: httpsUrl,
  tiktok_url: httpsUrl,
  logo_url: z.string().max(500).nullable(),
  primary_color: hex,
  template_id: z.string().regex(/^t([1-9]|1[0-2])$/).default("t6"),
  categories: z.array(ExtractedCategory).min(1).max(30),
  menu_language: z.enum(["da", "fr", "ar", "en"]).default("da"),
  languages: z.array(z.enum(["da", "fr", "ar", "en"])).max(4).default([]),
  currency: z.enum(["MAD", "EUR", "USD"]).default("MAD"),
  address: z.string().trim().max(300).default(""),
  place_id: z.string().trim().max(200).default(""),
});
export type PublishInput = z.infer<typeof PublishInput>;
