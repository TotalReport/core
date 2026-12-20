import { Outlet, useLocation } from '@modern-js/runtime/router';
import { RequireAuth } from '@/components/auth/require-auth.jsx';
import { AuthProvider } from '@/components/providers/auth-provider.jsx';
import { RestAPIProvider } from '@/components/providers/rest-api-provider.jsx';
import { ThemeProvider } from '@/components/providers/theme-provider.js';
import { Layout as AppLayout } from '@/containers/layout.js';
import { PluginsProvider } from '@/plugins/plugins-provider.jsx';
import '../styles/globals.css';

const AUTH_PATHS = new Set(['/login', '/register']);

export default function Layout() {
  const location = useLocation();
  const isAuthPage = AUTH_PATHS.has(location.pathname);

  return (
    <ThemeProvider>
      <RestAPIProvider>
        <AuthProvider>
          {isAuthPage ? (
            <Outlet />
          ) : (
            <RequireAuth>
              <PluginsProvider>
                <div className="flex h-dvh w-full overflow-hidden">
                  <AppLayout>
                    <Outlet />
                  </AppLayout>
                </div>
              </PluginsProvider>
            </RequireAuth>
          )}
        </AuthProvider>
      </RestAPIProvider>
    </ThemeProvider>
  );
}
