import { z } from "zod";
import {
  DIFFICULTIES,
  RIDE_MODES,
  RIDE_TYPES,
  ROUTE_LENGTHS,
  SCENERY_PREFERENCES,
  TERRAIN_PREFERENCES,
} from "./constants";
import { TRACK_LIMITS } from "./recording";

export const rideTypeSchema = z.enum(RIDE_TYPES);
export const routeLengthSchema = z.enum(ROUTE_LENGTHS);
export const terrainPreferenceSchema = z.enum(TERRAIN_PREFERENCES);
export const sceneryPreferenceSchema = z.enum(SCENERY_PREFERENCES);
export const difficultySchema = z.enum(DIFFICULTIES);
export const rideModeSchema = z.enum(RIDE_MODES);
export const routeTypeSchema = rideTypeSchema;

export const isoDateTimeSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "无效的时间格式",
  });

export const latLngSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const registerInputSchema = z.object({
  email: z.string().trim().email("请输入有效的邮箱").max(320),
  password: z.string().min(8, "密码至少 8 位").max(128),
  displayName: z.string().trim().min(1, "请输入昵称").max(50),
});

export const loginInputSchema = z.object({
  email: z.string().trim().email("请输入有效的邮箱").max(320),
  password: z.string().min(1).max(128),
});

export const preferencesSaveInputSchema = z.object({
  rideType: rideTypeSchema,
  routeLength: routeLengthSchema,
  terrainPreference: terrainPreferenceSchema,
  sceneryPreference: sceneryPreferenceSchema,
});

export const routeListInputSchema = z.object({
  search: z.string().trim().max(100).optional(),
  difficulty: difficultySchema.optional(),
  routeType: routeTypeSchema.optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export const routeIdInputSchema = z.object({
  id: z.number().int().positive(),
});

export const recommendInputSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  limit: z.number().int().min(1).max(10).default(5),
});

export const trackSampleSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  recordedAt: z.number().int().positive(),
  altitudeM: z.number().nullable().optional(),
  accuracyM: z.number().nonnegative().nullable().optional(),
  speedMps: z.number().nonnegative().nullable().optional(),
  segment: z.number().int().min(0).max(10_000).optional(),
});

export const rideSaveInputSchema = z
  .object({
    clientId: z.string().uuid(),
    routeId: z.number().int().positive().nullable().optional(),
    mode: rideModeSchema,
    startedAt: isoDateTimeSchema,
    endedAt: isoDateTimeSchema,
    pausedTimeSec: z.number().int().min(0).max(86_400).default(0),
    samples: z
      .array(trackSampleSchema)
      .min(1, "轨迹不能为空")
      .max(TRACK_LIMITS.maxSamples),
  })
  .superRefine((value, ctx) => {
    if (
      Date.parse(value.endedAt) <
      Date.parse(value.startedAt)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endedAt"],
        message: "结束时间不能早于开始时间",
      });
    }
  });

export const rideIdInputSchema = z.object({
  id: z.string().uuid(),
});

export const rideListInputSchema = z.object({
  limit: z.number().int().min(1).max(100).default(50),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type PreferencesSaveInput = z.infer<typeof preferencesSaveInputSchema>;
export type RouteListInput = z.infer<typeof routeListInputSchema>;
export type RecommendInput = z.infer<typeof recommendInputSchema>;
export type TrackSampleInput = z.infer<typeof trackSampleSchema>;
export type RideSaveInput = z.infer<typeof rideSaveInputSchema>;
export type RideListInput = z.infer<typeof rideListInputSchema>;
