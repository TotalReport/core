import { Navigate, useLocation } from '@modern-js/runtime/router';
import type { PropsWithChildren } from 'react';
import { useAuth } from '@/components/providers/auth-provider.jsx';
import { Skeleton } from '@/components/ui/skeleton.js';

export const RequireAuth = ({ children }: PropsWithChildren) => {
  const { isAuthenticated, isBootstrapping } = useAuth();
  const location = useLocation();

  if (isBootstrapping) {
    return (
      <div className="flex h-screen w-full">
        <div className="flex w-[50px] flex-col gap-3 border-r p-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="mt-auto h-8 w-8 rounded-md" />
        </div>
        <div className="flex flex-1 flex-col gap-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-2/3" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
};
