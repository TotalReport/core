# Feature: Code path

Tests can declare a **code path** — where the test lives in source — alongside the business path. Business path is a product taxonomy (`Checkout/Cart`). Code path is the code location, and the notation depends on the language.

The API stores the **original** path. On write it is split into a **head** (everything before the method) and a **method**. The code tree walks the head. The method is the leaf label, in place of the test title.

Separators, the method rule, and argument formatting are a notation. The shipped notations are `DEFAULT_CODE_LANGUAGES` in `packages/core-schema/src/constants.ts` and are seeded like the default statuses: a missing language is inserted, and an existing one keeps its settings while its label is refreshed. A user adds another language through `POST /v1/code-languages`.

`codeLanguage` on a test is that catalog id. An empty string means the test has no code location.

## Shape

- Both `codeLanguage` and `codePath` are optional. Omit both, or send both empty, for no code location (a root-level leaf in the code tree).
- Setting only one of them is rejected.
- `codeLanguage` is one of: `java`, `python`, `javascript`, `go`, `rust`, `c`, `cpp`, `dotnet`, `kotlin`, `php`, `ruby`, `swift`, `scala`, `dart`, `elixir`.
- The response `codePath` is the original string, trimmed. `#`, `+`, parameter lists, and indexes stay as they were sent.
- The head is stored separately as canonical segments joined by `/`, so prefix browsing does not depend on the language's separators. A `/` or `\` inside a head segment is escaped.
- The method is stored separately and is the leaf name. Go subtests stay in that label (`TestCart/adds_item`).
- Limits: at most 32 segments, 256 characters each, 2048 characters for the whole path, 1024 for the method. Parameter lists (`(...)`) and trailing indexes (`[...]`) are ignored while splitting, and remain in the stored path. Test arguments stay on the test and are rendered onto the path in the detail view.

A tree prefix is head-only. `com.example.checkout.CartTest` is the class branch, not a path whose last segment is a method. The method appears when that prefix is expanded.

Code path is not a correlation key. The same logical test across launches is still `correlationId` plus argument hashes.

## Notations

| Language     | Original path                                      | Head                               | Method               |
| ------------ | -------------------------------------------------- | ---------------------------------- | -------------------- |
| `java`       | `com.example.checkout.CartTest#addsItem`           | `com.example.checkout.CartTest`    | `addsItem`           |
| `python`     | `tests/test_checkout.py::TestCart::test_adds_item` | `tests/test_checkout.py::TestCart` | `test_adds_item`     |
| `javascript` | `src/checkout/cart.test.ts > Cart > adds item`     | `src/checkout/cart.test.ts > Cart` | `adds item`          |
| `go`         | `github.com/org/repo/checkout.TestCart/adds_item`  | `github.com/org/repo/checkout`     | `TestCart/adds_item` |
| `rust`       | `checkout::cart::tests::adds_item`                 | `checkout::cart::tests`            | `adds_item`          |
| `c`          | `tests/test_cart.c:test_adds_item`                 | `tests/test_cart.c`                | `test_adds_item`     |
| `cpp`        | `checkout::CartTest::AddsItem`                     | `checkout::CartTest`               | `AddsItem`           |
| `dotnet`     | `Checkout.Tests.CartTests+Nested.AddsItem`         | `Checkout.Tests.CartTests.Nested`  | `AddsItem`           |
| `kotlin`     | `com.example.checkout.CartTest.addsItem`           | `com.example.checkout.CartTest`    | `addsItem`           |
| `php`        | `Tests\Checkout\CartTest::addsItem`                | `Tests\Checkout\CartTest`          | `addsItem`           |
| `ruby`       | `spec/cart_spec.rb > Cart > adds an item`          | `spec/cart_spec.rb > Cart`         | `adds an item`       |
| `swift`      | `CheckoutTests.CartTest/addsItem`                  | `CheckoutTests.CartTest`           | `addsItem`           |
| `scala`      | `com.example.checkout.CartSpec.adds item`          | `com.example.checkout.CartSpec`    | `adds item`          |
| `dart`       | `package:checkout/cart_test.dart > Cart > adds item` | `package:checkout/cart_test.dart > Cart` | `adds item`    |
| `elixir`     | `Checkout.CartTest > adds item`                    | `Checkout.CartTest`                | `adds item`          |

