import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BUILTIN_CODE_LANGUAGES,
  CodePathError,
  codeLanguageCatalog,
  codePathHeadPrefix,
  formatCodePathHead,
  formatCodePathWithParameters,
  joinCanonical,
  normalizeCodePath,
  splitCanonical,
} from "./code-path.ts";

const located = (
  language: string,
  input: string,
  head: string,
  method: string,
) => {
  const normalized = normalizeCodePath({
    codeLanguage: language,
    codePath: input,
  });
  assert.equal(normalized.codeLanguage, language);
  assert.equal(normalized.codePath, input.trim());
  assert.equal(normalized.head, head);
  assert.equal(normalized.method, method);

  const prefix = codePathHeadPrefix(
    language,
    formatCodePathHead(language, head),
  );
  assert.equal(prefix.head, head);
};

describe("code path notations", () => {
  it("ships a notation for every built-in language", () => {
    assert.deepEqual(
      BUILTIN_CODE_LANGUAGES.map((language) => language.id),
      [
        "java",
        "python",
        "javascript",
        "go",
        "rust",
        "c",
        "cpp",
        "dotnet",
        "kotlin",
        "php",
        "ruby",
        "swift",
        "scala",
        "dart",
        "elixir",
      ],
    );
  });

  it("splits a user-defined language from its notation", () => {
    const catalog = codeLanguageCatalog([
      {
        id: "groovy",
        label: "Groovy",
        separators: ["."],
        fallbackSeparators: [],
        titleSeparator: null,
        headSeparator: ".",
        pathSeparator: "/",
        afterFileSeparator: null,
        fileExtensions: [],
        methodRule: "last",
        stripCalls: true,
        stripIndexes: false,
        parameterStyle: "call",
        pytestMarkers: [],
        nullLiteral: "null",
        trueLiteral: "true",
        falseLiteral: "false",
      },
    ]);
    const normalized = normalizeCodePath(
      { codeLanguage: "groovy", codePath: "com.example.CartTest.addsItem" },
      catalog,
    );
    assert.equal(normalized.head, "com/example/CartTest");
    assert.equal(normalized.method, "addsItem");
    assert.equal(normalized.codePath, "com.example.CartTest.addsItem");
  });

  it("keeps the Java path and splits the method off the head", () => {
    located(
      "java",
      "com.example.checkout.CartTest#addsItem",
      "com/example/checkout/CartTest",
      "addsItem",
    );
    located(
      "java",
      "com.example.Outer$Inner#method(java.lang.String)[1]",
      "com/example/Outer/Inner",
      "method",
    );
    located(
      "java",
      "com/example/checkout/CartTest#addsItem",
      "com/example/checkout/CartTest",
      "addsItem",
    );
    assert.equal(
      codePathHeadPrefix("java", "com.example.checkout.CartTest").head,
      "com/example/checkout/CartTest",
    );
  });

  it("keeps Python node ids and dotted modules", () => {
    located(
      "python",
      "tests/test_checkout.py::TestCart::test_adds_item[cart]",
      "tests/test_checkout.py/TestCart",
      "test_adds_item",
    );
    located(
      "python",
      "tests.test_checkout.TestCart.test_adds_item",
      "tests/test_checkout/TestCart",
      "test_adds_item",
    );
  });

  it("keeps JavaScript file and suite paths", () => {
    located(
      "javascript",
      "src/checkout/cart.test.ts > Cart > adds item",
      "src/checkout/cart.test.ts/Cart",
      "adds item",
    );
    located(
      "javascript",
      "src\\checkout\\cart.test.ts",
      "src/checkout",
      "cart.test.ts",
    );
    located(
      "javascript",
      "src/cart.test.ts > adds/removes item",
      "src/cart.test.ts",
      "adds/removes item",
    );
  });

  it("keeps Go import paths and puts the test function in the method", () => {
    located(
      "go",
      "github.com/org/repo/checkout.TestCart/adds_item",
      "github.com/org/repo/checkout",
      "TestCart/adds_item",
    );
  });

  it("keeps Rust module paths", () => {
    located(
      "rust",
      "checkout::cart::tests::adds_item",
      "checkout/cart/tests",
      "adds_item",
    );
    located("rust", "tests/checkout.rs", "tests", "checkout.rs");
  });

  it("keeps C file and function paths", () => {
    located(
      "c",
      "tests/test_cart.c:test_adds_item",
      "tests/test_cart.c",
      "test_adds_item",
    );
  });

  it("keeps C++ namespaces, GoogleTest names, and files", () => {
    located(
      "cpp",
      "checkout::CartTest::AddsItem",
      "checkout/CartTest",
      "AddsItem",
    );
    located("cpp", "CartSuite.AddsItem", "CartSuite", "AddsItem");
    located(
      "cpp",
      "tests/cart_test.cpp:AddsItem",
      "tests/cart_test.cpp",
      "AddsItem",
    );
  });

  it("keeps Kotlin type paths", () => {
    located(
      "kotlin",
      "com.example.checkout.CartTest.addsItem",
      "com/example/checkout/CartTest",
      "addsItem",
    );
    located(
      "kotlin",
      "com.example.CartTest#addsItem(kotlin.String)[1]",
      "com/example/CartTest",
      "addsItem",
    );
  });

  it("keeps PHP namespaces and files", () => {
    located(
      "php",
      "Tests\\Checkout\\CartTest::addsItem",
      "Tests/Checkout/CartTest",
      "addsItem",
    );
    located(
      "php",
      "tests/Checkout/CartTest.php::addsItem(string $sku)",
      "tests/Checkout/CartTest.php",
      "addsItem",
    );
  });

  it("keeps Ruby spec files and example names", () => {
    located(
      "ruby",
      "spec/cart_spec.rb > Cart > adds an item",
      "spec/cart_spec.rb/Cart",
      "adds an item",
    );
    located(
      "ruby",
      "spec/cart_spec.rb:adds an item",
      "spec/cart_spec.rb",
      "adds an item",
    );
  });

  it("keeps Swift test identifiers", () => {
    located(
      "swift",
      "CheckoutTests.CartTest/addsItem()",
      "CheckoutTests/CartTest",
      "addsItem",
    );
  });

  it("keeps Scala packages, prose names, and files", () => {
    located(
      "scala",
      "com.example.checkout.CartSpec.adds item",
      "com/example/checkout/CartSpec",
      "adds item",
    );
    located(
      "scala",
      "src/test/scala/CartSpec.scala::adds item",
      "src/test/scala/CartSpec.scala",
      "adds item",
    );
  });

  it("keeps Dart package paths and test names", () => {
    located(
      "dart",
      "package:checkout/cart_test.dart > Cart > adds item",
      "package:checkout/cart_test.dart/Cart",
      "adds item",
    );
  });

  it("keeps Elixir modules and test files", () => {
    located(
      "elixir",
      "Checkout.CartTest > adds item",
      "Checkout/CartTest",
      "adds item",
    );
    located(
      "elixir",
      "test/checkout/cart_test.exs > adds item",
      "test/checkout/cart_test.exs",
      "adds item",
    );
  });

  it("keeps .NET type names, nested classes, and parameter lists", () => {
    located(
      "dotnet",
      "Checkout.Tests.CartTests+Nested.AddsItem(System.String)",
      "Checkout/Tests/CartTests/Nested",
      "AddsItem",
    );
  });

  it("round-trips escaped canonical segments", () => {
    const segments = ["adds/removes", "a\\b", "plain"];
    assert.deepEqual(splitCanonical(joinCanonical(segments)), segments);
  });

  it("treats a missing path as no code location", () => {
    assert.deepEqual(normalizeCodePath({}), {
      codeLanguage: "",
      codePath: "",
      head: "",
      method: "",
    });
  });

  it("formats parameters in each language's call syntax", () => {
    const parameters = [
      { name: "sku", type: "java.lang.String", value: "A1" },
      { name: "qty", type: "int", value: "2" },
    ];
    const path = "com.example.checkout.CartTest.addsItem";

    assert.equal(
      formatCodePathWithParameters("java", path, parameters),
      'com.example.checkout.CartTest.addsItem(java.lang.String sku = "A1", int qty = 2)',
    );
    assert.equal(
      formatCodePathWithParameters(
        "python",
        "tests/test_checkout.py::test_adds_item",
        [
          { name: "sku", type: "str", value: "A1" },
          { name: "qty", type: "int", value: "2" },
        ],
      ),
      "tests/test_checkout.py::test_adds_item[A1-2]",
    );
    assert.equal(
      formatCodePathWithParameters(
        "python",
        "tests.test_checkout.test_adds_item",
        [{ name: "sku", type: "str", value: "A1" }],
      ),
      'tests.test_checkout.test_adds_item("A1")',
    );
    assert.equal(
      formatCodePathWithParameters(
        "javascript",
        "src/cart.test.ts > adds item",
        [{ name: "sku", type: "string", value: "A1" }],
      ),
      'src/cart.test.ts > adds item("A1")',
    );
    assert.equal(
      formatCodePathWithParameters("go", "checkout.TestCart", [
        { name: "sku", type: "string", value: null },
      ]),
      "checkout.TestCart(nil)",
    );
    assert.equal(
      formatCodePathWithParameters("rust", "checkout::adds_item", [
        { name: "qty", type: "i32", value: "2" },
      ]),
      "checkout::adds_item(2)",
    );
    assert.equal(
      formatCodePathWithParameters("c", "tests/test_cart.c:test_adds_item", [
        { name: "sku", type: "char*", value: "A1" },
      ]),
      'tests/test_cart.c:test_adds_item("A1")',
    );
    assert.equal(
      formatCodePathWithParameters("cpp", "checkout::CartTest::AddsItem", [
        { name: "ready", type: "bool", value: "true" },
      ]),
      "checkout::CartTest::AddsItem(true)",
    );
    assert.equal(
      formatCodePathWithParameters(
        "dotnet",
        "Checkout.Tests.CartTests.AddsItem",
        [
          { name: "sku", type: "System.String", value: "A1" },
          { name: "qty", type: "int", value: "2" },
        ],
      ),
      'Checkout.Tests.CartTests.AddsItem(sku: "A1", qty: 2)',
    );
    assert.equal(
      formatCodePathWithParameters("kotlin", path, parameters),
      'com.example.checkout.CartTest.addsItem(java.lang.String sku = "A1", int qty = 2)',
    );
    assert.equal(
      formatCodePathWithParameters("php", "Tests\\CartTest::addsItem", [
        { name: "sku", type: "string", value: "A1" },
      ]),
      'Tests\\CartTest::addsItem("A1")',
    );
    assert.equal(
      formatCodePathWithParameters("ruby", "spec/cart_spec.rb > adds an item", [
        { name: "sku", type: "String", value: null },
      ]),
      "spec/cart_spec.rb > adds an item(nil)",
    );
    assert.equal(
      formatCodePathWithParameters("swift", "CheckoutTests.CartTest/addsItem", [
        { name: "sku", type: "String", value: null },
      ]),
      "CheckoutTests.CartTest/addsItem(nil)",
    );
    assert.equal(
      formatCodePathWithParameters("scala", "com.example.CartSpec.addsItem", [
        { name: "qty", type: "Int", value: "2" },
      ]),
      "com.example.CartSpec.addsItem(2)",
    );
    assert.equal(
      formatCodePathWithParameters(
        "dart",
        "package:checkout/cart_test.dart > adds item",
        [{ name: "sku", type: "String", value: "A1" }],
      ),
      'package:checkout/cart_test.dart > adds item("A1")',
    );
    assert.equal(
      formatCodePathWithParameters("elixir", "Checkout.CartTest > adds item", [
        { name: "sku", type: "String", value: null },
      ]),
      "Checkout.CartTest > adds item(nil)",
    );
    assert.equal(formatCodePathWithParameters("java", path, []), path);
    assert.equal(formatCodePathWithParameters("", path, parameters), path);
  });

  it("rejects a path without a language and empty segments", () => {
    assert.throws(
      () => normalizeCodePath({ codePath: "com.example.CartTest" }),
      CodePathError,
    );
    assert.throws(
      () =>
        normalizeCodePath({ codeLanguage: "java", codePath: "com..example" }),
      CodePathError,
    );
    assert.throws(
      () => normalizeCodePath({ codeLanguage: "cobol", codePath: "a.b" }),
      CodePathError,
    );
  });
});
