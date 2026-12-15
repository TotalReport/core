/**
 * Code location of a test.
 *
 * The stored `codePath` is the original string. Internally it is split into a
 * head (everything before the method) and a method. The code tree walks the
 * head. The method is the leaf label.
 *
 * How a language splits and prints a path is a `CodeLanguageNotation`.
 * Shipped languages are `DEFAULT_CODE_LANGUAGES` in core-schema, seeded the
 * same way as the default statuses. Callers pass the catalog they loaded so a
 * user-added language uses the same parser.
 */

import { DEFAULT_CODE_LANGUAGES } from "@total-report/core-schema/constants";

export const CODE_PATH_MAX_LENGTH = 2048;
export const CODE_PATH_MAX_SEGMENTS = 32;
export const CODE_PATH_MAX_SEGMENT_LENGTH = 256;
export const CODE_METHOD_MAX_LENGTH = 1024;
export const CODE_LANGUAGE_ID_MAX_LENGTH = 32;
export const CODE_LANGUAGE_LABEL_MAX_LENGTH = 64;
export const CODE_LANGUAGE_TOKEN_MAX_LENGTH = 16;
export const CODE_LANGUAGE_MAX_SEPARATORS = 8;
export const CODE_LANGUAGE_MAX_EXTENSIONS = 16;
export const CODE_LANGUAGE_MAX_MARKERS = 8;

export const METHOD_RULES = ["last", "go-test"] as const;
export const PARAMETER_STYLES = [
  "declaration",
  "named",
  "call",
  "pytest",
] as const;

export type MethodRule = (typeof METHOD_RULES)[number];
export type ParameterStyle = (typeof PARAMETER_STYLES)[number];

const CODE_LANGUAGE_ID = /^[a-z][a-z0-9-]{0,31}$/;

export class CodePathError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CodePathError";
  }
}

/**
 * Settings that turn a language's native path into head segments and a method,
 * and that render the test's arguments back onto the path.
 */
export type CodeLanguageNotation = {
  id: string;
  label: string;
  /** Tried longest-first. */
  separators: readonly string[];
  /** Used only when none of `separators` occur in the path. */
  fallbackSeparators: readonly string[];
  /**
   * Splits suite and test titles from the file path. Titles are not split
   * again, so a `/` inside a test name stays in that name.
   */
  titleSeparator: string | null;
  /** Joins the head when it contains no file segment. */
  headSeparator: string;
  /** Joins segments up to and including a file, or the whole head when `afterFileSeparator` is empty. */
  pathSeparator: string;
  /** Joins segments that follow the file. Empty joins the whole head with `pathSeparator`. */
  afterFileSeparator: string | null;
  /** Suffixes that mark a file segment, such as `.py` or `.ts`. */
  fileExtensions: readonly string[];
  methodRule: MethodRule;
  stripCalls: boolean;
  stripIndexes: boolean;
  parameterStyle: ParameterStyle;
  /**
   * When the original path contains one of these, arguments use pytest
   * `[a-b]` even if `parameterStyle` is something else.
   */
  pytestMarkers: readonly string[];
  nullLiteral: string;
  trueLiteral: string;
  falseLiteral: string;
};

export type CodeLanguageCatalog = ReadonlyMap<string, CodeLanguageNotation>;

export type NormalizedCodePath = {
  /** Catalog id. Empty when there is no code location. */
  codeLanguage: string;
  /** Original path, trimmed. Empty when there is no code location. */
  codePath: string;
  /** Canonical head: segments before the method, joined by `/`. */
  head: string;
  /** Method name shown as the tree leaf. Subtests stay in this label. */
  method: string;
};

export type CodePathParameter = {
  name: string;
  type: string;
  value: string | null;
};

export const BUILTIN_CODE_LANGUAGES: readonly CodeLanguageNotation[] =
  Object.values(DEFAULT_CODE_LANGUAGES) as readonly CodeLanguageNotation[];

export const codeLanguageCatalog = (
  languages: readonly CodeLanguageNotation[],
): CodeLanguageCatalog =>
  new Map(languages.map((language) => [language.id, language]));

