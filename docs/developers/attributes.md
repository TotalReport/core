---
title: Attributes
description: Requirements, data model, API, and storage for attributes
audience: developers
---

# Attributes

An attribute is a label on a launch, a test entity, or a test artifact. Clients use attributes to search those records. Examples are `env=staging`, `owner=qa`, and the keyless attribute `nightly`.

Each entity type has its own attribute set. A filter on launch attributes matches launch attributes only. A filter on test attributes matches test attributes only. A filter on artifact attributes matches artifact attributes only.

For the business value and use, refer to [Attributes for users](../users/attributes.md). For launches, refer to [Launches](./launches.md). For test entities, refer to [Tests](./tests.md).

## Requirements

All subsequent changes must obey these requirements.

- **ATTR-1:** Each attribute must have a `value`. The length of `value` must be 1–256 characters.
- **ATTR-2:** The `key` is optional. When `key` has a value, its length must be 1–256 characters.
- **ATTR-3:** An attribute without a key is a keyless attribute. It is the tag-shaped label, such as `nightly`. The API must not add a separate tags field.
- **ATTR-4:** One entity can have more than one value for the same key.
- **ATTR-5:** The server must store the same `(key, value)` pair on one entity only once.
- **ATTR-6:** Launch attributes, test attributes, and artifact attributes must stay separate. A filter on one of these sets must match only that set.
- **ATTR-7:** Users must be able to filter launches, tests, behaviors, packages, and artifacts by attributes. A record matches only when it has every listed attribute.
- **ATTR-8:** Attribute matching must be exact and must keep uppercase and lowercase.
- **ATTR-9:** `env=prod` must match only that key and value. A bare `nightly` must match only the keyless attribute `nightly`.
- **ATTR-10:** Users must be able to filter test entities by launch attributes. That filter must match the attributes of the launch that contains the test entity.
- **ATTR-11:** An update that includes `attributes` must replace the full set of attributes of that launch or test entity. An empty array must remove all attributes of that record.
- **ATTR-12:** If a create request uses an ID that is already in use, the server must reject the request and keep the stored attributes of that record.
- **ATTR-13:** The server must write a launch, a test entity, or an artifact together with its attributes in one atomic operation. If a creation or update fails, the server must not keep partial data.
- **ATTR-14:** A change of attributes only must still record an update of the launch or the test entity. The server must keep the initial creator and creation time.
- **ATTR-15:** Suggestion lists must return keys and values that the same entity type already uses. Matching in attribute filters must stay exact.
- **ATTR-16:** Only an authenticated, active identity can read or write attributes. A person must have a verified email. Through the API, a plugin user can only read attributes.
- **ATTR-17:** When the server deletes a launch, a test entity, or an artifact, it must delete the attribute links of that record. Other records must stay unchanged.

## Data model

| API field | Description                                                                       |
| --------- | --------------------------------------------------------------------------------- |
| `key`     | Optional. Length: 1–256 characters when present. Omit it for a keyless attribute. |
| `value`   | Mandatory. Length: 1–256 characters.                                              |

The server stores a missing key as an empty string. Responses omit `key` for a keyless attribute.

The server keeps the spelling that the client sends. It does not trim keys or values on create or update.

In an `attr` or `launchAttr` query, the server trims the token. The first `=` separates the key from the value. A token without `=` is a keyless attribute. A token that starts with `=` is also a keyless attribute, and the value is the text after `=`.

Saved filters store attributes as objects with `value` and an optional `key`. Widget config uses the same object shape.

## API

`packages/core-contract/openapi/openapi.yaml` is the primary reference for the API.

Attributes have no endpoints of their own. Clients send them on the parent launch, test entity, or artifact.

| Method and path                            | Operation                         | Behavior                                                           |
| ------------------------------------------ | --------------------------------- | ------------------------------------------------------------------ |
| `POST /v1/launches`                        | `createLaunch`                    | Creates a launch with optional `attributes`.                       |
| `PATCH /v1/launches/{id}`                  | `patchLaunch`                     | Replaces all launch attributes when `attributes` is present.       |
| `POST /v1/tests`                           | `createTest`                      | Creates a test entity with optional `attributes`.                  |
| `PATCH /v1/tests/{id}`                     | `patchTest`                       | Replaces all test attributes when `attributes` is present.         |
| `POST /v1/test-artifacts`                  | `createTestArtifact`              | Creates an artifact. `attributes` is mandatory. Use `[]` for none. |
| `GET /v1/launches/attributes/keys`         | `findLaunchAttributeKeys`         | Returns launch attribute keys.                                     |
| `GET /v1/launches/attributes/values`       | `findLaunchAttributeValues`       | Returns launch attribute values.                                   |
| `GET /v1/tests/attributes/keys`            | `findTestAttributeKeys`           | Returns test attribute keys.                                       |
| `GET /v1/tests/attributes/values`          | `findTestAttributeValues`         | Returns test attribute values.                                     |
| `GET /v1/test-artifacts/attributes/keys`   | `findTestArtifactAttributeKeys`   | Returns artifact attribute keys.                                   |
| `GET /v1/test-artifacts/attributes/values` | `findTestArtifactAttributeValues` | Returns artifact attribute values.                                 |

