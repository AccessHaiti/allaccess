import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/components/bigquery-protected";
import { apiRequest } from "@/lib/queryClient";
import {
  Users, UserPlus, Shield, ShieldCheck, Pencil, Trash2, LogOut, BarChart3, Eye, EyeOff, Check, X, Mail, MailCheck, RefreshCw
} from "lucide-react";
import { AVAILABLE_PAGES, ALLOWED_EMAIL_DOMAINS } from "@shared/schema";

interface DashboardUserInfo {
  id: number;
  username: string;
  displayName: string;
  role: string;
  allowedPages: string[];
  isActive: boolean;
  emailConfirmed: boolean;
  createdAt: string;
}

export default function AdminPage() {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<DashboardUserInfo | null>(null);

  const { data: users = [], isLoading } = useQuery<DashboardUserInfo[]>({
    queryKey: ['/api/admin/users'],
  });

  const deleteMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await apiRequest("DELETE", `/api/admin/users/${userId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      toast({ title: "User deleted" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const [resendInfo, setResendInfo] = useState<{ link: string; tempPassword: string; userEmail: string } | null>(null);
  const [resendingUserId, setResendingUserId] = useState<number | null>(null);

  const resendMutation = useMutation({
    mutationFn: async (userId: number) => {
      setResendingUserId(userId);
      const response = await apiRequest("POST", `/api/admin/users/${userId}/resend-invitation`);
      return response.json();
    },
    onSuccess: (data, userId) => {
      setResendingUserId(null);
      const targetUser = users.find(u => u.id === userId);
      if (data.emailSent) {
        toast({ title: "Invitation email resent" });
      } else {
        toast({ title: "Email delivery failed", description: "Copy the link below and share it manually.", variant: "destructive" });
      }
      if (data.confirmationLink) {
        setResendInfo({ link: data.confirmationLink, tempPassword: data.tempPassword, userEmail: targetUser?.username || '' });
      }
    },
    onError: (error: any) => {
      setResendingUserId(null);
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const getPageLabel = (pageId: string) => {
    return AVAILABLE_PAGES.find(p => p.id === pageId)?.label || pageId;
  };

  return (
    <div className="min-h-screen page-gradient">
      <header className="glass-nav sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <span className="text-lg sm:text-xl font-bold tracking-tight cursor-pointer text-foreground hover:text-primary">
                  HTV Group Analytics
                </span>
              </Link>
              <span className="text-muted-foreground text-sm hidden md:inline">/ User Management</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm text-muted-foreground hidden sm:inline">{user?.displayName}</span>
              <Link href="/">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-accent">
                  <BarChart3 className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Button>
              </Link>
              <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 p-2" onClick={() => logout().then(() => window.location.reload())} title="Sign Out">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <Users className="w-6 h-6" />
              User Management
            </h2>
            <p className="text-sm text-muted-foreground mt-1">Create accounts and manage page access for team members</p>
          </div>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button className="bg-blue-600 hover:bg-blue-700">
                <UserPlus className="w-4 h-4 mr-2" />
                Create User
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Create New User</DialogTitle>
              </DialogHeader>
              <UserForm onSuccess={() => { setCreateOpen(false); queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] }); }} />
            </DialogContent>
          </Dialog>
        </div>

        {resendInfo && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-amber-800">Invitation details for {resendInfo.userEmail}. You can share these manually:</p>
              <Button variant="ghost" size="sm" onClick={() => setResendInfo(null)}><X className="w-4 h-4" /></Button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-amber-700 font-medium mb-1">Temporary Password:</p>
                <div className="flex items-center gap-2">
                  <code className="text-sm bg-white px-2 py-1 rounded border flex-1 break-all">{resendInfo.tempPassword}</code>
                  <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(resendInfo.tempPassword); toast({ title: "Password copied" }); }}>Copy</Button>
                </div>
              </div>
              <div>
                <p className="text-xs text-amber-700 font-medium mb-1">Confirmation Link:</p>
                <div className="flex items-center gap-2">
                  <code className="text-xs bg-white px-2 py-1 rounded border flex-1 break-all">{resendInfo.link}</code>
                  <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(resendInfo.link); toast({ title: "Link copied" }); }}>Copy</Button>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4">
          {isLoading ? (
            <Card><CardContent className="p-8 text-center text-gray-500">Loading users...</CardContent></Card>
          ) : users.length === 0 ? (
            <Card><CardContent className="p-8 text-center text-gray-500">No users found. Create your first user above.</CardContent></Card>
          ) : (
            users.map((u) => (
              <Card key={u.id} className={`${!u.isActive ? 'opacity-60' : ''}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {u.role === 'admin' ? (
                            <ShieldCheck className="w-5 h-5 text-amber-500" />
                          ) : (
                            <Shield className="w-5 h-5 text-blue-500" />
                          )}
                          <span className="font-semibold text-lg">{u.displayName}</span>
                        </div>
                        <Badge variant={u.role === 'admin' ? 'default' : 'secondary'} className={u.role === 'admin' ? 'bg-amber-500' : ''}>
                          {u.role}
                        </Badge>
                        {!u.isActive && (
                          <Badge variant="destructive">Disabled</Badge>
                        )}
                      </div>
                      <p className="text-sm text-gray-500">
                        <span className="font-mono">{u.username}</span>
                        {u.emailConfirmed ? (
                          <span className="inline-flex items-center ml-2 text-green-600"><MailCheck className="w-3.5 h-3.5 mr-1" />Confirmed</span>
                        ) : (
                          <span className="inline-flex items-center ml-2 text-amber-600"><Mail className="w-3.5 h-3.5 mr-1" />Pending confirmation</span>
                        )}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {u.allowedPages.map(page => (
                          <Badge key={page} variant="outline" className="text-xs">
                            {getPageLabel(page)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 ml-4">
                      {!u.emailConfirmed && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-blue-600 hover:bg-blue-50"
                          disabled={resendingUserId !== null}
                          onClick={() => resendMutation.mutate(u.id)}
                          title="Resend invitation email"
                        >
                          <RefreshCw className={`w-4 h-4 ${resendingUserId === u.id ? 'animate-spin' : ''}`} />
                        </Button>
                      )}
                      <Dialog open={editUser?.id === u.id} onOpenChange={(open) => { if (!open) setEditUser(null); }}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" onClick={() => setEditUser(u)}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-lg">
                          <DialogHeader>
                            <DialogTitle>Edit User: {u.displayName}</DialogTitle>
                          </DialogHeader>
                          {editUser && (
                            <EditUserForm
                              user={editUser}
                              onSuccess={() => { setEditUser(null); queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] }); }}
                            />
                          )}
                        </DialogContent>
                      </Dialog>
                      {u.id !== user?.id && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => {
                            if (confirm(`Delete user "${u.displayName}"?`)) {
                              deleteMutation.mutate(u.id);
                            }
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </main>
    </div>
  );
}

function UserForm({ onSuccess }: { onSuccess: () => void }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<string>("viewer");
  const [selectedPages, setSelectedPages] = useState<string[]>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const [confirmationInfo, setConfirmationInfo] = useState<{ link: string; tempPassword: string } | null>(null);

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/admin/users", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.emailSent) {
        toast({ title: "User created and invitation email sent" });
        onSuccess();
      } else if (data.confirmationLink) {
        setConfirmationInfo({ link: data.confirmationLink, tempPassword: password });
        toast({ title: "User created but email could not be sent", description: "Copy the confirmation link below and share it manually.", variant: "destructive" });
      } else {
        toast({ title: "User created" });
        onSuccess();
      }
    },
    onError: (error: any) => {
      setError(error.message || "Failed to create user");
    },
  });

  const togglePage = (pageId: string) => {
    setSelectedPages(prev =>
      prev.includes(pageId)
        ? prev.filter(p => p !== pageId)
        : [...prev, pageId]
    );
  };

  const selectAll = () => {
    setSelectedPages(AVAILABLE_PAGES.map(p => p.id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (selectedPages.length === 0) {
      setError("Select at least one page");
      return;
    }
    createMutation.mutate({
      username,
      password,
      displayName,
      role,
      allowedPages: selectedPages,
      isActive: true,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Display Name</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="John Doe" required />
        </div>
        <div className="space-y-2">
          <Label>Role</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>Email</Label>
        <Input type="email" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="user@accesshaiti.net" required />
        <p className="text-xs text-gray-400">Allowed: {ALLOWED_EMAIL_DOMAINS.join(', ')}</p>
      </div>
      <div className="space-y-2">
        <Label>Temporary Password</Label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            required
            minLength={6}
          />
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        <p className="text-xs text-gray-400">User will be asked to change this after confirming their email</p>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Page Access</Label>
          <Button type="button" variant="ghost" size="sm" onClick={selectAll} className="text-xs text-blue-600">
            Select All
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3 border rounded-md bg-muted/30">
          {AVAILABLE_PAGES.map(page => (
            <label key={page.id} className="flex items-center space-x-2 cursor-pointer p-1.5 rounded hover:bg-white">
              <Checkbox
                checked={selectedPages.includes(page.id)}
                onCheckedChange={() => togglePage(page.id)}
              />
              <span className="text-sm">{page.label}</span>
            </label>
          ))}
        </div>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" className="w-full" disabled={createMutation.isPending}>
        {createMutation.isPending ? "Creating..." : "Create User"}
      </Button>

      {confirmationInfo && (
        <div className="mt-4 p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
          <p className="text-sm font-semibold text-amber-800">Email delivery failed. Share these details manually with the user:</p>
          <div className="space-y-2">
            <div>
              <p className="text-xs text-amber-700 font-medium">Temporary Password:</p>
              <div className="flex items-center gap-2">
                <code className="text-sm bg-white px-2 py-1 rounded border flex-1 break-all">{confirmationInfo.tempPassword}</code>
                <Button type="button" variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(confirmationInfo.tempPassword); toast({ title: "Password copied" }); }}>Copy</Button>
              </div>
            </div>
            <div>
              <p className="text-xs text-amber-700 font-medium">Confirmation Link:</p>
              <div className="flex items-center gap-2">
                <code className="text-xs bg-white px-2 py-1 rounded border flex-1 break-all">{confirmationInfo.link}</code>
                <Button type="button" variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(confirmationInfo.link); toast({ title: "Link copied" }); }}>Copy</Button>
              </div>
            </div>
          </div>
          <p className="text-xs text-amber-600">Send this link and password to the user so they can confirm their account and set a new password.</p>
        </div>
      )}
    </form>
  );
}

