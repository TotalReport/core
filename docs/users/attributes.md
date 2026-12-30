---

## title: Attributes
description: Filter launches, tests, and artifacts by labels
audience: users

# Attributes

An attribute is a label on a [launch](./launches.md), a [test](./tests.md), or an artifact. Each team chooses the attributes that match its process. Users then filter those records by the attributes.

Each attribute has a value. The key is optional. Examples are `env=staging`, `owner=qa`, and `nightly`. An attribute without a key is a keyless attribute.

Launches, tests, and artifacts each keep their own attributes. A label on a launch is a launch attribute. A label on a test is a test attribute. A label on an artifact is an artifact attribute.

## Business value

### Filter records by the labels that the team needs

Each team can set the attributes of a launch, a test, or an artifact to match its process. Examples are the environment, the release, the suite or the browser.

Users then filter launches, tests, and artifacts by those labels. A list, a saved filter, or a dashboard widget can keep only the records that have the selected attributes. Thus, each team can find the records that matter for its own work.

## Find records by attributes

### Launches

1. Open **Launches**.
2. Select **Add filter**.
3. Select **Attributes**.
4. Enter a value. Leave **Key (optional)** empty for a keyless attribute such as `nightly`.
5. Select **Add** and the attribute label.
6. Repeat the last two steps when the list must match more than one attribute.

You can also select an attribute on a launch in the list. Total Report then adds that attribute to the filter.

### Tests

1. Open **Tests**, **Behaviors**, or **Packages**.
2. Select **Add filter**.
3. To keep records from launches with given attributes, select **Launch attributes** in the **Launch** group.
4. To keep records with given test attributes, select **Attributes**.
5. Enter the attributes in the same way as on **Launches**.

On **Tests**, **Behaviors**, and **Packages**, you can also select an attribute on a test. Total Report then adds that test attribute to the filter.

The list shows records that have every selected attribute. Matching is exact and keeps uppercase and lowercase. `env=prod` matches only that key and value.

## Keys, values, and keyless attributes

An attribute with a key names the kind of label and its value. Use `env=staging` when you later want every launch of that environment.

A keyless attribute is only a value, such as `nightly` or `smoke`. Use it when the label itself is enough.

One key can have more than one value on the same record. A launch can have `browser=chrome` and `browser=firefox`. Total Report stores the same pair on one record only once.

A filter `env=prod` matches only that key and value. A filter `nightly` matches only the keyless attribute `nightly`. The keyless attribute `prod` is a different label from `env=prod`. The attribute `schedule=nightly` is a different label from `nightly`.

While you type a filter, Total Report suggests keys and values that records already use. Launch suggestions list launch attributes. Test suggestions list test attributes. The suggestions keep the stored spelling. The filter still matches that spelling exactly.

## Review attributes

- On **Launches**, each launch shows its attributes. Select a launch to see them on the details page under **Attributes**.
- On **Tests**, each test shows its attributes. The details page lists them under **Attributes**.
- On **Behaviors** and **Packages**, a test shows its attributes in the tree.
- On a test, each artifact shows its own attributes. Those attributes belong to the artifact.

You cannot add or change attributes in the UI.

Dashboard widgets such as **Unique test status counts**, **Status dynamics**, and **Status transitions** can filter tests by attributes. A saved filter can store attribute criteria for launches and for tests.

## Publish attributes

CI pipelines and other clients send attributes through the API with each launch, test, and artifact.

We recommend the same keys and values in all pipelines. Examples are `env`, `release`, and `owner`. Records from different pipelines then stay filterable together.

Put conditions of the whole run on the launch. Put labels of one record on that test or artifact. Send a launch attribute on a test only when that label also describes the test.

Send attributes when you create a launch, a test, or an artifact. Later, a client can replace the full set of attributes of a launch or a test through the API. An empty set removes all attributes of that record. Artifact attributes stay as they were at creation.