`javascript` covers JavaScript and TypeScript. A `/` inside a test title stays in the method (`adds/removes item`). `cpp` is C++. `dotnet` is C# and other .NET languages that use `Namespace.Type.Method`. `kotlin` uses the same separators as Java. `php` keeps `\` in a namespace head and `::` after a `.php` file. `ruby` and `dart` keep prose test names after ` > `; Ruby also accepts `spec/cart_spec.rb:adds an item`. `swift` is an XCTest identifier (`Module.Class/method`). `scala` uses `.` until a `/` or `::` appears, so a file stays `CartSpec.scala`. `elixir` uses `.` for the module and ` > ` before the test name.

Java `/` is a separator for the type path (`com/example/CartTest`), not a source root such as `src/test/java`. Go splits a path element on `.` only when the right side starts with `Test`, `Benchmark`, `Example`, or `Fuzz`, so `github.com` stays one segment.

Python uses `::` and `/` when they are present, and `.` otherwise. C++ uses `::`, `/`, and `:` when they are present, and `.` for a GoogleTest name (`CartSuite.AddsItem`). The original string is still what gets stored.

## Parameters

The code tree does not branch on parameter values. Detail view appends the test's `arguments` to the original path, using the same notation table:

| Language     | Shown as                                                          |
| ------------ | ----------------------------------------------------------------- |
| `java`       | `addsItem(java.lang.String sku = "A1", int qty = 2)`              |
| `python`     | pytest `[A1-2]` on a node id; `("A1", 2)` on a dotted module path |
| `javascript` | `adds item("A1", 2)`                                              |
| `go`         | `TestCart("A1", nil)`                                             |
| `rust`       | `adds_item("A1", 2)`                                              |
| `c`          | `test_adds_item("A1", NULL)`                                      |
| `cpp`        | `AddsItem("A1", nullptr)`                                         |
| `dotnet`     | `AddsItem(sku: "A1", qty: 2)`                                     |

External arguments stay in their own list. They are launch or environment data, not the test call.

## vs other fields

| Field                       | Role                                                                |
| --------------------------- | ------------------------------------------------------------------- |
| `title`                     | Display name when the test has no code location                     |
| `businessPath`              | Product taxonomy for the business tree                              |
| `codeLanguage` + `codePath` | Original source location                                            |
| method                      | Leaf label in the code tree                                         |
| Correlation IDs / hashes    | Same logical test across launches — **not** derived from `codePath` |

## Tree API

`GET /v1/tests/code-tree` returns **one level** of children for a filtered test set:

- Same filters as `GET /v1/tests` (attributes, `launchId`, statuses, …) except `distinct` — **no** pagination.
- **Always unique**: `uniqueness` is `params` (default) or `overall`, same rules as the business tree.
- `codeLanguage` and `codePathPrefix` select the parent:
  - both omitted — root. Branches are languages. Tests with no code path are leaves named by title.
  - `codeLanguage` set and prefix empty — first head segments of that language. A path that is only a method is a leaf here.
  - both set — next head segment under that prefix. The prefix is the head in the language's notation (`com.example`, not `com/example`), and it does not include the method.
- When the prefix equals a test's head, the node is a test. Its `name` is the method. Its `codePath` is the original path. It includes `entityType`, `startedTimestamp`, and `attributes` sorted by label (`key=value`, or the bare value when there is no key).
- A prefix without a language is rejected.
- Branch `name` is the next head segment, or the language id at the root. Branch `codePath` is the prefix to send when expanding.

The Code page (`/code`) loads the root first, then expands a language, then expands each head `codePath`, until the method leaves.