The API has no operation to change artifact attributes after creation.

### Filtering

These operations accept repeated `attr`:

- `GET /v1/launches`
- `GET /v1/tests`
- `GET /v1/tests/behaviors`
- `GET /v1/tests/packages`
- `GET /v1/tests/counts/statuses`
- `GET /v1/test-artifacts`

`GET /v1/tests`, `GET /v1/tests/behaviors`, and `GET /v1/tests/packages` also accept repeated `launchAttr`. `GET /v1/tests/counts/statuses` does not accept `launchAttr`.

Each `attr` or `launchAttr` value is `key=value` or a bare `value`. The server combines repeated values with AND. An empty token, or a token with an empty value after `=`, returns 400.

```http
GET /v1/launches?attr=env=prod&attr=nightly
GET /v1/tests?launchAttr=env=staging&attr=owner=qa
GET /v1/test-artifacts?typeId=tinybench&attr=bench=parse
```

Saved filters of type `launches` store `attributes`. Saved filters of type `tests` store `attributes` and `launchAttributes`. The server combines those criteria with the other filters through AND.

### Suggestions

Suggestion operations accept `search` and `limit`. Value operations also accept `key`. Omit `key` to list keyless attributes.

- `search` is a case-insensitive prefix. Omit it to list every matching item. `%`, `_`, and `\` are usual characters.
- `limit` defaults to 20. The maximum is 100.
- The response is `{ "items": ["..."] }`. Items are distinct and sorted alphabetically.

A key stays in the suggestion list while at least one record of that entity type uses it.

## Storage

- `core.attributes` is a dictionary of distinct `(key, value)` pairs. Launches, test entities, and artifacts share this dictionary. An empty `key` is a keyless attribute.
- `core.launch_attributes` connects a launch to `core.attributes`. The pair `(launch_id, attribute_id)` is unique.
- `core.test_entity_attributes` connects a test entity to `core.attributes`. The pair `(test_id, attribute_id)` is unique.
- `core.test_artifact_attributes` connects an artifact to `core.attributes`. The pair `(artifact_id, attribute_id)` is unique.
- Deleting a parent record deletes its attribute links. The dictionary rows stay. A dictionary row cannot be deleted while a link refers to it.
- `report.attributes`, `report.launch_attributes`, `report.test_entity_attributes`, and `report.test_artifact_attributes` are read-only views for widget plugins. Join `report.attributes` to read `key` and `value`.

## Implementation

- Dictionary and matching: `AttributeDictionaryDAO` and `LinkedAttributes` in `apps/core-service/src/db/attributes.ts`.
- Per-entity links: `LaunchAttributesDAO` in `apps/core-service/src/db/launch-attributes.ts`, `TestAttributesDAO` in `apps/core-service/src/db/test-attributes.ts`, and `TestArtifactAttributesDAO` in `apps/core-service/src/db/test-artifact-attributes.ts`.
- Query tokens: `parseAttrParam` in `apps/core-service/src/utils/attr.ts`.
- Suggestion routes: `apps/core-service/src/routes/attribute-suggestions.ts`.
- Launch and test writes: `LaunchesDAO` in `apps/core-service/src/db/launches.ts` and `TestsDAO` in `apps/core-service/src/db/tests.ts`. Both write the parent and its attributes in one transaction. An attribute-only patch still updates the parent metadata.
- Artifact writes: `TestArtifactsDAO` in `apps/core-service/src/db/test-artifacts.ts`.
- List and read responses return attributes in link-id order. Behaviors and packages trees sort attributes by the display label.
- UI: `apps/core-ui/src/containers/list-filters/filter-editors.tsx`, `apps/core-ui/src/hooks/api/attributes/use-attribute-suggestions.ts`, and `apps/core-ui/src/components/ui/attribute-badges.tsx`. Launch and test filters request suggestions. Artifact suggestion hooks are not wired in the UI.
- Widgets: default plugins filter tests through `report.test_entity_attributes` and `report.attributes`.
- Integration tests: `test/tests/launches/launch-attributes.test.ts`, `test/tests/tests/test-attributes.test.ts`, `test/tests/tests/launch-attribute-filter.test.ts`, `test/tests/attributes/attribute-suggestions.test.ts`, and `test/tests/artifacts/artifacts.test.ts`.

To change the attribute API, first update the OpenAPI contract. Then generate `core-contract` again. To change stored fields, update `packages/core-schema/src/schema.ts`. Then generate a migration with `core-schema-migrator`.

## TODO

These items are planned work. They are not available now. Before you change attributes, read this section. This applies to developers and AI agents. Make sure that your decisions agree with the planned work. When you complete an item, record the result in the applicable sections above. Then remove the item from this list.

No planned work is recorded.
