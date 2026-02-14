import { useState, useEffect } from "react";
import { useSearch } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Lock, Loader2, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

export default function ConfirmPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const token = params.get("token");

  const [status, setStatus] = useState<"loading" | "valid" | "invalid" | "success">("loading");
  const [tokenInfo, setTokenInfo] = useState<{ email: string; displayName: string; alreadyConfirmed: boolean } | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [invalidMessage, setInvalidMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("invalid");
      setInvalidMessage("No confirmation token provided.");
      return;
    }

    fetch(`/api/auth/confirm?token=${token}`)
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json();
          setInvalidMessage(data.error || "Invalid token.");
          setStatus("invalid");
          return;
        }
        const data = await res.json();
        setTokenInfo(data);
        if (data.alreadyConfirmed) {
          setStatus("success");
        } else {
          setStatus("valid");
        }
      })
      .catch(() => {
        setInvalidMessage("Unable to verify token. Please try again.");
        setStatus("invalid");
      });
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest("POST", "/api/auth/confirm", { token, newPassword });
      const data = await res.json();
      if (data.success) {
        setStatus("success");
      } else {
        setError(data.error || "Failed to set password.");
      }
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center page-gradient px-4">
        <Card className="w-full max-w-md glass-card border-0 shadow-xl">
          <CardContent className="flex items-center justify-center p-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary mr-3" />
            <span className="text-muted-foreground text-lg">Verifying your link...</span>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === "invalid") {
    return (
      <div className="min-h-screen flex items-center justify-center page-gradient px-4">
        <Card className="w-full max-w-md glass-card border-0 shadow-xl">
          <CardContent className="p-8 text-center space-y-4">
            <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
            <h2 className="text-xl font-bold text-foreground">Invalid or Expired Link</h2>
            <p className="text-muted-foreground">{invalidMessage}</p>
            <Button onClick={() => window.location.href = "/"} className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="min-h-screen flex items-center justify-center page-gradient px-4">
        <Card className="w-full max-w-md glass-card border-0 shadow-xl">
          <CardContent className="p-8 text-center space-y-4">
            <CheckCircle className="w-12 h-12 text-emerald-500 mx-auto" />
            <h2 className="text-xl font-bold text-foreground">Account Confirmed!</h2>
            <p className="text-muted-foreground">Your email has been verified and your password has been set. You can now log in to the dashboard.</p>
            <Button onClick={() => window.location.href = "/"} className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white w-full">
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center page-gradient px-4">
      <Card className="w-full max-w-md glass-card border-0 shadow-xl">
        <CardHeader className="text-center pb-2">
          <div className="flex justify-center mb-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center shadow-lg glow-primary">
              <Lock className="w-7 h-7 text-white" />
            </div>
          </div>
          <CardTitle className="text-2xl font-bold text-foreground">Set Your Password</CardTitle>
          <CardDescription className="text-muted-foreground mt-1">
            Welcome, <span className="text-primary font-medium">{tokenInfo?.displayName}</span>!
            <br />
            Choose a password for <span className="text-foreground">{tokenInfo?.email}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="newPassword" className="text-foreground/80">New Password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPassword ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  minLength={6}
                  className="bg-background/60 border-border/50 pr-10"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-foreground/80">Confirm Password</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter your password"
                required
                minLength={6}
                className="bg-background/60 border-border/50"
              />
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Setting Password...
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Confirm & Set Password
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
