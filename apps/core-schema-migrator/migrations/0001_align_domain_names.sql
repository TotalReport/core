ALTER TABLE "launches" RENAME COLUMN "title" TO "name";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "title" TO "name";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "arguments" TO "parameters";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "external_arguments" TO "external_parameters";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "title_hash" TO "test_case_id";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "arguments_hash" TO "parameters_hash";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "external_arguments_hash" TO "external_parameters_hash";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "business_path" TO "behavior";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "code_language" TO "language";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "code_path" TO "code_ref";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "code_head" TO "code_ref_parent";--> statement-breakpoint
ALTER TABLE "test_entities" RENAME COLUMN "code_method" TO "test_method";--> statement-breakpoint
ALTER TABLE "test_entity_steps" RENAME COLUMN "title" TO "name";--> statement-breakpoint
ALTER INDEX "test_entities_business_path_idx" RENAME TO "test_entities_behavior_idx";--> statement-breakpoint
ALTER INDEX "test_entities_code_head_idx" RENAME TO "test_entities_code_ref_parent_idx";
