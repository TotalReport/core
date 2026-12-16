import {
  CodeRefError,
  childCanonical,
  codeRefParentPrefix,
  firstCanonicalSegment,
  formatCodeRefParent as formatCodeRefParentValue,
  joinCanonical,
  normalizeCodeRef as normalizeCodeRefValue,
  splitCanonical,
  validateCodeLanguageNotation,
  type CodeLanguageCatalog,
  type CodeLanguageNotation,
} from "@total-report/core-contract/code-path";
import { InvalidCodeRefError } from "../errors/errors.js";

export { childCanonical, firstCanonicalSegment, joinCanonical, splitCanonical };
export type { CodeLanguageCatalog, CodeLanguageNotation };

const rethrow = <T>(fn: () => T): T => {
  try {
    return fn();
  } catch (error) {
    if (error instanceof CodeRefError) {
      throw new InvalidCodeRefError(error.message);
    }
    throw error;
  }
};

/** Original path in, original path plus the head and method used by the tree. */
export const normalizeCodeRef = (
  input: {
    language?: string | null;
    codeRef?: string | null;
  },
  catalog: CodeLanguageCatalog,
) => rethrow(() => normalizeCodeRefValue(input, catalog));

export const validateCodeLanguage = (notation: CodeLanguageNotation): void =>
  rethrow(() => validateCodeLanguageNotation(notation));

export const formatCodeRefParent = (
  language: string,
  head: string,
  catalog: CodeLanguageCatalog,
): string => rethrow(() => formatCodeRefParentValue(language, head, catalog));

export type StoredCodePath = {
  language: string;
  codeRef: string;
  codeRefParent: string;
  testMethod: string;
};

/**
 * Merge a patch into the stored code location.
 * `codeRef` stays the original string. Undefined means the patch did not touch it.
 */
export const resolveStoredCodePath = (
  existing: { language: string; codeRef: string },
  patch: { language?: string | null; codeRef?: string | null },
  catalog: CodeLanguageCatalog,
): StoredCodePath | undefined => {
  const languageProvided =
    patch.language !== undefined && patch.language !== null;
  const pathProvided = patch.codeRef !== undefined && patch.codeRef !== null;
  if (!languageProvided && !pathProvided) {
    return undefined;
  }

  const nextLanguage = languageProvided
    ? (patch.language ?? "")
    : existing.language;
  const nextPath = pathProvided ? (patch.codeRef ?? "") : existing.codeRef;

  const clearingLanguage = languageProvided && nextLanguage.trim() === "";
  const clearingPath = pathProvided && nextPath.trim() === "";
  if (clearingLanguage || clearingPath) {
    if (clearingLanguage && pathProvided && nextPath.trim() !== "") {
      throw new InvalidCodeRefError(
        "Code path and code language must both be set, or both be empty.",
      );
    }
    if (clearingPath && languageProvided && nextLanguage.trim() !== "") {
      throw new InvalidCodeRefError(
        "Code path and code language must both be set, or both be empty.",
      );
    }
    return { language: "", codeRef: "", codeRefParent: "", testMethod: "" };
  }

  const normalized = normalizeCodeRef(
    {
      language: nextLanguage,
      codeRef: nextPath,
    },
    catalog,
  );
  return {
    language: normalized.language,
    codeRef: normalized.codeRef,
    codeRefParent: normalized.head,
    testMethod: normalized.method,
  };
};

/** Tree prefix is the head only. The method is a leaf, not another prefix. */
export const resolvePackagesTreePrefix = (
  languageRaw: string | undefined,
  codeRefPrefix: string | undefined,
  catalog: CodeLanguageCatalog,
): { language: string; head: string; display: string } => {
  const language = (languageRaw ?? "").trim();
  const prefix = (codeRefPrefix ?? "").trim();

  if (language === "" && prefix === "") {
    return { language: "", head: "", display: "" };
  }

  if (language === "") {
    throw new InvalidCodeRefError(
      "language is required when codeRefPrefix is set.",
    );
  }

  if (prefix === "") {
    if (!catalog.has(language)) {
      throw new InvalidCodeRefError(`Unknown code language "${language}".`);
    }
    return { language: language, head: "", display: "" };
  }

  const parsed = rethrow(() => codeRefParentPrefix(language, prefix, catalog));
  return {
    language: language,
    head: parsed.head,
    display: parsed.display,
  };
};
