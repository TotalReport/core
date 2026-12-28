import { requireUserId } from "../utils/route-handler.js";
import { auditResponse } from "../utils/audit.js";
import type {
  CreateCodeLanguageData,
  DeleteCodeLanguageData,
  FindCodeLanguagesData,
  PatchCodeLanguageData,
  ReadCodeLanguageData,
} from "@total-report/core-contract/client/types";
import type {
  CodeLanguageNotation,
  MethodRule,
  ParameterStyle,
} from "@total-report/core-contract/code-path";
import { CodeLanguagesDAO } from "../db/code-languages.js";
import type { CodeLanguageRecord } from "../db/code-languages.js";
import { InvalidCodeRefError } from "../errors/errors.js";
import type { RouteHandler } from "../utils/route-handler.js";

export const findCodeLanguagesRoute: RouteHandler<
  FindCodeLanguagesData
> = async () => {
  const items = await new CodeLanguagesDAO().find();
  return {
    status: 200,
    body: { items: items.map(toResponse) },
  };
};

export const readCodeLanguageRoute: RouteHandler<
  ReadCodeLanguageData
> = async ({ params }) => {
  const language = await new CodeLanguagesDAO().findById(params.id);
  if (language === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(language) };
};

export const createCodeLanguageRoute: RouteHandler<
  CreateCodeLanguageData
> = async ({ body, userId }) => {
  const dao = new CodeLanguagesDAO();
  if ((await dao.findById(body.id)) !== undefined) {
    throw new InvalidCodeRefError(
      `Code language "${body.id}" already exists.`,
    );
  }
  const created = await dao.create(notationFromBody(body), requireUserId(userId));
  return { status: 201, body: toResponse(created) };
};

export const patchCodeLanguageRoute: RouteHandler<
  PatchCodeLanguageData
> = async ({ params, body, userId }) => {
  const updated = await new CodeLanguagesDAO().update(params.id, {
    label: body.label,
    separators: body.separators,
    fallbackSeparators: body.fallbackSeparators,
    titleSeparator: body.titleSeparator,
    headSeparator: body.headSeparator,
    pathSeparator: body.pathSeparator,
    afterFileSeparator: body.afterFileSeparator,
    fileExtensions: body.fileExtensions,
    methodRule: body.methodRule as MethodRule | undefined,
    stripCalls: body.stripCalls,
    stripIndexes: body.stripIndexes,
    parameterStyle: body.parameterStyle as ParameterStyle | undefined,
    pytestMarkers: body.pytestMarkers,
    nullLiteral: body.nullLiteral,
    trueLiteral: body.trueLiteral,
    falseLiteral: body.falseLiteral,
  }, requireUserId(userId));
  if (updated === undefined) {
    return { status: 404, body: {} };
  }
  return { status: 200, body: toResponse(updated) };
};

export const deleteCodeLanguageRoute: RouteHandler<
  DeleteCodeLanguageData
> = async ({ params }) => {
  const dao = new CodeLanguagesDAO();
  const language = await dao.findById(params.id);
  if (language === undefined) {
    return { status: 404, body: {} };
  }
  if (language.builtin) {
    throw new InvalidCodeRefError(
      "Built-in code languages cannot be deleted.",
    );
  }
  if ((await dao.countTests(params.id)) > 0) {
    throw new InvalidCodeRefError("Code language is still used by tests.");
  }
  await dao.deleteById(params.id);
  return { status: 204, body: undefined };
};

const notationFromBody = (
  body: CreateCodeLanguageData["body"],
): CodeLanguageNotation => ({
  id: body.id,
  label: body.label,
  separators: body.separators,
  fallbackSeparators: body.fallbackSeparators ?? [],
  titleSeparator: body.titleSeparator ?? null,
  headSeparator: body.headSeparator,
  pathSeparator: body.pathSeparator ?? "/",
  afterFileSeparator: body.afterFileSeparator ?? null,
  fileExtensions: body.fileExtensions ?? [],
  methodRule: body.methodRule,
  stripCalls: body.stripCalls,
  stripIndexes: body.stripIndexes,
  parameterStyle: body.parameterStyle,
  pytestMarkers: body.pytestMarkers ?? [],
  nullLiteral: body.nullLiteral,
  trueLiteral: body.trueLiteral,
  falseLiteral: body.falseLiteral,
});

const toResponse = (language: CodeLanguageRecord) => ({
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
  builtin: language.builtin,
  ...auditResponse(language),
});
