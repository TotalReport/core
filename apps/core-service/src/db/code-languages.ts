import { auditFields, creationAudit, updateAudit, type AuditFields } from "./audit.js";
import type {
  CodeLanguageCatalog,
  CodeLanguageNotation,
  MethodRule,
  ParameterStyle,
} from "@total-report/core-contract/code-path";
import { codeLanguageCatalog } from "@total-report/core-contract/code-path";
import { codeLanguages, testEntities } from "@total-report/core-schema/schema";
import { count, eq } from "drizzle-orm";
import { NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { PgDatabase } from "drizzle-orm/pg-core";
import { db as defaultDB } from "./setup.js";
import { validateCodeLanguage } from "../utils/code-path.js";

export type CodeLanguageRecord = CodeLanguageNotation & AuditFields<number | null> & {
  builtin: boolean;
  createdTimestamp: Date;
};

type CodeLanguageRow = typeof codeLanguages.$inferSelect;

export class CodeLanguagesDAO {
  db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>>;

  constructor(
    db: PgDatabase<NodePgQueryResultHKT, Record<string, unknown>> = defaultDB,
  ) {
    this.db = db;
  }

  async catalog(): Promise<CodeLanguageCatalog> {
    const languages = await this.find();
    return codeLanguageCatalog(languages);
  }

  async find(): Promise<CodeLanguageRecord[]> {
    const rows = await this.db
      .select()
      .from(codeLanguages)
      .orderBy(codeLanguages.label, codeLanguages.id);
    return rows.map(toRecord);
  }

  async findById(id: string): Promise<CodeLanguageRecord | undefined> {
    const rows = await this.db
      .select()
      .from(codeLanguages)
      .where(eq(codeLanguages.id, id));
    const row = rows[0];
    return row === undefined ? undefined : toRecord(row);
  }

  async create(language: CodeLanguageNotation, userId: number): Promise<CodeLanguageRecord> {
    validateCodeLanguage(language);
    const createdTimestamp = new Date();
    const rows = await this.db
      .insert(codeLanguages)
      .values({
        ...toRow(language),
        builtin: false,
        ...creationAudit(userId, createdTimestamp),
      })
      .returning();
    return toRecord(rows[0]!);
  }

  async update(
    id: string,
    patch: Partial<CodeLanguageNotation>,
    userId: number,
  ): Promise<CodeLanguageRecord | undefined> {
    const existing = await this.findById(id);
    if (existing === undefined) {
      return undefined;
    }
    if (Object.keys(definedPatch(patch)).length === 0) {
      return existing;
    }
    const next: CodeLanguageNotation = {
      ...existing,
      ...definedPatch(patch),
      id,
    };
    validateCodeLanguage(next);
    const rows = await this.db
      .update(codeLanguages)
      .set({
        ...toRow(next),
        builtin: existing.builtin,
        ...updateAudit(userId),
      })
      .where(eq(codeLanguages.id, id))
      .returning();
    return toRecord(rows[0]!);
  }

  async deleteById(id: string): Promise<void> {
    await this.db.delete(codeLanguages).where(eq(codeLanguages.id, id));
  }

  async countTests(id: string): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(testEntities)
      .where(eq(testEntities.language, id));
    return rows[0]?.value ?? 0;
  }
}

const definedPatch = (
  patch: Partial<CodeLanguageNotation>,
): Partial<CodeLanguageNotation> =>
  Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined),
  ) as Partial<CodeLanguageNotation>;

const toRow = (language: CodeLanguageNotation) => ({
  id: language.id,
  label: language.label,
  separators: [...language.separators],
  fallbackSeparators: [...language.fallbackSeparators],
  titleSeparator: language.titleSeparator,
  headSeparator: language.headSeparator,
  pathSeparator: language.pathSeparator,
  afterFileSeparator: language.afterFileSeparator,
  fileExtensions: [...language.fileExtensions],
  methodRule: language.methodRule,
  stripCalls: language.stripCalls,
  stripIndexes: language.stripIndexes,
  parameterStyle: language.parameterStyle,
  pytestMarkers: [...language.pytestMarkers],
  nullLiteral: language.nullLiteral,
  trueLiteral: language.trueLiteral,
  falseLiteral: language.falseLiteral,
});

const toRecord = (row: CodeLanguageRow): CodeLanguageRecord => {
  const language: CodeLanguageNotation = {
    id: row.id,
    label: row.label,
    separators: row.separators,
    fallbackSeparators: row.fallbackSeparators,
    titleSeparator: row.titleSeparator,
    headSeparator: row.headSeparator,
    pathSeparator: row.pathSeparator,
    afterFileSeparator: row.afterFileSeparator,
    fileExtensions: row.fileExtensions,
    methodRule: row.methodRule as MethodRule,
    stripCalls: row.stripCalls,
    stripIndexes: row.stripIndexes,
    parameterStyle: row.parameterStyle as ParameterStyle,
    pytestMarkers: row.pytestMarkers,
    nullLiteral: row.nullLiteral,
    trueLiteral: row.trueLiteral,
    falseLiteral: row.falseLiteral,
  };
  validateCodeLanguage(language);
  return {
    ...language,
    builtin: row.builtin,
    ...auditFields<number | null>(row),
  };
};
