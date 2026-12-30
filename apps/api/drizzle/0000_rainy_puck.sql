CREATE TYPE "public"."difficulty" AS ENUM('easy', 'medium', 'hard');--> statement-breakpoint
CREATE TYPE "public"."ride_mode" AS ENUM('free', 'route');--> statement-breakpoint
CREATE TYPE "public"."ride_status" AS ENUM('completed', 'ongoing', 'paused');--> statement-breakpoint
CREATE TYPE "public"."ride_type" AS ENUM('leisure', 'training', 'scenic', 'urban');--> statement-breakpoint
CREATE TYPE "public"."route_length" AS ENUM('short', 'medium', 'long');--> statement-breakpoint
CREATE TYPE "public"."scenery_preference" AS ENUM('urban', 'nature', 'cultural');--> statement-breakpoint
CREATE TYPE "public"."terrain_preference" AS ENUM('flat', 'mixed', 'hilly');--> statement-breakpoint
CREATE TABLE "ride_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"client_id" uuid NOT NULL,
	"route_id" integer,
	"mode" "ride_mode" NOT NULL,
	"status" "ride_status" DEFAULT 'completed' NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"distance_m" double precision DEFAULT 0 NOT NULL,
	"elapsed_time_sec" integer DEFAULT 0 NOT NULL,
	"active_time_sec" integer DEFAULT 0 NOT NULL,
	"avg_speed_mps" double precision DEFAULT 0 NOT NULL,
	"max_speed_mps" double precision DEFAULT 0 NOT NULL,
	"elevation_gain_m" double precision DEFAULT 0 NOT NULL,
	"calories" integer DEFAULT 0 NOT NULL,
	"sample_count" integer DEFAULT 0 NOT NULL,
	"track" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "routes" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"route_type" "ride_type" NOT NULL,
	"difficulty" "difficulty" NOT NULL,
	"region" text NOT NULL,
	"distance_m" double precision NOT NULL,
	"estimated_duration_min" integer NOT NULL,
	"elevation_gain_m" double precision NOT NULL,
	"scenery_rating" double precision NOT NULL,
	"is_popular" boolean DEFAULT false NOT NULL,
	"tags" text[] NOT NULL,
	"scenery" "scenery_preference"[] NOT NULL,
	"start_name" text NOT NULL,
	"end_name" text NOT NULL,
	"start_lat" double precision NOT NULL,
	"start_lng" double precision NOT NULL,
	"end_lat" double precision NOT NULL,
	"end_lng" double precision NOT NULL,
	"waypoints" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"path" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"elevation_profile" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"data_source" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"ride_type" "ride_type",
	"route_length" "route_length",
	"terrain_preference" "terrain_preference",
	"scenery_preference" "scenery_preference",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ride_records" ADD CONSTRAINT "ride_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ride_records" ADD CONSTRAINT "ride_records_route_id_routes_id_fk" FOREIGN KEY ("route_id") REFERENCES "public"."routes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ride_records_user_client_unique" ON "ride_records" USING btree ("user_id","client_id");--> statement-breakpoint
CREATE INDEX "ride_records_user_started_idx" ON "ride_records" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "ride_records_route_id_idx" ON "ride_records" USING btree ("route_id");--> statement-breakpoint
CREATE UNIQUE INDEX "routes_slug_unique" ON "routes" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "routes_region_idx" ON "routes" USING btree ("region");--> statement-breakpoint
CREATE INDEX "routes_route_type_idx" ON "routes" USING btree ("route_type");--> statement-breakpoint
CREATE INDEX "routes_difficulty_idx" ON "routes" USING btree ("difficulty");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_unique" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_user_id_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_at_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_unique" ON "users" USING btree ("email");