import { Link } from '@modern-js/runtime/router';
import type { ReadTestResponse } from '@total-report/core-contract/client';
import {
  builtinCodeLanguageCatalog,
  type CodeLanguageNotation,
  codeLanguageCatalog,
  formatCodeRefWithParameters,
} from '@total-report/core-contract/code-path';
import { format } from 'date-fns';
import { ChevronDown } from 'lucide-react';
import { AttributeBadges } from '@/components/ui/attribute-badges.js';
import { Button } from '@/components/ui/button.jsx';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible.jsx';
import { Separator } from '@/components/ui/separator.js';
import { DetailPageLayout } from '@/containers/detail/detail-page-layout.js';
import { EntityAuditFields } from '@/containers/detail/entity-audit.js';
import { MetaField, MetaGrid } from '@/containers/detail/meta-grid.js';
import { useFindCodeLanguages } from '@/hooks/api/code-languages/use-find-code-languages.js';
import { useReadTest } from '@/hooks/api/tests/use-read-test.js';
import { buildTestsIdentityFilterPath } from '@/lib/test-statistics-utils.js';
import { TestDetailsArtifacts } from './test-details-artifacts.jsx';
import { TestDetailsAttachments } from './test-details-attachments.jsx';
import { TestDetailsIssues } from './test-details-issues.jsx';
import { TestDetailsStatus } from './test-details-status.jsx';
import { TestDetailsSteps } from './test-details-steps.jsx';

const metaLinkClassName =
  'font-medium break-all underline-offset-4 hover:underline';

const codeLanguageLabel = (
  language: string,
  notations: ReadonlyMap<string, CodeLanguageNotation>,
) => {
  const label = notations.get(language)?.label;
  if (label === undefined) {
    return null;
  }
  return (
    <span className="text-muted-foreground">
      {label}
      {' · '}
    </span>
  );
};

type TestDetailsProps = {
  entityId: string;
};

export const TestDetails = ({ entityId }: TestDetailsProps) => {
  const testQuery = useReadTest({
    testId: entityId,
  });

  return (
    <DetailPageLayout
      isPending={testQuery.isPending}
      isError={testQuery.isError}
      onRetry={() => {
        testQuery.refetch();
      }}
      contentClassName="p-6"
    >
      {testQuery.data ? <TestDetailsContent test={testQuery.data} /> : null}
    </DetailPageLayout>
  );
};

