alter table "customers" add column if not exists "address" text;--> statement-breakpoint
alter table "vehicles" add column if not exists "nickname" text;--> statement-breakpoint
alter table "vehicles" add column if not exists "archived_via_customer" boolean default false not null;
