import { AuthPageShell } from "@/components/auth/auth-page-shell.js";
import { useAuth } from "@/components/providers/auth-provider.jsx";
import { Button } from "@/components/ui/button.js";
import { Input } from "@/components/ui/input.js";
import { Label } from "@/components/ui/label.js";
import { Link, useNavigate } from "@modern-js/runtime/router";
import { FormEvent, useState } from "react";

export default function RegisterPage() {
  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    navigate("/launches", { replace: true });
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setInfo(null);
    setIsSubmitting(true);

    const result = await register(
      email,
      password,
      name.trim().length > 0 ? name.trim() : undefined,
    );
    setIsSubmitting(false);

    if (!result.ok) {
      if (result.reason === "email_taken") {
        setError("An account with this email already exists.");
        return;
      }
      setError("Registration failed. Please try again.");
      return;
    }

    if (!result.needsLogin) {
      navigate("/launches", { replace: true });
      return;
    }

    setInfo("Account created. Sign in after your email is verified.");
  };

  return (
    <AuthPageShell
      title="Create your account"
      description="Publish and browse test reports for your team."
      footer={
        <>
          Already have an account?{" "}
          <Link
            className="font-medium text-foreground underline-offset-4 hover:underline"
            to="/login"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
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
            autoComplete="new-password"
            minLength={8}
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
        {info && (
          <p className="text-sm text-muted-foreground" role="status">
            {info}
          </p>
        )}
        <Button className="w-full" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthPageShell>
  );
}
