CREATE TYPE "public"."dashboard_widget_calculation_statuses" AS ENUM('idle', 'pending', 'running', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "public"."issue_report_statuses" AS ENUM('reproduced', 'notReproduced', 'unknown');--> statement-breakpoint
CREATE TYPE "public"."issue_severities" AS ENUM('blocker', 'critical', 'normal', 'minor', 'trivial');--> statement-breakpoint
CREATE TYPE "public"."test_entity_types" AS ENUM('beforeTest', 'test', 'afterTest');--> statement-breakpoint
CREATE TABLE "artifact_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attachment_storage_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"settings_schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attachment_storages" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"settings" jsonb NOT NULL,
	"max_upload_bytes" bigint NOT NULL,
	"enabled" boolean NOT NULL,
	"priority" integer NOT NULL,
	"skip_on_error" boolean NOT NULL,
	"updated_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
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
CREATE TABLE "code_languages" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"label" varchar(64) NOT NULL,
	"separators" json NOT NULL,
	"fallback_separators" json NOT NULL,
	"title_separator" varchar(16),
	"head_separator" varchar(16) NOT NULL,
	"path_separator" varchar(16) NOT NULL,
	"after_file_separator" varchar(16),
	"file_extensions" json NOT NULL,
	"method_rule" varchar(16) NOT NULL,
	"strip_calls" boolean NOT NULL,
	"strip_indexes" boolean NOT NULL,
	"parameter_style" varchar(16) NOT NULL,
	"pytest_markers" json NOT NULL,
	"null_literal" varchar(16) NOT NULL,
	"true_literal" varchar(16) NOT NULL,
	"false_literal" varchar(16) NOT NULL,
	"builtin" boolean DEFAULT false NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_widget_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"config_schema" jsonb NOT NULL,
	"data_schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_widgets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"dashboard_id" uuid NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"title" varchar(256) NOT NULL,
	"config" jsonb NOT NULL,
	"priority" integer NOT NULL,
	"layout_w" integer NOT NULL,
	"layout_h" integer NOT NULL,
	"disabled" boolean DEFAULT false NOT NULL,
	"calculation_status" "dashboard_widget_calculation_statuses" DEFAULT 'idle' NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"calculation_requested_timestamp" timestamp,
	"calculation_started_timestamp" timestamp,
	"calculated_timestamp" timestamp,
	"data" jsonb,
	"calculation_error" text
);
--> statement-breakpoint
CREATE TABLE "dashboards" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"variables" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "issues" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"url" varchar(2048) NOT NULL,
	"description" text,
	"severity" "issue_severities",
	"closed_timestamp" timestamp,
	"updated_timestamp" timestamp NOT NULL,
	"created_timestamp" timestamp NOT NULL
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
	"name" varchar(256) NOT NULL,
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
CREATE TABLE "test_artifact_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"artifact_id" uuid NOT NULL,
	"key" varchar(256) DEFAULT '' NOT NULL,
	"value" varchar(256) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_artifacts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"name" varchar(256) NOT NULL,
	"payload" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_attachments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"name" varchar(256) NOT NULL,
	"content_type" varchar(256) NOT NULL,
	"size_bytes" bigint NOT NULL,
	"storage_id" varchar(64) NOT NULL,
	"storage_key" varchar(512) NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_entities" (
	"launch_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"entity_type" "test_entity_types" NOT NULL,
	"name" varchar(256) NOT NULL,
	"parameters" json,
	"external_parameters" json,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"status_id" varchar,
	"test_case_id" uuid NOT NULL,
	"parameters_hash" uuid NOT NULL,
	"external_parameters_hash" uuid NOT NULL,
	"behavior" varchar(1024) DEFAULT '' NOT NULL,
	"language" varchar(32) DEFAULT '' NOT NULL,
	"code_ref" varchar(2048) DEFAULT '' NOT NULL,
	"code_ref_parent" varchar(2048) DEFAULT '' NOT NULL,
	"test_method" varchar(1024) DEFAULT '' NOT NULL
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
	"name" varchar(256) NOT NULL,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"is_successful" boolean,
	"thread" varchar(256),
	"process" varchar(256)
);
--> statement-breakpoint
CREATE TABLE "test_errors" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"step_id" uuid,
	"name" varchar(256) NOT NULL,
	"message" text NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_issues" (
	"id" uuid PRIMARY KEY NOT NULL,
	"issue_id" varchar(256) NOT NULL,
	"test_id" uuid NOT NULL,
	"status" "issue_report_statuses" NOT NULL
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
ALTER TABLE "attachment_storages" ADD CONSTRAINT "attachment_storages_type_id_attachment_storage_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."attachment_storage_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_providers" ADD CONSTRAINT "auth_providers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_dashboard_id_dashboards_id_fk" FOREIGN KEY ("dashboard_id") REFERENCES "public"."dashboards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_type_id_dashboard_widget_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dashboard_widget_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "launch_attributes" ADD CONSTRAINT "launch_attributes_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_artifact_attributes" ADD CONSTRAINT "test_artifact_attributes_artifact_id_test_artifacts_id_fk" FOREIGN KEY ("artifact_id") REFERENCES "public"."test_artifacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_artifacts" ADD CONSTRAINT "test_artifacts_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_artifacts" ADD CONSTRAINT "test_artifacts_type_id_artifact_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."artifact_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attachments" ADD CONSTRAINT "test_attachments_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attachments" ADD CONSTRAINT "test_attachments_storage_id_attachment_storages_id_fk" FOREIGN KEY ("storage_id") REFERENCES "public"."attachment_storages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entities" ADD CONSTRAINT "test_entities_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entities" ADD CONSTRAINT "test_entities_status_id_test_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "public"."test_statuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entity_attributes" ADD CONSTRAINT "test_entity_attributes_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_entity_steps" ADD CONSTRAINT "test_entity_steps_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_errors" ADD CONSTRAINT "test_errors_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_errors" ADD CONSTRAINT "test_errors_step_id_test_entity_steps_id_fk" FOREIGN KEY ("step_id") REFERENCES "public"."test_entity_steps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_issues" ADD CONSTRAINT "test_issues_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_issues" ADD CONSTRAINT "test_issues_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_statuses" ADD CONSTRAINT "test_statuses_group_id_test_status_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."test_status_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachment_storages_enabled_priority_idx" ON "attachment_storages" USING btree ("enabled","priority","id");--> statement-breakpoint
CREATE INDEX "dashboard_widgets_dashboard_id_idx" ON "dashboard_widgets" USING btree ("dashboard_id");--> statement-breakpoint
CREATE INDEX "dashboard_widgets_type_id_idx" ON "dashboard_widgets" USING btree ("type_id");--> statement-breakpoint
CREATE INDEX "launch_attributes_launch_id_idx" ON "launch_attributes" USING btree ("launch_id");--> statement-breakpoint
CREATE INDEX "launch_attributes_key_value_idx" ON "launch_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "launch_attributes_unique_idx" ON "launch_attributes" USING btree ("launch_id","key","value");--> statement-breakpoint
CREATE INDEX "test_artifact_attributes_artifact_id_idx" ON "test_artifact_attributes" USING btree ("artifact_id");--> statement-breakpoint
CREATE INDEX "test_artifact_attributes_key_value_idx" ON "test_artifact_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "test_artifact_attributes_unique_idx" ON "test_artifact_attributes" USING btree ("artifact_id","key","value");--> statement-breakpoint
CREATE INDEX "test_artifacts_test_id_idx" ON "test_artifacts" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_artifacts_type_id_created_timestamp_idx" ON "test_artifacts" USING btree ("type_id","created_timestamp");--> statement-breakpoint
CREATE INDEX "test_attachments_test_id_idx" ON "test_attachments" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_attachments_storage_id_idx" ON "test_attachments" USING btree ("storage_id");--> statement-breakpoint
CREATE INDEX "test_entities_launch_id_idx" ON "test_entities" USING btree ("launch_id");--> statement-breakpoint
CREATE INDEX "test_entities_behavior_idx" ON "test_entities" USING btree ("behavior");--> statement-breakpoint
CREATE INDEX "test_entities_code_ref_parent_idx" ON "test_entities" USING btree ("code_ref_parent");--> statement-breakpoint
CREATE INDEX "test_entity_attributes_test_id_idx" ON "test_entity_attributes" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_entity_attributes_key_value_idx" ON "test_entity_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "test_entity_attributes_unique_idx" ON "test_entity_attributes" USING btree ("test_id","key","value");--> statement-breakpoint
CREATE INDEX "test_entity_steps_test_id_idx" ON "test_entity_steps" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_errors_test_id_created_timestamp_idx" ON "test_errors" USING btree ("test_id","created_timestamp");--> statement-breakpoint
CREATE INDEX "test_errors_step_id_created_timestamp_idx" ON "test_errors" USING btree ("step_id","created_timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "test_issues_test_id_issue_id_idx" ON "test_issues" USING btree ("test_id","issue_id");--> statement-breakpoint
CREATE INDEX "test_issues_issue_id_status_idx" ON "test_issues" USING btree ("issue_id","status");--> statement-breakpoint
CREATE INDEX "test_issues_test_id_idx" ON "test_issues" USING btree ("test_id");