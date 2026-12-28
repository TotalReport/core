import type {
  SavedFilterCriteriaByType,
  SavedFilterType,
} from "@total-report/core-schema/schema";
import {
  zSavedFilterCriteria,
  zSavedIssueFilterCriteria,
  zSavedLaunchFilterCriteria,
} from "@total-report/core-contract/client/zod";
import { ValidationError } from "../errors/errors.js";

const schemas = {
  tests: zSavedFilterCriteria.strict(),
  launches: zSavedLaunchFilterCriteria.strict(),
  issues: zSavedIssueFilterCriteria.strict(),
};

export function validateSavedFilterCriteria<T extends SavedFilterType>(
  type: T,
  filter: unknown,
): SavedFilterCriteriaByType[T] {
  const result = schemas[type].safeParse(filter);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 5)
      .map((issue) => {
        const path = issue.path.join(".");
        return path.length > 0 ? `${path}: ${issue.message}` : issue.message;
      })
      .join("; ");
    throw new ValidationError(
      `Invalid criteria for a saved filter of ${type}. ${details}`,
    );
  }
  return filter as SavedFilterCriteriaByType[T];
}
