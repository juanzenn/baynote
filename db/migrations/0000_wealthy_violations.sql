CREATE TYPE "public"."entity_status" AS ENUM('active', 'archived');--> statement-breakpoint
CREATE TYPE "public"."fuel_type" AS ENUM('gasoline', 'diesel', 'hybrid', 'electric', 'other');--> statement-breakpoint
CREATE TYPE "public"."photo_type" AS ENUM('before', 'during', 'after', 'general');--> statement-breakpoint
CREATE TYPE "public"."preferred_contact" AS ENUM('phone', 'email', 'either');--> statement-breakpoint
CREATE TYPE "public"."record_status" AS ENUM('draft', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."transmission" AS ENUM('manual', 'automatic', 'other');--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"email" text,
	"preferred_contact" "preferred_contact" DEFAULT 'either' NOT NULL,
	"notes" text,
	"status" "entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_name_not_blank" CHECK (btrim("customers"."name") <> ''),
	CONSTRAINT "customers_phone_or_email" CHECK (btrim(coalesce("customers"."phone", '')) <> '' or btrim(coalesce("customers"."email", '')) <> '')
);
--> statement-breakpoint
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "labor_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"maintenance_record_id" uuid NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"hourly_rate_cents" integer NOT NULL,
	"notes" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "labor_description_not_blank" CHECK (btrim("labor_entries"."description") <> ''),
	CONSTRAINT "labor_duration_positive" CHECK ("labor_entries"."duration_minutes" > 0),
	CONSTRAINT "labor_rate_non_negative" CHECK ("labor_entries"."hourly_rate_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "labor_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "maintenance_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"date" date NOT NULL,
	"km" integer NOT NULL,
	"status" "record_status" DEFAULT 'draft' NOT NULL,
	"owner_notes" text,
	"next_service_date" date,
	"next_service_km" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "maintenance_title_not_blank" CHECK (btrim("maintenance_records"."title") <> ''),
	CONSTRAINT "maintenance_description_not_blank" CHECK (btrim("maintenance_records"."description") <> ''),
	CONSTRAINT "maintenance_km_non_negative" CHECK ("maintenance_records"."km" >= 0),
	CONSTRAINT "maintenance_next_service_km_non_negative" CHECK ("maintenance_records"."next_service_km" is null or "maintenance_records"."next_service_km" >= 0)
);
--> statement-breakpoint
ALTER TABLE "maintenance_records" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "parts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"maintenance_record_id" uuid NOT NULL,
	"name" text NOT NULL,
	"part_number" text,
	"brand" text,
	"quantity" numeric(12, 3) NOT NULL,
	"unit_cost_cents" integer NOT NULL,
	"notes" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parts_name_not_blank" CHECK (btrim("parts"."name") <> ''),
	CONSTRAINT "parts_quantity_positive" CHECK ("parts"."quantity" > 0),
	CONSTRAINT "parts_unit_cost_non_negative" CHECK ("parts"."unit_cost_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "parts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"maintenance_record_id" uuid NOT NULL,
	"storage_path" text NOT NULL,
	"photo_type" "photo_type" DEFAULT 'general' NOT NULL,
	"caption" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "photos_storage_path_not_blank" CHECK (btrim("photos"."storage_path") <> '')
);
--> statement-breakpoint
ALTER TABLE "photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workshop_name" text,
	"parts_markup_bps" integer DEFAULT 0 NOT NULL,
	"default_labor_rate_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profiles_markup_non_negative" CHECK ("profiles"."parts_markup_bps" >= 0),
	CONSTRAINT "profiles_labor_non_negative" CHECK ("profiles"."default_labor_rate_cents" >= 0)
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"current_km" integer NOT NULL,
	"registration" text,
	"vin" text,
	"color" text,
	"fuel_type" "fuel_type",
	"transmission" "transmission",
	"notes" text,
	"cover_image_path" text,
	"status" "entity_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicles_year_range" CHECK ("vehicles"."year" >= 1950 and "vehicles"."year" <= 2100),
	CONSTRAINT "vehicles_km_non_negative" CHECK ("vehicles"."current_km" >= 0),
	CONSTRAINT "vehicles_make_not_blank" CHECK (btrim("vehicles"."make") <> ''),
	CONSTRAINT "vehicles_model_not_blank" CHECK (btrim("vehicles"."model") <> '')
);
--> statement-breakpoint
ALTER TABLE "vehicles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labor_entries" ADD CONSTRAINT "labor_entries_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labor_entries" ADD CONSTRAINT "labor_entries_maintenance_record_id_maintenance_records_id_fk" FOREIGN KEY ("maintenance_record_id") REFERENCES "public"."maintenance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_records" ADD CONSTRAINT "maintenance_records_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parts" ADD CONSTRAINT "parts_maintenance_record_id_maintenance_records_id_fk" FOREIGN KEY ("maintenance_record_id") REFERENCES "public"."maintenance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photos" ADD CONSTRAINT "photos_maintenance_record_id_maintenance_records_id_fk" FOREIGN KEY ("maintenance_record_id") REFERENCES "public"."maintenance_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customers_user_id_idx" ON "customers" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "labor_entries_user_id_idx" ON "labor_entries" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "labor_entries_record_id_idx" ON "labor_entries" USING btree ("maintenance_record_id");--> statement-breakpoint
CREATE INDEX "maintenance_records_user_id_idx" ON "maintenance_records" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "maintenance_records_vehicle_id_idx" ON "maintenance_records" USING btree ("vehicle_id");--> statement-breakpoint
CREATE INDEX "parts_user_id_idx" ON "parts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "parts_record_id_idx" ON "parts" USING btree ("maintenance_record_id");--> statement-breakpoint
CREATE INDEX "photos_user_id_idx" ON "photos" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "photos_record_id_idx" ON "photos" USING btree ("maintenance_record_id");--> statement-breakpoint
CREATE INDEX "vehicles_user_id_idx" ON "vehicles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "vehicles_customer_id_idx" ON "vehicles" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_registration_per_user" ON "vehicles" USING btree ("user_id","registration") WHERE "vehicles"."registration" is not null and btrim("vehicles"."registration") <> '';--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_vin_per_user" ON "vehicles" USING btree ("user_id","vin") WHERE "vehicles"."vin" is not null and btrim("vehicles"."vin") <> '';