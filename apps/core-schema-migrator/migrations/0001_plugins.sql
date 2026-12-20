CREATE TYPE "public"."plugin_sources" AS ENUM('default', 'uploaded');--> statement-breakpoint
CREATE TYPE "public"."plugin_states" AS ENUM('installing', 'upgrading', 'installed', 'failed', 'uninstalling', 'uninstalled');--> statement-breakpoint
CREATE TABLE "plugin_archives" (
	"plugin_id" varchar(48) NOT NULL,
	"version" varchar(64) NOT NULL,
	"archive" "bytea" NOT NULL,
	"created_timestamp" timestamp NOT NULL,
	CONSTRAINT "plugin_archives_plugin_id_version_pk" PRIMARY KEY("plugin_id","version")
);
--> statement-breakpoint
CREATE TABLE "plugins" (
	"id" varchar(48) PRIMARY KEY NOT NULL,
	"name" varchar(256) NOT NULL,
	"version" varchar(64) NOT NULL,
	"api_version" integer NOT NULL,
	"description" text,
	"source" "plugin_sources" NOT NULL,
	"state" "plugin_states" NOT NULL,
	"error" text,
	"target_version" varchar(64),
	"installed_timestamp" timestamp NOT NULL,
	"updated_timestamp" timestamp NOT NULL,
	"job_requested_timestamp" timestamp
);
--> statement-breakpoint
ALTER TABLE "dashboard_widget_types" ADD COLUMN "plugin_id" varchar(48);--> statement-breakpoint
ALTER TABLE "plugin_archives" ADD CONSTRAINT "plugin_archives_plugin_id_plugins_id_fk" FOREIGN KEY ("plugin_id") REFERENCES "public"."plugins"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dashboard_widget_types" ADD CONSTRAINT "dashboard_widget_types_plugin_id_plugins_id_fk" FOREIGN KEY ("plugin_id") REFERENCES "public"."plugins"("id") ON DELETE cascade ON UPDATE no action;