function TestDetailsContent({
  test,
}: {
  test: NonNullable<ReturnType<typeof useReadTest>['data']>;
}) {
  const languagesQuery = useFindCodeLanguages();
  const notations = languagesQuery.data
    ? codeLanguageCatalog(languagesQuery.data.items)
    : builtinCodeLanguageCatalog();
  const { testCaseId, parametersHash, externalParametersHash } = test.body;
  const correlationHref = testCaseId
    ? buildTestsIdentityFilterPath({ testCaseId })
    : null;
  const uniqueParamsHref =
    testCaseId && parametersHash
      ? buildTestsIdentityFilterPath({ testCaseId, parametersHash })
      : null;
  const uniqueOverallHref =
    testCaseId && parametersHash && externalParametersHash
      ? buildTestsIdentityFilterPath({
          testCaseId,
          parametersHash,
          externalParametersHash,
        })
      : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold">{test.body.name}</h2>
        <TestDetailsStatus statusId={test.body.statusId} />
      </div>

      {(uniqueParamsHref || uniqueOverallHref) && (
        <p className="text-sm text-muted-foreground">
          History
          {uniqueParamsHref ? (
            <>
              {' · '}
              <Link
                to={uniqueParamsHref}
                title="Same correlation ID and parameters hash"
                className="text-foreground underline-offset-4 hover:underline"
              >
                Same params
              </Link>
            </>
          ) : null}
          {uniqueOverallHref ? (
            <>
              {' · '}
              <Link
                to={uniqueOverallHref}
                title="Same correlation ID, parameters hash, and external parameters hash"
                className="text-foreground underline-offset-4 hover:underline"
              >
                Same overall
              </Link>
            </>
          ) : null}
        </p>
      )}

      <Separator />

      <MetaGrid>
        <MetaField label="ID">{test.body.id}</MetaField>
        <MetaField label="Launch">
          <Link
            to={`/launches/${test.body.launchId}`}
            className="underline-offset-4 hover:underline"
          >
            {test.body.launchId}
          </Link>
        </MetaField>
        <MetaField label="Type">
          {entityTypeToText(test.body.entityType)}
        </MetaField>
        {test.body.behavior ? (
          <MetaField label="Behaviors">{test.body.behavior}</MetaField>
        ) : null}
        <MetaField label="Started">
          {format(new Date(test.body.startedTimestamp), 'PPpp')}
        </MetaField>
        {test.body.finishedTimestamp && (
          <MetaField label="Finished">
            {format(new Date(test.body.finishedTimestamp), 'PPpp')}
          </MetaField>
        )}
        <EntityAuditFields entity={test.body} />
        {testCaseId && correlationHref ? (
          <MetaField label="Test case ID">
            <Link
              to={correlationHref}
              title="Tests with this test case ID"
              className={metaLinkClassName}
            >
              {testCaseId}
            </Link>
          </MetaField>
        ) : null}
        {parametersHash ? (
          <MetaField label="Parameters hash">
            {uniqueParamsHref ? (
              <Link
                to={uniqueParamsHref}
                title="Tests with this test case ID and parameters hash"
                className={metaLinkClassName}
              >
                {parametersHash}
              </Link>
            ) : (
              <span className="break-all">{parametersHash}</span>
            )}
          </MetaField>
        ) : null}
        {externalParametersHash ? (
          <MetaField label="External parameters hash">
            {uniqueOverallHref ? (
              <Link
                to={uniqueOverallHref}
                title="Tests with this test case ID, parameters hash, and external parameters hash"
                className={metaLinkClassName}
              >
                {externalParametersHash}
              </Link>
            ) : (
              <span className="break-all">{externalParametersHash}</span>
            )}
          </MetaField>
        ) : null}
      </MetaGrid>

      {test.body.codeRef ? (
        <div className="text-sm">
          <p className="text-muted-foreground">Code ref</p>
          <div className="mt-1 overflow-auto rounded bg-muted p-2 font-mono text-xs break-all">
            {codeLanguageLabel(test.body.language, notations)}
            {formatCodeRefWithParameters(
              test.body.language,
              test.body.codeRef,
              test.body.parameters,
              notations,
            )}
          </div>
        </div>
      ) : null}
      {renderArguments('Parameters', test.body.parameters ?? [])}
      {renderArguments(
        'External parameters',
        test.body.externalParameters ?? [],
      )}
      {test.body.attributes.length > 0 && (
        <div>
          <p className="pb-2 text-muted-foreground">Attributes</p>
          <AttributeBadges attributes={test.body.attributes} />
        </div>
      )}
      <TestDetailsSteps testId={test.body.id} />
      <TestDetailsArtifacts testId={test.body.id} />
      <TestDetailsAttachments testId={test.body.id} />
      <TestDetailsIssues testId={test.body.id} />
    </div>
  );
}

const entityTypeToText = (entityType: 'beforeTest' | 'test' | 'afterTest') => {
  switch (entityType) {
    case 'beforeTest':
      return 'Before Test';
    case 'test':
      return 'Test';
    case 'afterTest':
      return 'After Test';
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
          <p className="mt-1 text-xs text-muted-foreground">None</p>
        ) : (
          <div className="mt-1 overflow-auto rounded bg-muted p-2 font-mono text-xs">
            {testArguments.map(argument => (
              <div key={argument.name} className="mb-2 last:mb-0">
                <p>
                  <span className="text-muted-foreground">Argument </span>
                  <span className="text-foreground">{argument.name}</span>{' '}
                  <span className="text-muted-foreground">of type</span>{' '}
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
  if (count === 0) return 'none';
  return `${count}`;
};

type TestArgument = NonNullable<ReadTestResponse['parameters']>[0];
