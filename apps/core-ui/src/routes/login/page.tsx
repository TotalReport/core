import { AuthPageShell } from "@/components/auth/auth-page-shell.js";
import { useAuth } from "@/components/providers/auth-provider.jsx";
import { Button } from "@/components/ui/button.js";
import { Input } from "@/components/ui/input.js";
import { Label } from "@/components/ui/label.js";
import { Link, useNavigate } from "@modern-js/runtime/router";
import { FormEvent, useState } from "react";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    navigate("/launches", { replace: true });
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.ok) {
      navigate("/launches", { replace: true });
      return;
    }

    if (result.reason === "invalid_credentials") {
      setError("Invalid email or password.");
      return;
    }
    if (result.reason === "forbidden") {
      setError(
        "Your account is not active or your email is not verified yet.",
      );
      return;
    }
    setError("Login failed. Please try again.");
  };

  return (
    <AuthPageShell
      title="Sign in"
      description="Access launches, history, and test reports."
      footer={
        <>
          No account?{" "}
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            to="/register"
          >
            Create one
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <Button className="w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </AuthPageShell>
  );
}