function EditUserForm({ user, onSuccess }: { user: DashboardUserInfo; onSuccess: () => void }) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [role, setRole] = useState(user.role);
  const [selectedPages, setSelectedPages] = useState<string[]>(user.allowedPages);
  const [isActive, setIsActive] = useState(user.isActive);
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("PATCH", `/api/admin/users/${user.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "User updated successfully" });
      onSuccess();
    },
    onError: (error: any) => {
      setError(error.message || "Failed to update user");
    },
  });

  const togglePage = (pageId: string) => {
    setSelectedPages(prev =>
      prev.includes(pageId)
        ? prev.filter(p => p !== pageId)
        : [...prev, pageId]
    );
  };

  const selectAll = () => {
    setSelectedPages(AVAILABLE_PAGES.map(p => p.id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (selectedPages.length === 0) {
      setError("Select at least one page");
      return;
    }
    const data: any = {
      displayName,
      role,
      allowedPages: selectedPages,
      isActive,
    };
    if (newPassword) data.password = newPassword;
    updateMutation.mutate(data);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Display Name</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label>Role</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="viewer">Viewer</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label>New Password (leave empty to keep current)</Label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Leave empty to keep current"
            minLength={6}
          />
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>
      <div className="flex items-center space-x-2">
        <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(!!v)} />
        <Label>Account Active</Label>
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Page Access</Label>
          <Button type="button" variant="ghost" size="sm" onClick={selectAll} className="text-xs text-blue-600">
            Select All
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 p-3 border rounded-md bg-muted/30">
          {AVAILABLE_PAGES.map(page => (
            <label key={page.id} className="flex items-center space-x-2 cursor-pointer p-1.5 rounded hover:bg-white">
              <Checkbox
                checked={selectedPages.includes(page.id)}
                onCheckedChange={() => togglePage(page.id)}
              />
              <span className="text-sm">{page.label}</span>
            </label>
          ))}
        </div>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" className="w-full" disabled={updateMutation.isPending}>
        {updateMutation.isPending ? "Saving..." : "Save Changes"}
      </Button>
    </form>
  );
}
