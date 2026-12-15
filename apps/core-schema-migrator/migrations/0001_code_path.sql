ALTER TABLE "test_entities" ADD COLUMN "code_language" varchar(16) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "test_entities" ADD COLUMN "code_path" varchar(2048) DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE INDEX "test_entities_code_path_idx" ON "test_entities" USING btree ("code_language","code_path");