export const builtinCodeLanguageCatalog = (): CodeLanguageCatalog =>
  codeLanguageCatalog(BUILTIN_CODE_LANGUAGES);

export const validateCodeLanguageNotation = (
  value: CodeLanguageNotation,
): void => {
  if (!CODE_LANGUAGE_ID.test(value.id)) {
    throw new CodePathError(
      "Code language id must start with a letter and contain only lowercase letters, digits, and hyphens.",
    );
  }
  assertText(
    value.label,
    "Code language label",
    CODE_LANGUAGE_LABEL_MAX_LENGTH,
  );
  assertTokenList(value.separators, "Separator", 1);
  assertTokenList(value.fallbackSeparators, "Fallback separator", 0);
  assertOptionalToken(value.titleSeparator, "Title separator");
  assertText(
    value.headSeparator,
    "Head separator",
    CODE_LANGUAGE_TOKEN_MAX_LENGTH,
  );
  assertText(
    value.pathSeparator,
    "Path separator",
    CODE_LANGUAGE_TOKEN_MAX_LENGTH,
  );
  assertOptionalToken(value.afterFileSeparator, "After-file separator");
  assertExtensions(value.fileExtensions);
  if (!(METHOD_RULES as readonly string[]).includes(value.methodRule)) {
    throw new CodePathError(`Unknown method rule "${value.methodRule}".`);
  }
  if (!(PARAMETER_STYLES as readonly string[]).includes(value.parameterStyle)) {
    throw new CodePathError(
      `Unknown parameter style "${value.parameterStyle}".`,
    );
  }
  assertTokenList(
    value.pytestMarkers,
    "Pytest marker",
    0,
    CODE_LANGUAGE_MAX_MARKERS,
  );
  assertText(value.nullLiteral, "Null literal", CODE_LANGUAGE_TOKEN_MAX_LENGTH);
  assertText(value.trueLiteral, "True literal", CODE_LANGUAGE_TOKEN_MAX_LENGTH);
  assertText(
    value.falseLiteral,
    "False literal",
    CODE_LANGUAGE_TOKEN_MAX_LENGTH,
  );
};

/**
 * Keep the original path and split it into the head stored for the tree
 * and the method used as the leaf label.
 */
export const normalizeCodePath = (
  input: {
    codeLanguage?: string | null;
    codePath?: string | null;
  },
  catalog: CodeLanguageCatalog = builtinCodeLanguageCatalog(),
): NormalizedCodePath => {
  const languageRaw = (input.codeLanguage ?? "").trim();
  const pathRaw = (input.codePath ?? "").trim();

  if (languageRaw === "" && pathRaw === "") {
    return { codeLanguage: "", codePath: "", head: "", method: "" };
  }

  if (languageRaw === "" || pathRaw === "") {
    throw new CodePathError(
      "Code path and code language must both be set, or both be empty.",
    );
  }

  const language = requireNotation(catalog, languageRaw);
  assertPathText(pathRaw);
  const { head, method } = splitLocation(language, pathRaw, "full");
  if (method.length > CODE_METHOD_MAX_LENGTH) {
    throw new CodePathError(
      `Code method must be at most ${CODE_METHOD_MAX_LENGTH} characters.`,
    );
  }
  return {
    codeLanguage: languageRaw,
    codePath: pathRaw,
    head: joinCanonical(head),
    method,
  };
};

/**
 * A tree prefix is head-only: every segment is a branch, including what
 * would be the method on a full test path.
 */
export const codePathHeadPrefix = (
  language: string,
  prefix: string,
  catalog: CodeLanguageCatalog = builtinCodeLanguageCatalog(),
): { head: string; display: string } => {
  const trimmed = prefix.trim();
  if (trimmed === "") {
    return { head: "", display: "" };
  }
  assertPathText(trimmed);
  const notationValue = requireNotation(catalog, language);
  const { head } = splitLocation(notationValue, trimmed, "head");
  return {
    head: joinCanonical(head),
    display: formatHead(notationValue, head),
  };
};

