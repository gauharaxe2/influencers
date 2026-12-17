import { z } from "zod";

export const ACCOUNT_TYPES = ["VIEWER", "CREATOR"] as const;
export const VIDEO_VISIBILITIES = ["PUBLIC", "UNLISTED", "PRIVATE"] as const;
export const VIDEO_STATUSES = [
  "UPLOADING",
  "UPLOADED",
  "PROCESSING",
  "READY",
  "REJECTED",
] as const;

export const DEFAULT_COUNTRY_CODE = "PK" as const;

/** Influence launches for Pakistan first; nearby markets stay available for diaspora creators. */
export const SUPPORTED_COUNTRIES = [
  { code: "PK", name: "Pakistan" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "CA", name: "Canada" },
  { code: "IN", name: "India" },
  { code: "AU", name: "Australia" },
  { code: "QA", name: "Qatar" },
  { code: "KW", name: "Kuwait" },
  { code: "OM", name: "Oman" },
  { code: "BH", name: "Bahrain" },
] as const;

export const registerSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(10).max(128),
  displayName: z.string().trim().min(2).max(60),
  countryCode: z
    .string()
    .trim()
    .regex(/^[A-Z]{2}$/)
    .transform((value) => value.toUpperCase())
    .default(DEFAULT_COUNTRY_CODE),
  accountType: z.enum(ACCOUNT_TYPES),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(128),
});

export const updateCreatorProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  handle: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, "Use lowercase letters, numbers, and underscores only"),
  bio: z.string().trim().max(500),
});

export const videoUploadSchema = z.object({
  title: z.string().trim().min(1).max(100),
  description: z.string().trim().max(5000).default(""),
  visibility: z.enum(VIDEO_VISIBILITIES).default("PUBLIC"),
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.enum(["video/mp4", "video/webm", "video/quicktime"]),
  sizeBytes: z.number().int().positive().max(5 * 1024 * 1024 * 1024),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateCreatorProfileInput = z.infer<typeof updateCreatorProfileSchema>;
export type VideoUploadInput = z.infer<typeof videoUploadSchema>;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type VideoVisibility = (typeof VIDEO_VISIBILITIES)[number];
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
  role: "VIEWER" | "CREATOR" | "ADMIN";
  countryCode: string;
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
}

export interface CreatorProfileDto {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  bio: string;
  payoutStatus: "UNVERIFIED" | "PENDING" | "VERIFIED";
  createdAt: string;
}

export interface VideoDto {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  status: VideoStatus;
  visibility: VideoVisibility;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuthDto {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

export interface UploadSessionDto {
  video: VideoDto;
  uploadUrl: string;
  method: "PUT";
  headers: Record<string, string>;
  expiresAt: string;
}

export interface CreatorAdSurfacesDto {
  enabled: boolean;
  creatorId: string | null;
  country: string;
  language: string;
}

export interface CreatorEarningsDto {
  enabled: boolean;
  currency: "USD" | "PKR" | null;
  from: string | null;
  to: string | null;
  impressions: number;
  clicks: number;
  earningsMicros: string;
  publisherShareBps: number | null;
  source: "axe" | "ledger" | "none";
  live: boolean;
  ledger: {
    impressions: number;
    clicks: number;
    earningsMicros: string;
    currency: "USD" | "PKR" | null;
  };
}
