import type { FindCodeLanguagesResponse } from "@total-report/core-contract/client";
import { findCodeLanguagesOptions } from "@total-report/core-contract/client/react-query";
import { client } from "@/lib/api-client.js";
import { useApiQuery } from "@/lib/use-api-query.js";

export const useFindCodeLanguages = (): FindCodeLanguagesResult => {
  const query = useApiQuery({
    ...findCodeLanguagesOptions({ client }),
  });

  if (query.isPending) {
    return {
      isPending: true,
      isError: false,
      data: null,
    };
  }

  if (query.isError || query.data?.status !== 200) {
    return {
      isPending: false,
      isError: true,
      data: null,
    };
  }

  return {
    isPending: false,
    isError: false,
    data: query.data.body,
  };
};

export type FindCodeLanguagesResult =
  | {
      isPending: true;
      isError: false;
      data: null;
    }
  | {
      isPending: false;
      isError: true;
      data: null;
    }
  | {
      isPending: false;
      isError: false;
      data: FindCodeLanguagesResponse;
    };
