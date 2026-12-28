CREATE SCHEMA "core";
--> statement-breakpoint
CREATE SCHEMA "report";
--> statement-breakpoint
CREATE TYPE "core"."dashboard_widget_calculation_statuses" AS ENUM('idle', 'pending', 'running', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "core"."issue_report_statuses" AS ENUM('reproduced', 'notReproduced', 'unknown');--> statement-breakpoint
CREATE TYPE "core"."issue_severities" AS ENUM('blocker', 'critical', 'normal', 'minor', 'trivial');--> statement-breakpoint
CREATE TYPE "core"."plugin_sources" AS ENUM('default', 'uploaded');--> statement-breakpoint
CREATE TYPE "core"."plugin_states" AS ENUM('installing', 'upgrading', 'installed', 'failed', 'uninstalling', 'uninstalled');--> statement-breakpoint
CREATE TYPE "core"."saved_filter_types" AS ENUM('tests', 'launches', 'issues');--> statement-breakpoint
CREATE TYPE "core"."test_entity_types" AS ENUM('beforeTest', 'test', 'afterTest');--> statement-breakpoint
CREATE TYPE "core"."user_types" AS ENUM('user', 'plugin', 'service_account');--> statement-breakpoint
CREATE TABLE "core"."artifact_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."attachment_storage_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"settings_schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."attachment_storages" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"settings" jsonb NOT NULL,
	"max_upload_bytes" bigint NOT NULL,
	"enabled" boolean NOT NULL,
	"priority" integer NOT NULL,
	"skip_on_error" boolean NOT NULL,
	"updated_timestamp" timestamp NOT NULL,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint,
	"updated_by_user_id" bigint
);
--> statement-breakpoint
CREATE TABLE "core"."attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"key" varchar(256) DEFAULT '' NOT NULL,
	"value" varchar(256) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."auth_providers" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"provider" varchar(64) NOT NULL,
	"provider_id" varchar(256) NOT NULL,
	"profile" json,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "core"."code_languages" (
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
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint
);
--> statement-breakpoint
CREATE TABLE "core"."dashboard_widget_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"plugin_id" varchar(48),
	"title" varchar(256) NOT NULL,
	"config_schema" jsonb NOT NULL,
	"data_schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."dashboard_widgets" (
	"id" uuid PRIMARY KEY NOT NULL,
	"dashboard_id" uuid NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"title" varchar(256) NOT NULL,
	"config" jsonb NOT NULL,
	"priority" integer NOT NULL,
	"layout_w" integer NOT NULL,
	"layout_h" integer NOT NULL,
	"disabled" boolean DEFAULT false NOT NULL,
	"calculation_status" "core"."dashboard_widget_calculation_statuses" DEFAULT 'idle' NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"calculation_requested_timestamp" timestamp,
	"calculation_started_timestamp" timestamp,
	"calculated_timestamp" timestamp,
	"data" jsonb,
	"calculation_error" text,
	"calculation_id" uuid,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."dashboards" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"variables" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_by_user_id" bigint
);
--> statement-breakpoint
CREATE TABLE "core"."issues" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"url" varchar(2048) NOT NULL,
	"description" text,
	"severity" "core"."issue_severities",
	"closed_timestamp" timestamp,
	"updated_timestamp" timestamp NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."launch_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"launch_id" uuid NOT NULL,
	"attribute_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."launches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"arguments" text,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."plugin_archives" (
	"plugin_id" varchar(48) NOT NULL,
	"version" varchar(64) NOT NULL,
	"archive" "bytea" NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	CONSTRAINT "plugin_archives_plugin_id_version_pk" PRIMARY KEY("plugin_id","version")
);
--> statement-breakpoint
CREATE TABLE "core"."plugins" (
	"id" varchar(48) PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"version" varchar(64) NOT NULL,
	"api_version" integer NOT NULL,
	"description" text,
	"source" "core"."plugin_sources" NOT NULL,
	"state" "core"."plugin_states" NOT NULL,
	"error" text,
	"target_version" varchar(64),
	"has_ui" boolean DEFAULT false NOT NULL,
	"installed_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp NOT NULL,
	"job_requested_timestamp" timestamp,
	"user_id" bigint,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint,
	"updated_by_user_id" bigint
);
--> statement-breakpoint
CREATE TABLE "core"."saved_filters" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"type" "core"."saved_filter_types" DEFAULT 'tests' NOT NULL,
	"filter" jsonb NOT NULL,
	"widget_id" uuid,
	"calculation_id" uuid,
	"is_published" boolean DEFAULT false NOT NULL,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" bigint NOT NULL,
	"token_hash" varchar(256) NOT NULL,
	"expires_timestamp" timestamp,
	"created_timestamp" timestamp NOT NULL,
	"last_used_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "core"."test_artifact_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"artifact_id" uuid NOT NULL,
	"attribute_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_artifacts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"type_id" varchar(32) NOT NULL,
	"name" varchar(256) NOT NULL,
	"payload" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_attachments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"name" varchar(256) NOT NULL,
	"content_type" varchar(256) NOT NULL,
	"size_bytes" bigint NOT NULL,
	"storage_id" varchar(64) NOT NULL,
	"storage_key" varchar(512) NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_entities" (
	"launch_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"entity_type" "core"."test_entity_types" NOT NULL,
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
	"test_method" varchar(1024) DEFAULT '' NOT NULL,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_entity_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"attribute_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_entity_steps" (
	"test_id" uuid NOT NULL,
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"started_timestamp" timestamp NOT NULL,
	"finished_timestamp" timestamp,
	"is_successful" boolean,
	"thread" varchar(256),
	"process" varchar(256),
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_errors" (
	"id" uuid PRIMARY KEY NOT NULL,
	"test_id" uuid NOT NULL,
	"step_id" uuid,
	"name" varchar(256) NOT NULL,
	"message" text NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_issues" (
	"id" uuid PRIMARY KEY NOT NULL,
	"issue_id" varchar(256) NOT NULL,
	"test_id" uuid NOT NULL,
	"status" "core"."issue_report_statuses" NOT NULL,
	"created_timestamp" timestamp DEFAULT now() NOT NULL,
	"created_by_user_id" bigint NOT NULL,
	"updated_timestamp" timestamp DEFAULT now() NOT NULL,
	"updated_by_user_id" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_status_groups" (
	"id" varchar(4) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"color" varchar(7) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."test_statuses" (
	"id" varchar(4) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"group_id" varchar NOT NULL,
	"color" varchar(7) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."users" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"type" "core"."user_types" DEFAULT 'user' NOT NULL,
	"email" varchar(256),
	"password_hash" varchar(256),
	"name" varchar(256),
	"plugin_id" varchar(48),
	"is_active" boolean NOT NULL,
	"is_email_verified" boolean NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp,
	CONSTRAINT "users_type_fields_chk" CHECK ((
        ("core"."users"."type" = 'user' AND "core"."users"."email" IS NOT NULL AND "core"."users"."plugin_id" IS NULL)
        OR ("core"."users"."type" = 'plugin' AND "core"."users"."email" IS NULL AND "core"."users"."plugin_id" IS NOT NULL)
        OR ("core"."users"."type" = 'service_account' AND "core"."users"."email" IS NULL AND "core"."users"."plugin_id" IS NULL)
      ))
);
--> statement-breakpoint
ALTER TABLE "core"."artifact_types" ADD CONSTRAINT "artifact_types_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."artifact_types" ADD CONSTRAINT "artifact_types_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."attachment_storages" ADD CONSTRAINT "attachment_storages_type_id_attachment_storage_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "core"."attachment_storage_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."attachment_storages" ADD CONSTRAINT "attachment_storages_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."attachment_storages" ADD CONSTRAINT "attachment_storages_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."auth_providers" ADD CONSTRAINT "auth_providers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."code_languages" ADD CONSTRAINT "code_languages_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."code_languages" ADD CONSTRAINT "code_languages_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboard_widget_types" ADD CONSTRAINT "dashboard_widget_types_plugin_id_plugins_id_fk" FOREIGN KEY ("plugin_id") REFERENCES "core"."plugins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_dashboard_id_dashboards_id_fk" FOREIGN KEY ("dashboard_id") REFERENCES "core"."dashboards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_type_id_dashboard_widget_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "core"."dashboard_widget_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboard_widgets" ADD CONSTRAINT "dashboard_widgets_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboards" ADD CONSTRAINT "dashboards_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."dashboards" ADD CONSTRAINT "dashboards_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."issues" ADD CONSTRAINT "issues_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."issues" ADD CONSTRAINT "issues_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."launch_attributes" ADD CONSTRAINT "launch_attributes_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "core"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."launch_attributes" ADD CONSTRAINT "launch_attributes_attribute_id_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "core"."attributes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."launches" ADD CONSTRAINT "launches_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."launches" ADD CONSTRAINT "launches_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."plugin_archives" ADD CONSTRAINT "plugin_archives_plugin_id_plugins_id_fk" FOREIGN KEY ("plugin_id") REFERENCES "core"."plugins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."plugins" ADD CONSTRAINT "plugins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."plugins" ADD CONSTRAINT "plugins_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."plugins" ADD CONSTRAINT "plugins_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."saved_filters" ADD CONSTRAINT "saved_filters_widget_id_dashboard_widgets_id_fk" FOREIGN KEY ("widget_id") REFERENCES "core"."dashboard_widgets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."saved_filters" ADD CONSTRAINT "saved_filters_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."saved_filters" ADD CONSTRAINT "saved_filters_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifact_attributes" ADD CONSTRAINT "test_artifact_attributes_artifact_id_test_artifacts_id_fk" FOREIGN KEY ("artifact_id") REFERENCES "core"."test_artifacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifact_attributes" ADD CONSTRAINT "test_artifact_attributes_attribute_id_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "core"."attributes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifacts" ADD CONSTRAINT "test_artifacts_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifacts" ADD CONSTRAINT "test_artifacts_type_id_artifact_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "core"."artifact_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifacts" ADD CONSTRAINT "test_artifacts_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_artifacts" ADD CONSTRAINT "test_artifacts_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_attachments" ADD CONSTRAINT "test_attachments_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_attachments" ADD CONSTRAINT "test_attachments_storage_id_attachment_storages_id_fk" FOREIGN KEY ("storage_id") REFERENCES "core"."attachment_storages"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_attachments" ADD CONSTRAINT "test_attachments_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_attachments" ADD CONSTRAINT "test_attachments_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entities" ADD CONSTRAINT "test_entities_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "core"."launches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entities" ADD CONSTRAINT "test_entities_status_id_test_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "core"."test_statuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entities" ADD CONSTRAINT "test_entities_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entities" ADD CONSTRAINT "test_entities_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entity_attributes" ADD CONSTRAINT "test_entity_attributes_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entity_attributes" ADD CONSTRAINT "test_entity_attributes_attribute_id_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "core"."attributes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entity_steps" ADD CONSTRAINT "test_entity_steps_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entity_steps" ADD CONSTRAINT "test_entity_steps_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_entity_steps" ADD CONSTRAINT "test_entity_steps_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_errors" ADD CONSTRAINT "test_errors_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_errors" ADD CONSTRAINT "test_errors_step_id_test_entity_steps_id_fk" FOREIGN KEY ("step_id") REFERENCES "core"."test_entity_steps"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_errors" ADD CONSTRAINT "test_errors_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_errors" ADD CONSTRAINT "test_errors_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_issues" ADD CONSTRAINT "test_issues_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "core"."issues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_issues" ADD CONSTRAINT "test_issues_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "core"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_issues" ADD CONSTRAINT "test_issues_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_issues" ADD CONSTRAINT "test_issues_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "core"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "core"."test_statuses" ADD CONSTRAINT "test_statuses_group_id_test_status_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "core"."test_status_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachment_storages_enabled_priority_idx" ON "core"."attachment_storages" USING btree ("enabled","priority","id");--> statement-breakpoint
CREATE UNIQUE INDEX "attributes_key_value_idx" ON "core"."attributes" USING btree ("key","value");--> statement-breakpoint
CREATE INDEX "attributes_lower_key_idx" ON "core"."attributes" USING btree (lower("key"));--> statement-breakpoint
CREATE INDEX "attributes_key_lower_value_idx" ON "core"."attributes" USING btree ("key",lower("value"));--> statement-breakpoint
CREATE INDEX "dashboard_widgets_dashboard_id_idx" ON "core"."dashboard_widgets" USING btree ("dashboard_id");--> statement-breakpoint
CREATE INDEX "dashboard_widgets_type_id_idx" ON "core"."dashboard_widgets" USING btree ("type_id");--> statement-breakpoint
CREATE INDEX "dashboard_widgets_calculation_status_idx" ON "core"."dashboard_widgets" USING btree ("calculation_status","calculation_requested_timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "launch_attributes_unique_idx" ON "core"."launch_attributes" USING btree ("launch_id","attribute_id");--> statement-breakpoint
CREATE INDEX "launch_attributes_attribute_id_idx" ON "core"."launch_attributes" USING btree ("attribute_id");--> statement-breakpoint
CREATE INDEX "saved_filters_widget_id_idx" ON "core"."saved_filters" USING btree ("widget_id");--> statement-breakpoint
CREATE INDEX "saved_filters_created_by_user_id_idx" ON "core"."saved_filters" USING btree ("created_by_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "test_artifact_attributes_unique_idx" ON "core"."test_artifact_attributes" USING btree ("artifact_id","attribute_id");--> statement-breakpoint
CREATE INDEX "test_artifact_attributes_attribute_id_idx" ON "core"."test_artifact_attributes" USING btree ("attribute_id");--> statement-breakpoint
CREATE INDEX "test_artifacts_test_id_idx" ON "core"."test_artifacts" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_artifacts_type_id_created_timestamp_idx" ON "core"."test_artifacts" USING btree ("type_id","created_timestamp");--> statement-breakpoint
CREATE INDEX "test_attachments_test_id_idx" ON "core"."test_attachments" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_attachments_storage_id_idx" ON "core"."test_attachments" USING btree ("storage_id");--> statement-breakpoint
CREATE INDEX "test_entities_launch_id_idx" ON "core"."test_entities" USING btree ("launch_id");--> statement-breakpoint
CREATE INDEX "test_entities_behavior_idx" ON "core"."test_entities" USING btree ("behavior");--> statement-breakpoint
CREATE INDEX "test_entities_code_ref_parent_idx" ON "core"."test_entities" USING btree ("code_ref_parent");--> statement-breakpoint
CREATE UNIQUE INDEX "test_entity_attributes_unique_idx" ON "core"."test_entity_attributes" USING btree ("test_id","attribute_id");--> statement-breakpoint
CREATE INDEX "test_entity_attributes_attribute_id_idx" ON "core"."test_entity_attributes" USING btree ("attribute_id");--> statement-breakpoint
CREATE INDEX "test_entity_steps_test_id_idx" ON "core"."test_entity_steps" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_errors_test_id_created_timestamp_idx" ON "core"."test_errors" USING btree ("test_id","created_timestamp");--> statement-breakpoint
CREATE INDEX "test_errors_step_id_created_timestamp_idx" ON "core"."test_errors" USING btree ("step_id","created_timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "test_issues_test_id_issue_id_idx" ON "core"."test_issues" USING btree ("test_id","issue_id");--> statement-breakpoint
CREATE INDEX "test_issues_issue_id_status_idx" ON "core"."test_issues" USING btree ("issue_id","status");--> statement-breakpoint
CREATE INDEX "test_issues_test_id_idx" ON "core"."test_issues" USING btree ("test_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "core"."users" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "users_plugin_id_idx" ON "core"."users" USING btree ("plugin_id");--> statement-breakpoint
CREATE VIEW "report"."artifact_types" AS (select "id", "title", "schema", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."artifact_types");--> statement-breakpoint
CREATE VIEW "report"."attachment_storage_types" AS (select "id", "title", "settings_schema", "created_timestamp" from "core"."attachment_storage_types");--> statement-breakpoint
CREATE VIEW "report"."attachment_storages" AS (select "id", "type_id", "max_upload_bytes", "enabled", "priority", "skip_on_error", "updated_timestamp", "created_timestamp", "created_by_user_id", "updated_by_user_id" from "core"."attachment_storages");--> statement-breakpoint
CREATE VIEW "report"."attributes" AS (select "id", "key", "value" from "core"."attributes");--> statement-breakpoint
CREATE VIEW "report"."code_languages" AS (select "id", "label", "separators", "fallback_separators", "title_separator", "head_separator", "path_separator", "after_file_separator", "file_extensions", "method_rule", "strip_calls", "strip_indexes", "parameter_style", "pytest_markers", "null_literal", "true_literal", "false_literal", "builtin", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."code_languages");--> statement-breakpoint
CREATE VIEW "report"."dashboard_widget_types" AS (select "id", "plugin_id", "title", "config_schema", "data_schema", "created_timestamp" from "core"."dashboard_widget_types");--> statement-breakpoint
CREATE VIEW "report"."dashboard_widgets" AS (select "id", "dashboard_id", "type_id", "title", "config", "priority", "layout_w", "layout_h", "disabled", "calculation_status"::text as "calculation_status", "created_timestamp", "calculation_requested_timestamp", "calculation_started_timestamp", "calculated_timestamp", "data", "calculation_error", "calculation_id", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."dashboard_widgets");--> statement-breakpoint
CREATE VIEW "report"."dashboards" AS (select "id", "title", "variables", "created_timestamp", "updated_timestamp", "created_by_user_id", "updated_by_user_id" from "core"."dashboards");--> statement-breakpoint
CREATE VIEW "report"."issues" AS (select "id", "name", "url", "description", "severity"::text as "severity", "closed_timestamp", "updated_timestamp", "created_timestamp", "created_by_user_id", "updated_by_user_id" from "core"."issues");--> statement-breakpoint
CREATE VIEW "report"."launch_attributes" AS (select "id", "launch_id", "attribute_id" from "core"."launch_attributes");--> statement-breakpoint
CREATE VIEW "report"."launches" AS (select "id", "name", "arguments", "started_timestamp", "finished_timestamp", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."launches");--> statement-breakpoint
CREATE VIEW "report"."plugins" AS (select "id", "name", "version", "api_version", "description", "source"::text as "source", "state"::text as "state", "error", "target_version", "has_ui", "installed_timestamp", "updated_timestamp", "job_requested_timestamp", "user_id", "created_timestamp", "created_by_user_id", "updated_by_user_id" from "core"."plugins");--> statement-breakpoint
CREATE VIEW "report"."saved_filters" AS (select "id", "name", "type"::text as "type", "filter", "widget_id", "calculation_id", "is_published", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."saved_filters");--> statement-breakpoint
CREATE VIEW "report"."test_artifact_attributes" AS (select "id", "artifact_id", "attribute_id" from "core"."test_artifact_attributes");--> statement-breakpoint
CREATE VIEW "report"."test_artifacts" AS (select "id", "test_id", "type_id", "name", "payload", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_artifacts");--> statement-breakpoint
CREATE VIEW "report"."test_attachments" AS (select "id", "test_id", "name", "content_type", "size_bytes", "storage_id", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_attachments");--> statement-breakpoint
CREATE VIEW "report"."test_entities" AS (select "launch_id", "id", "entity_type"::text as "entity_type", "name", "parameters", "external_parameters", "started_timestamp", "finished_timestamp", "status_id", "test_case_id", "parameters_hash", "external_parameters_hash", "behavior", "language", "code_ref", "code_ref_parent", "test_method", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_entities");--> statement-breakpoint
CREATE VIEW "report"."test_entity_attributes" AS (select "id", "test_id", "attribute_id" from "core"."test_entity_attributes");--> statement-breakpoint
CREATE VIEW "report"."test_entity_steps" AS (select "test_id", "id", "name", "started_timestamp", "finished_timestamp", "is_successful", "thread", "process", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_entity_steps");--> statement-breakpoint
CREATE VIEW "report"."test_errors" AS (select "id", "test_id", "step_id", "name", "message", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_errors");--> statement-breakpoint
CREATE VIEW "report"."test_issues" AS (select "id", "issue_id", "test_id", "status"::text as "status", "created_timestamp", "created_by_user_id", "updated_timestamp", "updated_by_user_id" from "core"."test_issues");--> statement-breakpoint
CREATE VIEW "report"."test_status_groups" AS (select "id", "title", "created_timestamp", "color" from "core"."test_status_groups");--> statement-breakpoint
CREATE VIEW "report"."test_statuses" AS (select "id", "title", "created_timestamp", "group_id", "color" from "core"."test_statuses");--> statement-breakpoint
CREATE VIEW "report"."users" AS (select "id", "email", "name", "plugin_id", "is_active", "is_email_verified", "created_timestamp", "updated_timestamp", "type"::text as "type" from "core"."users");