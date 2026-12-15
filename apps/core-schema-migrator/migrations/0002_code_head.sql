DROP INDEX "test_entities_code_path_idx";--> statement-breakpoint
ALTER TABLE "test_entities" ADD COLUMN "code_head" varchar(2048) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "test_entities" ADD COLUMN "code_method" varchar(1024) DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "test_entities_code_head_idx" ON "test_entities" USING btree ("code_language","code_head");