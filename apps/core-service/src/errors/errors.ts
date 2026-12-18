export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
  }
}

export class InvalidBehaviorError extends ValidationError {
  constructor(message: string) {
    super(message);
  }
}

export class InvalidCodeRefError extends ValidationError {
  constructor(message: string) {
    super(message);
  }
}

export class TitleIsEmptyError extends ValidationError {
  constructor() {
    super("Name is empty.");
  }
}

export class LaunchNotFoundError extends ValidationError {
  constructor(launchId: string) {
    super("Launch with id " + launchId + " is not found.");
  }
}

export class StartedTimestampIsNotSetButFinishedTimestampIsSetError extends ValidationError {
  constructor() {
    super("Started timestamp is not set, but finished timestamp is set.");
  }
}

export class FinishedTimestampBeforeStartedTimestampError extends ValidationError {
  constructor(finishedTimestamp: Date, startedTimestamp: Date) {
    super(`Finished timestamp ${finishedTimestamp.toISOString()} is before started timestamp ${startedTimestamp.toISOString()}.`);
  }
}

export class FinishedTimestampIsSetButStatusIsNotSetError extends ValidationError {
  constructor() {
    super("Finished timestamp is set but status is not set.");
  }
}

export class FinishedTimestampIsSetButSuccessIsNotSetError extends ValidationError {
  constructor() {
    super("Finished timestamp is set but success is not set.");
  }
}

export class StatusIsSetButFinishedTimestampIsNotSetError extends ValidationError {
  constructor() {
    super("Status is set but finished timestamp is not set.");
  }
}

export class SuccessIsSetButFinishedTimestampIsNotSetError extends ValidationError {
  constructor() {
    super("Success is set but finished timestamp is not set.");
  }
}

export class BeforeTestNotFoundError extends ValidationError {
  constructor(beforeTestId: string) {
    super("Before test with id " + beforeTestId + " is not found.");
  }
}

export class TestNotFoundError extends ValidationError {
  constructor(testId: string) {
    super("Test with id " + testId + " is not found.");
  }
}

export class AfterTestNotFoundError extends ValidationError {
  constructor(afterTestId: string) {
    super("After test with id " + afterTestId + " is not found.");
  }
}

export class BeforeTestStepNotFoundError extends ValidationError {
  constructor(beforeTestStepId: string) {
    super("Before test step with id " + beforeTestStepId + " is not found.");
  }
}

export class TestStepNotFoundError extends ValidationError {
  constructor(testStepId: string) {
    super("Test step with id " + testStepId + " is not found.");
  }
}

export class AfterTestStepNotFoundError extends ValidationError {
  constructor(afterTestStepId: string) {
    super("After test step with id " + afterTestStepId + " is not found.");
  }
}
