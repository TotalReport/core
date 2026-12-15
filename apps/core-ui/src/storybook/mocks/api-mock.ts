import { contract } from '@total-report/core-contract/contract';
import type { ClientInferResponseBody } from '@ts-rest/core';
import { delay, HttpResponse, http } from 'msw';

export type StatusResponse = ClientInferResponseBody<
  typeof contract.readTestStatus,
  200
>;
export type StatusGroupResponse = ClientInferResponseBody<
  typeof contract.readTestStatusGroup,
  200
>;
export type TestStepsResponse = ClientInferResponseBody<
  typeof contract.findTestSteps,
  200
>;
export type TestResponse = ClientInferResponseBody<
  typeof contract.readTest,
  200
>;
export type TestEntitiesCountsByStatusesResponse = ClientInferResponseBody<
  typeof contract.findTestEntitiesCountsByStatuses,
  200
>;
export type LaunchResponse = ClientInferResponseBody<
  typeof contract.readLaunch,
  200
>;
export type FindLaunchesResponse = ClientInferResponseBody<
  typeof contract.findLaunches,
  200
>;
export type LaunchesCountResponse = ClientInferResponseBody<
  typeof contract.findLaunchesCount,
  200
>;
export type FindTestsResponseData = ClientInferResponseBody<
  typeof contract.findTests,
  200
>;
export type ReadTestResponseData = ClientInferResponseBody<
  typeof contract.readTest,
  200
>;
export type BusinessTreeResponse = ClientInferResponseBody<
  typeof contract.findBusinessTree,
  200
>;
export type TestEntity = FindTestsResponseData['items'][0];

type JsonBody = Record<string, unknown> | unknown[] | null;

function matchQuery(
  url: URL,
  expected: Record<string, string | number | boolean | undefined>,
) {
  for (const [key, value] of Object.entries(expected)) {
    if (value === undefined) continue;
    if (url.searchParams.get(key) !== String(value)) return false;
  }
  return true;
}

/**
 * Contract-aware MSW helpers. Prefer path + optional query predicates over
 * brittle full-URL string equality so stories survive extra query params.
 */
export class ApiMock {
  baseUrl = 'http://localhost:3030';

  private url(path: string) {
    return `${this.baseUrl}${path}`;
  }

  private idPath(template: string, id: string) {
    return this.url(template.replace(':id', id));
  }

  readTestStatus(statusId: string, response: StatusResponse) {
    return http.get(this.idPath(contract.readTestStatus.path, statusId), () =>
      HttpResponse.json(response),
    );
  }

