import { Button } from "@/components/ui/button.jsx";
import { AttributeBadges } from "@/components/ui/attribute-badges.js";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible.jsx";
import ErrorRetry from "@/components/ui/error-retry.js";
import { Separator } from "@/components/ui/separator.js";
import {
  ReadTestResponseData,
  useReadTest,
} from "@/hooks/api/tests/use-read-test.js";
import { buildTestsIdentityFilterPath } from "@/lib/test-statistics-utils.js";
import { Link } from "@modern-js/runtime/router";
import { format } from "date-fns";
import { ChevronDown } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton.jsx";
import { TestDetailsStatus } from "./test-details-status.jsx";
import { TestDetailsSteps } from "./test-details-steps.jsx";

const metaLinkClassName =
  "font-medium break-all underline-offset-4 hover:underline";

type TestDetailsProps = {
  entityId: string;
};

export const TestDetails = ({ entityId }: TestDetailsProps) => {
  const testQuery = useReadTest({
    testId: entityId,
  });

  if (testQuery.isPending) {
    return (
      <div className="p-6 h-full overflow-auto">
        <div className="flex flex-col gap-6">
          <div>
            <Skeleton className="h-8 w-48" />
            <div className="mt-2">
              <Skeleton className="h-3 w-36" />
            </div>
          </div>

          <Separator />

          <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">ID</p>
              <Skeleton className="h-4 w-20 mt-1" />
            </div>
            <div>
              <p className="text-muted-foreground">Type</p>
              <Skeleton className="h-4 w-24 mt-1" />
            </div>
            <div>
              <p className="text-muted-foreground">Created</p>
              <Skeleton className="h-4 w-40 mt-1" />
            </div>
            <div>
              <p className="text-muted-foreground">Started</p>
              <Skeleton className="h-4 w-40 mt-1" />
            </div>
            <div>
              <p className="text-muted-foreground">Finished</p>
              <Skeleton className="h-4 w-40 mt-1" />
            </div>
            <div>
              <p className="text-muted-foreground">Correlation ID</p>
              <Skeleton className="h-4 w-36 mt-1" />
            </div>
          </div>

          <div>
            <p className="text-muted-foreground">Arguments</p>
            <Skeleton className="h-6 w-full mt-2" />
          </div>
        </div>
      </div>
    );
  }

  if (testQuery.isError) {
    const handleRetry = () => {
      testQuery.refetch();
    };

    return (
      <div className="p-6 h-full flex items-center justify-center">
        <div className="text-center">
          <div className="mt-3">
            <ErrorRetry onRetry={handleRetry} />
          </div>
        </div>
      </div>
    );
  }

  const test = testQuery.data;
  const { correlationId, argumentsHash, externalArgumentsHash } = test.body;
  const correlationHref = correlationId
    ? buildTestsIdentityFilterPath({ correlationId })
    : null;
  const uniqueParamsHref =
    correlationId && argumentsHash
      ? buildTestsIdentityFilterPath({ correlationId, argumentsHash })
      : null;
  const uniqueOverallHref =
    correlationId && argumentsHash && externalArgumentsHash
      ? buildTestsIdentityFilterPath({
          correlationId,
          argumentsHash,
          externalArgumentsHash,
        })
      : null;

  return (
    <div className="p-6 h-full overflow-auto">
      <div className="flex flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold">{test.body.title}</h2>
          <TestDetailsStatus statusId={test.body.statusId} />
        </div>

        {(uniqueParamsHref || uniqueOverallHref) && (
          <p className="text-sm text-muted-foreground">
            History
            {uniqueParamsHref ? (
              <>
                {" · "}
                <Link
                  to={uniqueParamsHref}
                  title="Same correlation ID and arguments hash"
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  Same params
                </Link>
              </>
            ) : null}
            {uniqueOverallHref ? (
              <>
                {" · "}
                <Link
                  to={uniqueOverallHref}
                  title="Same correlation ID, arguments hash, and external arguments hash"
                  className="text-foreground underline-offset-4 hover:underline"
                >
                  Same overall
                </Link>
              </>
            ) : null}
          </p>
        )}

        <Separator />

        <div className="grid grid-cols-[repeat(auto-fit,minmax(270px,1fr))] gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">ID</p>
            <p className="font-medium">{test.body.id}</p>
          </div>
          <div>
            <p className="text-muted-foreground">Launch</p>
            <p className="font-medium">
              <Link
                to={`/launches/${test.body.launchId}`}
                className="underline-offset-4 hover:underline"
              >
                {test.body.launchId}
              </Link>
            </p>
          </div>
          <div>
            <p className="text-muted-foreground">Type</p>
            <p className="font-medium">
              {entityTypeToText(test.body.entityType)}
            </p>
          </div>
          {test.body.businessPath ? (
            <div>
              <p className="text-muted-foreground">Business path</p>
              <p className="font-medium">{test.body.businessPath}</p>
            </div>
          ) : null}
          <div>
            <p className="text-muted-foreground">Started</p>
            <p className="font-medium">
              {format(new Date(test.body.startedTimestamp), "PPpp")}
            </p>
          </div>
          {test.body.finishedTimestamp && (
            <div>
              <p className="text-muted-foreground">Finished</p>
              <p className="font-medium">
                {format(new Date(test.body.finishedTimestamp), "PPpp")}
              </p>
            </div>
          )}
          {correlationId && correlationHref ? (
            <div>
              <p className="text-muted-foreground">Correlation ID</p>
              <Link
                to={correlationHref}
                title="Tests with this correlation ID"
                className={metaLinkClassName}
              >
                {correlationId}
              </Link>
            </div>
          ) : null}
          {argumentsHash ? (
            <div>
              <p className="text-muted-foreground">Arguments hash</p>
              {uniqueParamsHref ? (
                <Link
                  to={uniqueParamsHref}
                  title="Tests with this correlation ID and arguments hash"
                  className={metaLinkClassName}
                >
                  {argumentsHash}
                </Link>
              ) : (
                <p className="font-medium break-all">{argumentsHash}</p>
              )}
            </div>
          ) : null}
          {externalArgumentsHash ? (
            <div>
              <p className="text-muted-foreground">External arguments hash</p>
              {uniqueOverallHref ? (
                <Link
                  to={uniqueOverallHref}
                  title="Tests with this correlation ID, arguments hash, and external arguments hash"
                  className={metaLinkClassName}
                >
                  {externalArgumentsHash}
                </Link>
              ) : (
                <p className="font-medium break-all">
                  {externalArgumentsHash}
                </p>
              )}
            </div>
          ) : null}
        </div>

        {renderArguments("Arguments", test.body.arguments ?? [])}
        {renderArguments(
          "External arguments",
          test.body.externalArguments ?? [],
        )}
        {test.body.attributes.length > 0 && (
          <div>
            <p className="text-muted-foreground pb-2">Attributes</p>
            <AttributeBadges attributes={test.body.attributes} />
          </div>
        )}
        <TestDetailsSteps testId={test.body.id} />
      </div>
    </div>
  );
};

