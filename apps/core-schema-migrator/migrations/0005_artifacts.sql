CREATE TABLE "artifact_types" (
	"id" varchar(32) PRIMARY KEY NOT NULL,
	"title" varchar(256) NOT NULL,
	"schema" jsonb NOT NULL,
	"created_timestamp" timestamp NOT NULL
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
CREATE TABLE "test_artifact_attributes" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"artifact_id" uuid NOT NULL,
	"key" varchar(256) DEFAULT '' NOT NULL,
	"value" varchar(256) NOT NULL
);
--> statement-breakpoint
ALTER TABLE "test_artifacts" ADD CONSTRAINT "test_artifacts_test_id_test_entities_id_fk" FOREIGN KEY ("test_id") REFERENCES "public"."test_entities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_artifacts" ADD CONSTRAINT "test_artifacts_type_id_artifact_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."artifact_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_artifact_attributes" ADD CONSTRAINT "test_artifact_attributes_artifact_id_test_artifacts_id_fk" FOREIGN KEY ("artifact_id") REFERENCES "public"."test_artifacts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "test_artifacts_test_id_idx" ON "test_artifacts" USING btree ("test_id");--> statement-breakpoint
CREATE INDEX "test_artifacts_type_id_created_timestamp_idx" ON "test_artifacts" USING btree ("type_id","created_timestamp");--> statement-breakpoint
CREATE INDEX "test_artifact_attributes_artifact_id_idx" ON "test_artifact_attributes" USING btree ("artifact_id");--> statement-breakpoint
CREATE INDEX "test_artifact_attributes_key_value_idx" ON "test_artifact_attributes" USING btree ("key","value");--> statement-breakpoint
CREATE UNIQUE INDEX "test_artifact_attributes_unique_idx" ON "test_artifact_attributes" USING btree ("artifact_id","key","value");
