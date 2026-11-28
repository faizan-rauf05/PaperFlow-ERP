"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { isEnded } from "@/lib/employees";
import { ROLE_OPTIONS, getRoleLabel } from "@/lib/user-constants";
import { portalAccessSchema } from "@/lib/validations/employee";
import { validateForm } from "@/lib/validations/form-utils";
import { PortalBadge } from "./badges";

function CreateLoginDialog({ open, onOpenChange, employee, onDone }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [invite, setInvite] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setEmail(employee.personalEmail ?? "");
      setRole("");
      setErrors({});
      setInvite(null);
      setCopied(false);
    }
  }, [open, employee.personalEmail]);

  async function submit() {
    const payload = { mode: "create", email, role };
    const result = validateForm(portalAccessSchema, payload);
    if (!result.success) {
      setErrors(result.errors);
      return;
    }
    setSaving(true);
    try {
      const { data } = await api.post(`/employees/${employee.id}/portal`, payload);
      setInvite(data);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(invite.inviteLink);
      setCopied(true);
    } catch {
      toast.error("Couldn't copy — select the link and copy it by hand");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        {invite ? (
          <>
            <DialogHeader>
              <DialogTitle>Login created</DialogTitle>
              <DialogDescription>
                {invite.emailSent
                  ? `${employee.fullName} was emailed a link to set a password.`
                  : "The email could not be sent. Give this link to the employee so they can set a password."}
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center gap-2">
              <Input readOnly value={invite.inviteLink} onFocus={(e) => e.target.select()} aria-label="Set-password link" />
              <Button type="button" variant="outline" size="icon" onClick={copyLink} aria-label="Copy link">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <DialogFooter>
              <Button onClick={() => onOpenChange(false)}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Create a login for {employee.fullName}</DialogTitle>
              <DialogDescription>They get an email with a link to set their own password.</DialogDescription>
            </DialogHeader>
            <FormField label="Email" required error={errors.email}>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
            </FormField>
            <FormField label="Role" required error={errors.role} hint="What they can see and do after signing in.">
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Choose a role" />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r.value} value={r.value}>
                      {r.label} — {r.description}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <DialogFooter>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={submit} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Create login
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinkUserDialog({ open, onOpenChange, employee, onDone }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUserId("");
    setError("");
    setLoading(true);
    api
      .get("/employees/linkable-users")
      .then(({ data }) => setUsers(data.users))
      .catch((e) => toast.error(getApiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [open]);

  async function submit() {
    const payload = { mode: "link", userId };
    const result = validateForm(portalAccessSchema, payload);
    if (!result.success) {
      setError(result.errors.userId);
      return;
    }
    setSaving(true);
    try {
      await api.post(`/employees/${employee.id}/portal`, payload);
      toast.success("Account linked");
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Link an existing account</DialogTitle>
          <DialogDescription>
            For someone who already signs in. Only accounts that don&apos;t belong to another employee are listed.
          </DialogDescription>
        </DialogHeader>
        <FormField label="Account" required error={error}>
          <SearchableSelect
            value={userId}
            onValueChange={(v) => {
              setUserId(v);
              setError("");
            }}
            options={users.map((u) => ({
              value: u.id,
              label: `${u.name} · ${u.email} · ${getRoleLabel(u.role)}${u.isActive ? "" : " (inactive)"}`,
            }))}
            placeholder={loading ? "Loading…" : "Select an account…"}
            searchPlaceholder="Search name or email…"
            error={Boolean(error)}
          />
        </FormField>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving || loading}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Link account
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Whether the employee can sign in to the portal. Everyone with access to the
 * employee record sees the state; only Admin (`canManage`) can change it.
 */
export function PortalAccessCard({ employee, canManage, onChanged }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [unlinkOpen, setUnlinkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const user = employee.user;

  async function updateUser(patch, successMessage) {
    setBusy(true);
    try {
      await api.put(`/users/${user.id}`, patch);
      toast.success(successMessage);
      onChanged();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function unlink() {
    setBusy(true);
    try {
      await api.delete(`/employees/${employee.id}/portal`);
      toast.success("Account unlinked");
      setUnlinkOpen(false);
      onChanged();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
        <CardTitle className="text-base">Portal access</CardTitle>
        <PortalBadge user={user} />
      </CardHeader>
      <CardContent className="space-y-4">
        {user ? (
          <>
            <div className="text-sm">
              <p className="font-medium">{user.email}</p>
              <p className="text-muted-foreground">Signs in as {getRoleLabel(user.role)}</p>
            </div>
            {canManage ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 rounded-md border p-3">
                  <div>
                    <p className="text-sm font-medium">Can sign in</p>
                    <p className="text-xs text-muted-foreground">
                      Switch off to stop them signing in. Their history stays.
                    </p>
                  </div>
                  <Switch
                    checked={user.isActive}
                    disabled={busy}
                    onCheckedChange={(checked) =>
                      updateUser({ isActive: checked }, checked ? "Portal access switched on" : "Portal access switched off")
                    }
                    aria-label="Can sign in"
                  />
                </div>
                <FormField label="Role">
                  <Select value={user.role} disabled={busy} onValueChange={(role) => updateUser({ role }, "Role updated")}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_OPTIONS.map((r) => (
                        <SelectItem key={r.value} value={r.value}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setUnlinkOpen(true)} disabled={busy}>
                  Unlink account
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Portal access is managed by Admin.</p>
            )}
          </>
        ) : canManage ? (
          isEnded(employee.status) ? (
            <p className="text-sm text-muted-foreground">This employee has left, so portal access can&apos;t be given.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                This employee can&apos;t sign in. Create a login for them, or link an account they already use.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  Create login
                </Button>
                <Button size="sm" variant="outline" onClick={() => setLinkOpen(true)}>
                  Link existing account
                </Button>
              </div>
            </div>
          )
        ) : (
          <p className="text-sm text-muted-foreground">
            This employee can&apos;t sign in. Portal access is given by Admin.
          </p>
        )}
      </CardContent>

      {canManage && (
        <>
          <CreateLoginDialog open={createOpen} onOpenChange={setCreateOpen} employee={employee} onDone={onChanged} />
          <LinkUserDialog open={linkOpen} onOpenChange={setLinkOpen} employee={employee} onDone={onChanged} />
          <AlertDialog open={unlinkOpen} onOpenChange={(v) => !busy && setUnlinkOpen(v)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Unlink this account?</AlertDialogTitle>
                <AlertDialogDescription>
                  The account is not deleted and keeps working as it is. It just stops being tied to this employee. To stop
                  them signing in, switch &quot;Can sign in&quot; off instead.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busy}>Keep linked</AlertDialogCancel>
                <AlertDialogAction onClick={unlink} disabled={busy}>
                  Unlink
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </Card>
  );
}
