import type {
  FindBusinessTreeResponse,
  FindCodeTreeResponse,
  FindLaunchesCountResponse,
  FindLaunchesResponse,
  FindTestArtifactsResponse,
  FindTestEntitiesCountsByStatusesResponse,
  FindTestStepsResponse,
  FindTestsResponse,
  ReadLaunchResponse,
  ReadTestResponse,
  ReadTestStatusGroupResponse,
  ReadTestStatusResponse,
} from '@total-report/core-contract/client';
import { delay, HttpResponse, http } from 'msw';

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
    return this.url(template.replace('{id}', id));
  }

  readTestStatus(statusId: string, response: ReadTestStatusResponse) {
    return http.get(this.idPath('/v1/test-statuses/{id}', statusId), () =>
      HttpResponse.json(response),
    );
  }

  readTestStatusCustom(
    statusId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath('/v1/test-statuses/{id}', statusId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestStatusInfinite(statusId: string) {
    return http.get(
      this.idPath('/v1/test-statuses/{id}', statusId),
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  readTestStatusGroup(
    statusGroupId: string,
    response: ReadTestStatusGroupResponse,
  ) {
    return http.get(
      this.idPath('/v1/test-status-groups/{id}', statusGroupId),
      () => HttpResponse.json(response),
    );
  }

  readTestStatusGroupCustom(
    statusGroupId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(
      this.idPath('/v1/test-status-groups/{id}', statusGroupId),
      () => HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestStatusGroupInfinite(statusGroupId: string) {
    return http.get(
      this.idPath('/v1/test-status-groups/{id}', statusGroupId),
      async () => {
        await delay('infinite');
        return HttpResponse.json({});
      },
    );
  }

  findTestArtifacts(testId: string, response: FindTestArtifactsResponse) {
    return http.get(this.url('/v1/test-artifacts'), ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      return HttpResponse.json(response);
    });
  }

  findTestArtifactsInfinite(testId: string) {
    return http.get(this.url('/v1/test-artifacts'), async ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findTestArtifactsCustom(
    testId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url('/v1/test-artifacts'), ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findTestSteps(testId: string, response: FindTestStepsResponse) {
    return http.get(this.url('/v1/test-steps'), ({ request }) => {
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
    return http.get(this.url('/v1/test-steps'), ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findTestStepsInfinite(testId: string) {
    return http.get(this.url('/v1/test-steps'), async ({ request }) => {
      const url = new URL(request.url);
      if (!matchQuery(url, { testId })) return;
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findTestEntitiesCountsByStatuses(
    filters: { distinct?: boolean; launchId?: string } | undefined,
    response: FindTestEntitiesCountsByStatusesResponse,
  ) {
    return http.get(this.url('/v1/tests/counts/statuses'), ({ request }) => {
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
    });
  }

  findTestEntitiesCountsByStatusesCustom(
    filters: { distinct?: boolean; launchId?: string } | undefined,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url('/v1/tests/counts/statuses'), ({ request }) => {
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
    });
  }

  findTestEntitiesCountsByStatusesInfinite(
    filters: { distinct?: boolean; launchId?: string } | undefined,
  ) {
    return http.get(
      this.url('/v1/tests/counts/statuses'),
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

  findCodeLanguages(response: { items: unknown[] }) {
    return http.get(this.url('/v1/code-languages'), () =>
      HttpResponse.json(response),
    );
  }

  readTest(testId: string, response: ReadTestResponse) {
    return http.get(this.idPath('/v1/tests/{id}', testId), () =>
      HttpResponse.json(response),
    );
  }

  readTestCustom(
    testId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath('/v1/tests/{id}', testId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readTestInfinite(testId: string) {
    return http.get(this.idPath('/v1/tests/{id}', testId), async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  readLaunch(launchId: string, response: ReadLaunchResponse) {
    return http.get(this.idPath('/v1/launches/{id}', launchId), () =>
      HttpResponse.json(response),
    );
  }

  readLaunchCustom(
    launchId: string,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.idPath('/v1/launches/{id}', launchId), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  readLaunchInfinite(launchId: string) {
    return http.get(this.idPath('/v1/launches/{id}', launchId), async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findLaunchesCount(_filters: object, response: FindLaunchesCountResponse) {
    return http.get(this.url('/v1/launches/count'), () =>
      HttpResponse.json(response),
    );
  }

  findLaunches(
    filters:
      | { limit?: number; offset?: number; 'title~cnt'?: string }
      | undefined,
    response: FindLaunchesResponse,
  ) {
    return http.get(this.url('/v1/launches'), ({ request }) => {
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
    return http.get(this.url('/v1/launches'), async ({ request }) => {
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
    });
  }

  findLaunchesCustom(
    filters:
      | { limit?: number; offset?: number; 'title~cnt'?: string }
      | undefined,
    responseCode: number,
    responseBody: JsonBody = null,
  ) {
    return http.get(this.url('/v1/launches'), ({ request }) => {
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
    response: FindTestsResponse,
  ) {
    return http.get(this.url('/v1/tests'), ({ request }) => {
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
    return http.get(this.url('/v1/tests'), async ({ request }) => {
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
    return http.get(this.url('/v1/tests'), ({ request }) => {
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
    return http.get(this.url('/v1/launches/count'), () =>
      HttpResponse.json(responseBody, { status: responseCode }),
    );
  }

  findLaunchesCountInfinite(_filters: object) {
    return http.get(this.url('/v1/launches/count'), async () => {
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findCodeTree(
    response: FindCodeTreeResponse,
    filters: {
      uniqueness?: string;
      codeLanguage?: string;
      codePathPrefix?: string;
    } = {},
  ) {
    return http.get(this.url('/v1/tests/code-tree'), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          uniqueness: filters.uniqueness ?? 'params',
          codeLanguage: filters.codeLanguage,
          codePathPrefix: filters.codePathPrefix,
        })
      ) {
        return;
      }
      return HttpResponse.json(response);
    });
  }

  findCodeTreeInfinite(
    filters: {
      uniqueness?: string;
      codeLanguage?: string;
      codePathPrefix?: string;
    } = {},
  ) {
    return http.get(this.url('/v1/tests/code-tree'), async ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          uniqueness: filters.uniqueness ?? 'params',
          codeLanguage: filters.codeLanguage,
          codePathPrefix: filters.codePathPrefix,
        })
      ) {
        return;
      }
      await delay('infinite');
      return HttpResponse.json({});
    });
  }

  findCodeTreeCustom(
    responseCode: number,
    responseBody: JsonBody = null,
    filters: {
      uniqueness?: string;
      codeLanguage?: string;
      codePathPrefix?: string;
    } = {},
  ) {
    return http.get(this.url('/v1/tests/code-tree'), ({ request }) => {
      const url = new URL(request.url);
      if (
        !matchQuery(url, {
          uniqueness: filters.uniqueness ?? 'params',
          codeLanguage: filters.codeLanguage,
          codePathPrefix: filters.codePathPrefix,
        })
      ) {
        return;
      }
      return HttpResponse.json(responseBody, { status: responseCode });
    });
  }

  findBusinessTree(
    response: FindBusinessTreeResponse,
    filters: { uniqueness?: string; businessPathPrefix?: string } = {},
  ) {
    return http.get(this.url('/v1/tests/business-tree'), ({ request }) => {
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
      this.url('/v1/tests/business-tree'),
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
    return http.get(this.url('/v1/tests/business-tree'), ({ request }) => {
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