  readTestStatusCustom(
    statusId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath(contract.readTestStatus.path, statusId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestStatusInfinite(statusId: string) {
    return http.get(
      this.idPath(contract.readTestStatus.path, statusId),
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  readTestStatusGroup(statusGroupId: string, response: StatusGroupResponse) {
    return http.get(
      this.idPath(contract.readTestStatusGroup.path, statusGroupId),
      () => HttpResponse.json(response),
    );
  }

  readTestStatusGroupCustom(
    statusGroupId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(
      this.idPath(contract.readTestStatusGroup.path, statusGroupId),
      () => HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestStatusGroupInfinite(statusGroupId: string) {
    return http.get(
      this.idPath(contract.readTestStatusGroup.path, statusGroupId),
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findTestSteps(testId: string, response: TestStepsResponse) {
    return http.get(this.url(contract.findTestSteps.path), ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      return HttpResponse.json(response);
    });
  }

  findTestStepsCustom(
    testId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url(contract.findTestSteps.path), ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findTestStepsInfinite(testId: string) {
    return http.get(
      this.url(contract.findTestSteps.path),
      async ({ request }) => {
        const url = new URL(request.url);
        if (!matchQuery(url, { testId })) return;
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findTestEntitiesCountsByStatuses(
    filters: { distinct?: boolean; launchId?: string } | undefined,
    response: TestEntitiesCountsByStatusesResponse,
  ) {
    return http.get(
      this.url(contract.findTestEntitiesCountsByStatuses.path),
      ({ request }) => {
        const url = new URL(request.url);
        if (
          !matchQuery(url, {
            distinct: filters?.distinct ?? false,
            launchId: filters?.launchId,
          })
        ) {
          return;
        }
        return HttpResponse.json(response);
      },
    );
  }

  findTestEntitiesCountsByStatusesCustom(
    filters: { distinct?: boolean; launchId?: string } | undefined,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(
      this.url(contract.findTestEntitiesCountsByStatuses.path),
      ({ request }) => {
        const url = new URL(request.url);
        if (
          !matchQuery(url, {
            distinct: filters?.distinct ?? false,
            launchId: filters?.launchId,
          })
        ) {
          return;
        }
        return HttpResponse.json(responseBody, { status: responseCode });
      },
    );
  }

  findTestEntitiesCountsByStatusesInfinite(
    filters: { distinct?: boolean; launchId?: string } | undefined,
  ) {
    return http.get(
      this.url(contract.findTestEntitiesCountsByStatuses.path),
      async ({ request }) => {
        const url = new URL(request.url);
        if (
          !matchQuery(url, {
            distinct: filters?.distinct ?? false,
            launchId: filters?.launchId,
          })
        ) {
          return;
        }
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  readTest(testId: string, response: TestResponse) {
    return http.get(this.idPath(contract.readTest.path, testId), () =>
      HttpResponse.json(response),
    );
  }

  readTestCustom(
    testId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath(contract.readTest.path, testId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestInfinite(testId: string) {
    return http.get(this.idPath(contract.readTest.path, testId), async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  readLaunch(launchId: string, response: LaunchResponse) {
    return http.get(this.idPath(contract.readLaunch.path, launchId), () =>
      HttpResponse.json(response),
    );
  }

  readLaunchCustom(
    launchId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath(contract.readLaunch.path, launchId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readLaunchInfinite(launchId: string) {
    return http.get(
      this.idPath(contract.readLaunch.path, launchId),
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findLaunchesCount(_filters: object, response: LaunchesCountResponse) {
    return http.get(this.url(contract.findLaunchesCount.path), () =>
      HttpResponse.json(response),
    );
  }

  findLaunches(
    filters:
      | { limit?: number; offset?: number; 'title~cnt'?: string }
      | undefined,
    response: FindLaunchesResponse,
  ) {
    return http.get(this.url(contract.findLaunches.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          limit: filters?.limit ?? 25,
          offset: filters?.offset ?? 0,
          'title~cnt': filters?.['title~cnt'],
        })
      ) {
        return;
      }
      return HttpResponse.json(response);
    });
  }

  findLaunchesInfinite(filters: {
    limit?: number;
    offset?: number;
    'title~cnt'?: string;
  }) {
    return http.get(
      this.url(contract.findLaunches.path),
      async ({ request }) => {
        const url = new URL(request.url);
        if (
          !matchQuery(url, {
            limit: filters.limit ?? 25,
            offset: filters.offset ?? 0,
            'title~cnt': filters['title~cnt'],
          })
        ) {
          return;
        }
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findLaunchesCustom(
    filters:
      | { limit?: number; offset?: number; 'title~cnt'?: string }
      | undefined,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url(contract.findLaunches.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          limit: filters?.limit ?? 25,
          offset: filters?.offset ?? 0,
          'title~cnt': filters?.['title~cnt'],
        })
      ) {
        return;
      }
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findTestEntities(
    filters:
      | {
          limit?: number;
          offset?: number;
          launchId?: string;
          'title~cnt'?: string;
        }
      | undefined,
    response: FindTestsResponseData,
  ) {
    return http.get(this.url(contract.findTests.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          limit: filters?.limit ?? 25,
          offset: filters?.offset ?? 0,
          launchId: filters?.launchId,
          'title~cnt': filters?.['title~cnt'],
        })
      ) {
        return;
      }
      return HttpResponse.json(response);
    });
  }

  findTestEntitiesInfinite(filters: {
    limit?: number;
    offset?: number;
    launchId?: string;
    'title~cnt'?: string;
  }) {
    return http.get(this.url(contract.findTests.path), async ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          limit: filters.limit ?? 25,
          offset: filters.offset ?? 0,
          launchId: filters.launchId,
          'title~cnt': filters['title~cnt'],
        })
      ) {
        return;
      }
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findTestEntitiesCustom(
    filters:
      | {
          limit?: number;
          offset?: number;
          launchId?: string;
          'title~cnt'?: string;
        }
      | undefined,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url(contract.findTests.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          limit: filters?.limit ?? 25,
          offset: filters?.offset ?? 0,
          launchId: filters?.launchId,
          'title~cnt': filters?.['title~cnt'],
        })
      ) {
        return;
      }
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findLaunchesCountCustom(
    _filters: object,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url(contract.findLaunchesCount.path), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  findLaunchesCountInfinite(_filters: object) {
    return http.get(this.url(contract.findLaunchesCount.path), async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findBusinessTree(
    response: BusinessTreeResponse,
    filters: { uniqueness?: string; businessPathPrefix?: string } = {},
  ) {
    return http.get(this.url(contract.findBusinessTree.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          uniqueness: filters.uniqueness ?? 'params',
          businessPathPrefix: filters.businessPathPrefix,
        })
      ) {
        return;
      }
      return HttpResponse.json(response);
    });
  }

  findBusinessTreeInfinite(
    filters: { uniqueness?: string; businessPathPrefix?: string } = {},
  ) {
    return http.get(
      this.url(contract.findBusinessTree.path),
      async ({ request }) => {
        const url = new URL(request.url);
        if (
          !matchQuery(url, {
            uniqueness: filters.uniqueness ?? 'params',
            businessPathPrefix: filters.businessPathPrefix,
          })
        ) {
          return;
        }
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findBusinessTreeCustom(
    responseCode: number,
    responseBody: JsonBody = null,
    filters: { uniqueness?: string; businessPathPrefix?: string } = {},
  ) {
    return http.get(this.url(contract.findBusinessTree.path), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          uniqueness: filters.uniqueness ?? 'params',
          businessPathPrefix: filters.businessPathPrefix,
        })
      ) {
        return;
      }
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }
}

/** Shared singleton for Storybook handlers and fixtures. */
export const apiMock = new ApiMock();
