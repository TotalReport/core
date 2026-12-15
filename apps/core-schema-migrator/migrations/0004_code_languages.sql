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
ALTER TABLE "test_entities" ALTER COLUMN "code_language" SET DATA TYPE varchar(32);--> statement-breakpoint
ALTER TABLE "test_entities" ALTER COLUMN "code_language" SET DEFAULT '';