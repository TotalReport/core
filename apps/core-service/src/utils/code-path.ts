import {
  CodePathError,
  childCanonical,
  codePathHeadPrefix,
  firstCanonicalSegment,
  formatCodePathHead as formatCodePathHeadValue,
  joinCanonical,
  normalizeCodePath as normalizeCodePathValue,
  splitCanonical,
  validateCodeLanguageNotation,
  type CodeLanguageCatalog,
  type CodeLanguageNotation,
} from "@total-report/core-contract/code-path";
import { InvalidCodePathError } from "../errors/errors.js";

export { childCanonical, firstCanonicalSegment, joinCanonical, splitCanonical };
export type { CodeLanguageCatalog, CodeLanguageNotation };

const rethrow = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (error) {
    if (error instanceof CodePathError) {
      throw new InvalidCodePathError(error.message);
    }
    throw error;
  }
};

/** Original path in, original path plus the head and method used by the tree. */
export const normalizeCodePath = (
  input: {
    codeLanguage?: string | null;
    codePath?: string | null;
  },
  catalog: CodeLanguageCatalog,
) => rethrow(() => normalizeCodePathValue(input, catalog));

export const validateCodeLanguage = (notation: CodeLanguageNotation): void =>
  rethrow(() => validateCodeLanguageNotation(notation));

export const formatCodePathHead = (
  language: string,
  head: string,
  catalog: CodeLanguageCatalog,
): string => rethrow(() => formatCodePathHeadValue(language, head, catalog));

export type StoredCodePath = {
  codeLanguage: string;
  codePath: string;
  codeHead: string;
  codeMethod: string;
};

/**
 * Merge a patch into the stored code location.
 * `codePath` stays the original string. Undefined means the patch did not touch it.
 */
export const resolveStoredCodePath = (
  existing: { codeLanguage: string; codePath: string },
  patch: { codeLanguage?: string | null; codePath?: string | null },
  catalog: CodeLanguageCatalog,
): StoredCodePath | undefined => {
  const languageProvided =
    patch.codeLanguage !== undefined && patch.codeLanguage !== null;
  const pathProvided = patch.codePath !== undefined && patch.codePath !== null;
  if (!languageProvided && !pathProvided) {
    return undefined;
  }

  const nextLanguage = languageProvided
    ? (patch.codeLanguage ?? "")
    : existing.codeLanguage;
  const nextPath = pathProvided ? (patch.codePath ?? "") : existing.codePath;

  const clearingLanguage = languageProvided && nextLanguage.trim() === "";
  const clearingPath = pathProvided && nextPath.trim() === "";
  if (clearingLanguage || clearingPath) {
    if (clearingLanguage && pathProvided && nextPath.trim() !== "") {
      throw new InvalidCodePathError(
        "Code path and code language must both be set, or both be empty.",
      );
    }
    if (clearingPath && languageProvided && nextLanguage.trim() !== "") {
      throw new InvalidCodePathError(
        "Code path and code language must both be set, or both be empty.",
      );
    }
    return { codeLanguage: "", codePath: "", codeHead: "", codeMethod: "" };
  }

  const normalized = normalizeCodePath(
    {
      codeLanguage: nextLanguage,
      codePath: nextPath,
    },
    catalog,
  );
  return {
    codeLanguage: normalized.codeLanguage,
    codePath: normalized.codePath,
    codeHead: normalized.head,
    codeMethod: normalized.method,
  };
};

/** Tree prefix is the head only. The method is a leaf, not another prefix. */
export const resolveCodeTreePrefix = (
  codeLanguage: string | undefined,
  codePathPrefix: string | undefined,
  catalog: CodeLanguageCatalog,
): { codeLanguage: string; head: string; display: string } => {
  const language = (codeLanguage ?? "").trim();
  const prefix = (codePathPrefix ?? "").trim();

  if (language === "" && prefix === "") {
    return { codeLanguage: "", head: "", display: "" };
  }

  if (language === "") {
    throw new InvalidCodePathError(
      "codeLanguage is required when codePathPrefix is set.",
    );
  }

  if (prefix === "") {
    if (!catalog.has(language)) {
      throw new InvalidCodePathError(`Unknown code language "${language}".`);
    }
    return { codeLanguage: language, head: "", display: "" };
  }

  const parsed = rethrow(() => codePathHeadPrefix(language, prefix, catalog));
  return {
    codeLanguage: language,
    head: parsed.head,
    display: parsed.display,
  };
};