const entityTypeToText = (entityType: "beforeTest" | "test" | "afterTest") => {
  switch (entityType) {
    case "beforeTest":
      return "Before Test";
    case "test":
      return "Test";
    case "afterTest":
      return "After Test";
  }
};

const renderArguments = (label: string, testArguments: TestArgument[]) => {
  return (
    <Collapsible>
      <p className="text-muted-foreground">
        {label} ({renderArgumentsCount(testArguments.length)})
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            size="icon-xs"
            className="ml-1 align-middle"
            aria-label={`Toggle ${label.toLowerCase()}`}
          >
            <ChevronDown />
          </Button>
        </CollapsibleTrigger>
      </p>

      <CollapsibleContent>
        {testArguments.length === 0 ? (
          <p className="text-xs text-muted-foreground mt-1">None</p>
        ) : (
          <div className="font-mono text-xs bg-muted p-2 rounded mt-1 overflow-auto">
            {testArguments.map((argument) => (
              <div key={argument.name} className="mb-2 last:mb-0">
                <p>
                  <span className="text-muted-foreground">Argument </span>
                  <span className="text-foreground">{argument.name}</span>{" "}
                  <span className="text-muted-foreground">of type</span>{" "}
                  <span className="text-foreground">{argument.type}</span>
                  <span className="text-muted-foreground"> has value </span>
                  <span className="text-foreground">{argument.value}</span>
                </p>
              </div>
            ))}
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

const renderArgumentsCount = (count: number) => {
  if (count === 0) return "none";
  return `${count}`;
};

type TestArgument = NonNullable<ReadTestResponseData["arguments"]>[0];
