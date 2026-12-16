import { useNavigate } from '@modern-js/runtime/router';
import { ThemeToggle } from '@/components/app-shell/theme-toggle.js';
import { useAuth } from '@/components/providers/auth-provider.jsx';
import { useTheme } from '@/components/providers/theme-provider.js';
import { Button } from '@/components/ui/button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card.js';
import { Label } from '@/components/ui/label.js';
import { AttachmentStorageSettings } from '@/containers/settings/attachment-storage-settings.jsx';

export default function Settings() {
  const { user, logout } = useAuth();
  const { theme, resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Account, appearance, and attachment storage.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>
              Signed-in user for this browser session.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="font-medium">Email:</span> {user?.email}
            </p>
            {user?.name && (
              <p>
                <span className="font-medium">Name:</span> {user.name}
              </p>
            )}
            <p>
              <span className="font-medium">Email verified:</span>{' '}
              {user?.isEmailVerified ? 'Yes' : 'No'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>
              Choose light, dark, or follow the system preference.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label>Theme</Label>
              <p className="text-sm text-muted-foreground capitalize">
                {theme}
                {theme === 'system' ? ` (${resolvedTheme})` : ''}
              </p>
            </div>
            <ThemeToggle />
          </CardContent>
        </Card>

        <AttachmentStorageSettings />

        <Button variant="outline" onClick={onLogout}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