export const formatCodePathHead = (
  language: string,
  head: string,
  catalog: CodeLanguageCatalog = builtinCodeLanguageCatalog(),
): string =>
  formatHead(requireNotation(catalog, language), splitCanonical(head));

/**
 * Append test arguments using the language's notation. The stored path is unchanged.
 * An unknown language leaves the path as it is.
 */
export const formatCodePathWithParameters = (
  language: string,
  codePath: string,
  parameters: readonly CodePathParameter[] | undefined,
  catalog: CodeLanguageCatalog = builtinCodeLanguageCatalog(),
): string => {
  const notationValue = catalog.get(language);
  if (
    codePath === "" ||
    notationValue === undefined ||
    parameters === undefined ||
    parameters.length === 0
  ) {
    return codePath;
  }
  return `${codePath}${parameterSuffix(notationValue, codePath, parameters)}`;
};

/** Split a stored head into segments. */
export const splitCanonical = (canonical: string): string[] => {
  if (canonical === "") {
    return [];
  }

  const segments: string[] = [];
  let current = "";
  for (let index = 0; index < canonical.length; index += 1) {
    const char = canonical[index];
    if (char === "\\") {
      const next = canonical[index + 1];
      if (next === "\\" || next === "/") {
        current += next;
        index += 1;
        continue;
      }
      current += char;
      continue;
    }
    if (char === "/") {
      segments.push(current);
      current = "";
      continue;
    }
    current += char;
  }
  segments.push(current);
  return segments;
};

