import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DashboardVarResolveError,
  MAX_RESOLVE_DEPTH,
  resolveDashboardConfig,
} from "./dashboard-var-resolver.js";

describe("resolveDashboardConfig", () => {
  it("substitutes whole-string refs with typed values", () => {
    const result = resolveDashboardConfig("${ids}", {
      ids: ["a", "b"],
    });
    assert.deepEqual(result, ["a", "b"]);
  });

  it("interpolates string refs without re-resolving values", () => {
    const result = resolveDashboardConfig("X ${payload}", {
      payload: "has ${inner}",
      inner: "NOPE",
    });
    assert.equal(result, "X has ${inner}");
  });

  it("escapes $${name} and $$", () => {
    assert.equal(
      resolveDashboardConfig("$${name} and $$", { name: "x" }),
      "${name} and $",
    );
  });

  it("rejects unknown parameters", () => {
    assert.throws(
      () => resolveDashboardConfig("${missing}", {}),
      (error: unknown) =>
        error instanceof DashboardVarResolveError &&
        error.message.includes("Unknown dashboard parameter"),
    );
  });

  it("does not evaluate expressions or property access", () => {
    assert.equal(
      resolveDashboardConfig("${a+1}", { a: 1 }),
      "${a+1}",
    );
    assert.equal(
      resolveDashboardConfig("${foo.bar}", { foo: { bar: 1 } }),
      "${foo.bar}",
    );
  });

  it("ignores reserved and inherited parameter keys", () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<
      string,
      unknown
    >;
    assert.throws(
      () => resolveDashboardConfig("${__proto__}", polluted),
      DashboardVarResolveError,
    );
    assert.throws(
      () =>
        resolveDashboardConfig("${constructor}", {
          constructor: "bad",
        }),
      DashboardVarResolveError,
    );
  });

  it("rejects configs deeper than the max depth", () => {
    let nested: unknown = "ok";
    for (let i = 0; i < MAX_RESOLVE_DEPTH + 2; i++) {
      nested = { nested };
    }
    assert.throws(
      () => resolveDashboardConfig(nested, {}),
      (error: unknown) =>
        error instanceof DashboardVarResolveError &&
        error.message.includes("maximum nesting depth"),
    );
  });
});
