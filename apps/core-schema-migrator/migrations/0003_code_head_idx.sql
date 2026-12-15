DROP INDEX "test_entities_code_head_idx";--> statement-breakpoint
CREATE INDEX "test_entities_code_head_idx" ON "test_entities" USING btree ("code_head");