export const joinCanonical = (segments: string[]): string =>
  segments
    .map((segment) => segment.replace(/\\/g, "\\\\").replace(/\//g, "\\/"))
    .join("/");

export const childCanonical = (prefix: string, segment: string): string => {
  const encoded = joinCanonical([segment]);
  return prefix === "" ? encoded : `${prefix}/${encoded}`;
};

export const firstCanonicalSegment = (path: string): string | undefined => {
  if (path === "") {
    return undefined;
  }
  return splitCanonical(path)[0];
};

const requireNotation = (
  catalog: CodeLanguageCatalog,
  language: string,
): CodeLanguageNotation => {
  const notationValue = catalog.get(language);
  if (notationValue === undefined) {
    throw new CodePathError(`Unknown code language "${language}".`);
  }
  return notationValue;
};

const assertPathText = (value: string): void => {
  if (value.length > CODE_PATH_MAX_LENGTH) {
    throw new CodePathError(
      `Code path must be at most ${CODE_PATH_MAX_LENGTH} characters.`,
    );
  }
  if (/[\r\n]/.test(value)) {
    throw new CodePathError("Code path must not contain line breaks.");
  }
};

const assertText = (value: string, label: string, maxLength: number): void => {
  if (value.trim().length === 0) {
    throw new CodePathError(`${label} must not be empty.`);
  }
  if (value.length > maxLength) {
    throw new CodePathError(
      `${label} must be at most ${maxLength} characters.`,
    );
  }
  if (/[\r\n]/.test(value)) {
    throw new CodePathError(`${label} must not contain line breaks.`);
  }
};

const assertOptionalToken = (value: string | null, label: string): void => {
  if (value === null) {
    return;
  }
  assertText(value, label, CODE_LANGUAGE_TOKEN_MAX_LENGTH);
};

const assertTokenList = (
  values: readonly string[],
  label: string,
  minLength: number,
  maxLength = CODE_LANGUAGE_MAX_SEPARATORS,
): void => {
  if (values.length < minLength) {
    throw new CodePathError(`${label} list must not be empty.`);
  }
  if (values.length > maxLength) {
    throw new CodePathError(
      `${label} list must have at most ${maxLength} items.`,
    );
  }
  const seen = new Set<string>();
  for (const value of values) {
    assertText(value, label, CODE_LANGUAGE_TOKEN_MAX_LENGTH);
    if (seen.has(value)) {
      throw new CodePathError(`${label} "${value}" is listed more than once.`);
    }
    seen.add(value);
  }
};

const assertExtensions = (values: readonly string[]): void => {
  assertTokenList(values, "File extension", 0, CODE_LANGUAGE_MAX_EXTENSIONS);
  for (const value of values) {
    if (!/^\.[a-z0-9]+$/i.test(value)) {
      throw new CodePathError(
        `File extension "${value}" must look like ".py".`,
      );
    }
  }
};

const splitLocation = (
  notationValue: CodeLanguageNotation,
  value: string,
  mode: "full" | "head",
): { head: string[]; method: string } => {
  const source = segmentationSource(notationValue, value).replace(/\\/g, "/");
  let segments = splitIntoSegments(notationValue, source);
  if (notationValue.methodRule === "go-test") {
    segments = splitGoTests(segments);
  }
  assertSegments(segments);

  if (mode === "head") {
    return { head: segments, method: "" };
  }

  if (notationValue.methodRule === "go-test") {
    const testIndex = segments.findIndex((segment) => GO_TEST.test(segment));
    if (testIndex >= 0) {
      return {
        head: segments.slice(0, testIndex),
        method: segments.slice(testIndex).join("/"),
      };
    }
  }

  return {
    head: segments.slice(0, -1),
    method: segments[segments.length - 1] ?? "",
  };
};

const splitIntoSegments = (
  notationValue: CodeLanguageNotation,
  source: string,
): string[] => {
  if (
    notationValue.titleSeparator &&
    source.includes(notationValue.titleSeparator)
  ) {
    const chunks = source
      .split(notationValue.titleSeparator)
      .map((chunk) => chunk.trim());
    if (chunks.some((chunk) => chunk.length === 0)) {
      throw new CodePathError("Code path must not contain empty segments.");
    }
    const fileParts = splitBySeparators(
      chunks[0] ?? "",
      separatorsFor(notationValue, chunks[0] ?? ""),
    );
    return [...fileParts, ...chunks.slice(1)];
  }
  return splitBySeparators(source, separatorsFor(notationValue, source));
};

const separatorsFor = (
  notationValue: CodeLanguageNotation,
  source: string,
): readonly string[] => {
  const primaryHit = notationValue.separators.some((separator) =>
    source.includes(separator),
  );
  if (!primaryHit && notationValue.fallbackSeparators.length > 0) {
    return notationValue.fallbackSeparators;
  }
  return notationValue.separators;
};

const splitBySeparators = (
  source: string,
  separators: readonly string[],
): string[] => {
  const ordered = [...separators].sort(
    (left, right) => right.length - left.length,
  );
  const parts: string[] = [];
  let current = "";
  for (let index = 0; index < source.length;) {
    const separator = ordered.find((candidate) =>
      source.startsWith(candidate, index),
    );
    if (separator) {
      parts.push(current);
      current = "";
      index += separator.length;
      continue;
    }
    current += source[index];
    index += 1;
  }
  parts.push(current);
  return cleanSegments(parts);
};

const GO_TEST = /^(?:Test|Benchmark|Example|Fuzz)/;

const splitGoTests = (segments: string[]): string[] =>
  segments.flatMap((segment) => {
    const dot = segment.lastIndexOf(".");
    if (dot <= 0) {
      return [segment];
    }
    const testName = segment.slice(dot + 1);
    if (!GO_TEST.test(testName)) {
      return [segment];
    }
    return [segment.slice(0, dot), testName];
  });

const segmentationSource = (
  notationValue: CodeLanguageNotation,
  value: string,
): string => {
  let current = value.trim().replace(/^::/, "");
  if (notationValue.stripCalls) {
    let previous = "";
    while (current !== previous) {
      previous = current;
      current = current.replace(/\([^()]*\)/g, "");
    }
  }
  if (notationValue.stripIndexes) {
    current = current.replace(/(?:\[[^\]]*\])+$/g, "");
  }
  return current.trim();
};

const assertSegments = (segments: string[]): void => {
  if (segments.length > CODE_PATH_MAX_SEGMENTS) {
    throw new CodePathError(
      `Code path must have at most ${CODE_PATH_MAX_SEGMENTS} segments.`,
    );
  }
  for (const segment of segments) {
    if (segment.length > CODE_PATH_MAX_SEGMENT_LENGTH) {
      throw new CodePathError(
        `Each code path segment must be at most ${CODE_PATH_MAX_SEGMENT_LENGTH} characters.`,
      );
    }
  }
};

const cleanSegments = (parts: string[]): string[] => {
  const segments = parts.map((part) => part.trim());
  if (
    segments.length === 0 ||
    segments.some((segment) => segment.length === 0)
  ) {
    throw new CodePathError("Code path must not contain empty segments.");
  }
  return segments;
};

const formatHead = (
  notationValue: CodeLanguageNotation,
  segments: string[],
): string => {
  if (segments.length === 0) {
    return "";
  }
  const fileAt = segments.findIndex((segment) =>
    notationValue.fileExtensions.some((extension) =>
      segment.toLowerCase().endsWith(extension.toLowerCase()),
    ),
  );
  if (fileAt >= 0) {
    if (!notationValue.afterFileSeparator) {
      return segments.join(notationValue.pathSeparator);
    }
    const filePath = segments
      .slice(0, fileAt + 1)
      .join(notationValue.pathSeparator);
    const rest = segments.slice(fileAt + 1);
    return rest.length === 0
      ? filePath
      : `${filePath}${notationValue.afterFileSeparator}${rest.join(notationValue.afterFileSeparator)}`;
  }
  if (
    notationValue.titleSeparator &&
    segments.some((segment) => /\s/.test(segment))
  ) {
    return segments.join(notationValue.titleSeparator);
  }
  return segments.join(notationValue.headSeparator);
};

const parameterSuffix = (
  notationValue: CodeLanguageNotation,
  codePath: string,
  parameters: readonly CodePathParameter[],
): string => {
  if (
    notationValue.parameterStyle === "pytest" ||
    notationValue.pytestMarkers.some((marker) => codePath.includes(marker))
  ) {
    return `[${parameters.map(pytestId).join("-")}]`;
  }
  if (notationValue.parameterStyle === "declaration") {
    return `(${parameters.map((parameter) => declarationParameter(notationValue, parameter)).join(", ")})`;
  }
  if (notationValue.parameterStyle === "named") {
    return `(${parameters.map((parameter) => namedParameter(notationValue, parameter)).join(", ")})`;
  }
  return `(${parameters.map((parameter) => literal(notationValue, parameter)).join(", ")})`;
};

const declarationParameter = (
  notationValue: CodeLanguageNotation,
  parameter: CodePathParameter,
): string => {
  const declarator = [parameter.type.trim(), parameter.name.trim()]
    .filter((part) => part.length > 0)
    .join(" ");
  const value = literal(notationValue, parameter);
  return declarator === "" ? value : `${declarator} = ${value}`;
};

const namedParameter = (
  notationValue: CodeLanguageNotation,
  parameter: CodePathParameter,
): string => {
  const name = parameter.name.trim();
  const value = literal(notationValue, parameter);
  return name === "" ? value : `${name}: ${value}`;
};

const pytestId = (parameter: CodePathParameter): string =>
  parameter.value ?? "None";

const literal = (
  notationValue: CodeLanguageNotation,
  parameter: CodePathParameter,
): string => {
  if (parameter.value === null) {
    return notationValue.nullLiteral;
  }
  const type = parameter.type.trim();
  const value = parameter.value;
  if (isBooleanType(type) && /^(true|false)$/i.test(value)) {
    return value.toLowerCase() === "true"
      ? notationValue.trueLiteral
      : notationValue.falseLiteral;
  }
  if (isNumericType(type) && /^-?\d+(\.\d+)?$/.test(value)) {
    return value;
  }
  return quote(value);
};

const isBooleanType = (type: string): boolean => /bool/i.test(type);

const isNumericType = (type: string): boolean =>
  /int|long|short|byte|float|double|decimal|number|usize|isize/i.test(type) ||
  /^(?:i|u|f)\d+$/i.test(type);

const quote = (value: string): string =>
  `"${value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n")}"`;
