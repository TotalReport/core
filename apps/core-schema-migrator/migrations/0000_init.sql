CREATE TYPE "public"."test_entity_types" AS ENUM('beforeTest', 'test', 'afterTest');--> statement-breakpoint
CREATE TABLE "auth_providers" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"provider" varchar(64) NOT NULL,
	"provider_id" varchar(256) NOT NULL,
	"profile" json,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "launch_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"launch_id" uuid NOT NULL,
	"key" varchar(256) DEFAULT '' NOT NULL,
	"value" varchar(256) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "launches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"arguments" text,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"token_hash" varchar(256) NOT NULL,
	"expires_timestamp" timestamp,
	"created_timestamp" timestamp NOT NULL,
	"last_used_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "test_entities" (
	"launch_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"entity_type" "test_entity_types" NOT NULL,
	"title" varchar(256) NOT NULL,
	"arguments" json,
	"external_arguments" json,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"status_id" varchar,
	"title_hash" uuid NOT NULL,
	"arguments_hash" uuid NOT NULL,
	"external_arguments_hash" uuid NOT NULL,
	"business_path" varchar(1024) DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_entity_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"key" varchar(256) DEFAULT '' NOT NULL,
	"value" varchar(256) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_entity_steps" (
	"test_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"is_successful" boolean,
	"error_message" text,
	"thread" varchar(256),
	"process" varchar(256)
);
--> statement-breakpoint
CREATE TABLE "test_status_groups" (
	"id" varchar(4) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"color" varchar(7) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_statuses" (
	"id" varchar(4) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"group_id" varchar NOT NULL,
	"color" varchar(7) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"email" varchar(256) NOT NULL,
	"password_hash" varchar(256),
	"name" varchar(256),
	"is_active" boolean NOT NULL,
	"is_email_verified" boolean NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp
);
--> statement-breakpoint
ALTER TABLE "auth_providers" ADD CONSTRAINT "auth_providers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "launch_attributes" ADD CONSTRAINT "launch_attributes_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entities" ADD CONSTRAINT "test_entities_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entities" ADD CONSTRAINT "test_entities_status_id_test_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "public"."test_statuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entity_attributes" ADD CONSTRAINT "test_entity_attributes_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entity_steps" ADD CONSTRAINT "test_entity_steps_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_statuses" ADD CONSTRAINT "test_statuses_group_id_test_status_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."test_status_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "launch_attributes_launch_id_idx" ON "launch_attributes" USING btree ("launch_id");--> statement-breakpoint
CREATE INDEX "launch_attributes_key_value_idx" ON "launch_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "launch_attributes_unique_idx" ON "launch_attributes" USING btree ("launch_id","key","value");--> statement-breakpoint
CREATE INDEX "test_entities_launch_id_idx" ON "test_entities" USING btree ("launch_id");--> statement-breakpoint
CREATE INDEX "test_entities_business_path_idx" ON "test_entities" USING btree ("business_path");--> statement-breakpoint
CREATE INDEX "test_entity_attributes_test_id_idx" ON "test_entity_attributes" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_entity_attributes_key_value_idx" ON "test_entity_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "test_entity_attributes_unique_idx" ON "test_entity_attributes" USING btree ("test_id","key","value");--> statement-breakpoint
CREATE INDEX "test_entity_steps_test_id_idx" ON "test_entity_steps" USING btree ("test_id");