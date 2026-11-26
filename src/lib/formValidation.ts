import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(20).refine(v => !v || /^\+?[\d\s()-]{7,20}$/.test(v)),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(5000),
});

export const reviewSchema = z.object({
  reviewer_name: z.string().trim().min(1).max(100),
  review_text: z.string().trim().min(1).max(1000),
  rating: z.number().int().min(1).max(5),
});

export const addressSchema = z.object({
  label:z.string().trim().min(1).max(100),
  full_name:z.string().trim().min(1).max(100),
  phone:z.string().max(20).nullish(),
  address_line1:z.string().trim().min(1).max(500),
  address_line2:z.string().max(500).nullish(),
  city:z.string().trim().min(1).max(100),
  state:z.string().max(100).nullish(),
  postal_code:z.string().max(30).nullish(),
  country:z.string().max(100).nullish(),
  is_default:z.boolean(),
  address_type:z.enum(["shipping","billing"]),
});

export const profileUpdateSchema=z.object({
  full_name:z.string().trim().max(100).nullish(),
  email:z.string().trim().email().max(254).optional(),
  phone:z.string().max(20).nullish(),
  avatar_url:z.string().max(2048).nullish(),
}).passthrough();

export function isSafeMenuUrl(value:string):boolean {
  if(value.length>2048 || /[\u0000-\u0020\u007f\\]/.test(value))return false;
  if(value==="/" || /^\/[^/]/.test(value) || /^#[A-Za-z0-9_-]+$/.test(value))return true;
  try { const url=new URL(value);return ["http:","https:"].includes(url.protocol) && !url.username && !url.password; } catch {return false;}
}