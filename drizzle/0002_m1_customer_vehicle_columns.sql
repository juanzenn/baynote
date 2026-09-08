alter table "customers" add column "address" text;--> statement-breakpoint
alter table "vehicles" add column "nickname" text;--> statement-breakpoint
alter table "vehicles" add column "archived_via_customer" boolean default false not null;
