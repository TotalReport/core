# Getting started

Install Total Report, sign in, and publish a launch. The product itself is described in [`motivation.md`](./motivation.md).

## Prerequisites

- Docker and Docker Compose
- A CI job that produces a JUnit report

PostgreSQL is included in Compose.

## Install

```shell
docker compose up -d
```

Open the UI, and the API on the port in `CORE_SERVICE_PORT`.

## First user

1. Register an account.
2. Verify the email.
3. Log in. Protected routes require a verified, active user.

## First launch

1. Run the CI job so it produces a JUnit report.
2. Publish that report to the API.
3. Open **Launches** and confirm the launch is there. See [Launches](./users/launches.md) and [Attributes](./users/attributes.md).

## History

1. Open a launch, then a test. See [Tests](./users/tests.md) and [Statuses](./users/statuses.md).
2. Read the test case id on the test. See [Uniqueness](./users/tests.md#uniqueness).
3. Open **History** for that test case.

## Configuration

| Variable            | Purpose                                          |
| ------------------- | ------------------------------------------------ |
| `CORE_SERVICE_PORT` | API port                                         |
| `AUTH_SECRET`       | Signing secret. Change it for a real deployment. |
| `DB_URL`            | PostgreSQL connection                            |

## Troubleshooting

- **401 or 403** — the user is inactive, or the email is not verified.
- **No launches** — check the publisher and the API URL.
- **Empty history** — earlier launches need the same test case id.
