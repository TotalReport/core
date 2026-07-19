import { useAuth } from "@/components/providers/auth-provider.jsx";
import { Button } from "@/components/ui/button.js";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card.js";
import { useNavigate } from "@modern-js/runtime/router";

export default function Settings() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Account and session preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Signed-in user for this browser session.</CardDescription>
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
            <span className="font-medium">Email verified:</span>{" "}
            {user?.isEmailVerified ? "Yes" : "No"}
          </p>
        </CardContent>
      </Card>

      <Button variant="outline" onClick={onLogout}>
        Sign out
      </Button>
    </div>
  );
}
