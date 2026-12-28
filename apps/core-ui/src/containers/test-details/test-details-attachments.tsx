import { useEffect, useState } from 'react';
import ErrorRetry from '@/components/ui/error-retry.js';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { EntityAuditInline } from '@/containers/detail/entity-audit.js';
import { useFindTestAttachments } from '@/hooks/api/test-attachments/use-find-test-attachments.js';
import { CORE_SERVICE_BASE_URL } from '@/lib/api-client.js';
import { getAccessToken } from '@/lib/auth-storage.js';
import { cn } from '@/lib/utils.js';

type TestDetailsAttachmentsProps = {
  testId: string | undefined;
  className?: string;
};

export const TestDetailsAttachments = ({
  testId,
  className,
}: TestDetailsAttachmentsProps) => {
  const attachmentsQuery = useFindTestAttachments({
    enabled: testId !== undefined,
    filters: { testId: testId ?? '' },
  });

  if (testId === undefined) {
    return null;
  }

  const isLoading = Boolean(attachmentsQuery.isPending);
  const isError = Boolean(attachmentsQuery.isError);
  const items = attachmentsQuery.data?.body?.items ?? [];

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-center justify-between">
        <p className="text-muted-foreground">
          Attachments
          {!isLoading && !isError ? (
            <span className="ml-2">({items.length})</span>
          ) : null}
        </p>
        {isError ? (
          <ErrorRetry
            onRetry={() => attachmentsQuery.refetch()}
            className="text-xs"
            label={'Err.'}
          />
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
        </div>
      ) : isError ? null : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">No attachments</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map(attachment => (
            <li
              key={attachment.id}
              className="rounded border border-border p-3 text-sm"
            >
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-medium">{attachment.name}</span>
                <span className="text-muted-foreground">
                  {attachment.contentType}
                </span>
                <span className="text-muted-foreground">
                  {attachment.sizeBytes} B
                </span>
              </div>
              <EntityAuditInline entity={attachment} />
              {attachment.contentType.startsWith('image/') ? (
                <AttachmentImagePreview attachmentId={attachment.id} />
              ) : null}
              <button
                type="button"
                className="mt-2 text-sm text-primary underline-offset-4 hover:underline"
                onClick={() =>
                  void downloadAttachment(attachment.id, attachment.name)
                }
              >
                Download
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const AttachmentImagePreview = ({ attachmentId }: { attachmentId: string }) => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;

    void (async () => {
      const blob = await fetchAttachmentBlob(attachmentId);
      if (cancelled || blob === null) {
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    })();

    return () => {
      cancelled = true;
      if (objectUrl !== null) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [attachmentId]);

  if (url === null) {
    return <Skeleton className="mt-2 h-32 w-full max-w-md" />;
  }

  return (
    <img
      src={url}
      alt=""
      className="mt-2 max-h-64 max-w-full rounded border border-border"
    />
  );
};

const fetchAttachmentBlob = async (
  attachmentId: string,
): Promise<Blob | null> => {
  const headers = new Headers();
  const accessToken = getAccessToken();
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const response = await fetch(
    `${CORE_SERVICE_BASE_URL}/v1/test-attachments/${attachmentId}/content`,
    { headers },
  );
  if (!response.ok) {
    return null;
  }
  return await response.blob();
};

const downloadAttachment = async (attachmentId: string, name: string) => {
  const blob = await fetchAttachmentBlob(attachmentId);
  if (blob === null) {
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
};
