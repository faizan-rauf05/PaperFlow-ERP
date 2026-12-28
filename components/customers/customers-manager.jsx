"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging } from "@/hooks/use-page-size";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Stamp,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { ListToolbar } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { useUrlSearch } from "@/hooks/use-url-search";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField, fieldClassName } from "@/components/ui/form-field";
import { toast } from "sonner";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { customerSchema } from "@/lib/validations/admin-forms";
import {
  validateForm,
  clearFieldError,
  firstErrorMessage,
} from "@/lib/validations/form-utils";
import { cn } from "@/lib/utils";
import { clicheDetailsLabel, clicheSizeLabel } from "@/lib/order-labels";

const emptyForm = { name: "", phone: "", email: "", address: "", notes: "", salesRepId: "" };
const NO_SALES_REP = "none";

/**
 * The customer directory — shared by the Admin and Finance dashboards.
 * `canDelete` (Admin) shows the delete action and `showCliches` the clichés tab; everyone here can add and edit,
 * including assigning the customer to a sales person.
 */
export function CustomersManager({ canDelete = false, showCliches = canDelete }) {
  const [customers, setCustomers] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useUrlSearch();

  const [viewingCustomer, setViewingCustomer] = useState(null);
  const [viewCliches, setViewCliches] = useState([]);
  const [loadingCliches, setLoadingCliches] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/customers");
      setCustomers(data.customers || []);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    api
      .get("/customers/sales-reps")
      .then(({ data }) => setSalesReps(data.salesReps || []))
      .catch(() => setSalesReps([]));
  }, [load]);

  const filteredCustomers = useMemo(() => {
    let list = customers;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((c) => {
        const name = (c.name || "").toLowerCase();
        const phone = (c.phone || "").toLowerCase();
        const email = (c.email || "").toLowerCase();
        const address = (c.address || "").toLowerCase();
        const rep = (c.salesRep?.name || "").toLowerCase();
        return (
          rep.includes(q) ||
          name.includes(q) ||
          phone.includes(q) ||
          email.includes(q) ||
          address.includes(q)
        );
      });
    }
    return list;
  }, [customers, searchQuery]);

  const { rows: paginatedCustomers, bar } = useClientPaging(filteredCustomers, searchQuery);

  function patchForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => clearFieldError(prev, field));
  }

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setErrors({});
    setDialogOpen(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      name: c.name ?? "",
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: c.address ?? "",
      notes: c.notes ?? "",
      salesRepId: c.salesRepId ?? "",
    });
    setErrors({});
    setDialogOpen(true);
  }

  async function handleSave() {
    const result = validateForm(customerSchema, form);
    if (!result.success) {
      setErrors(result.errors);
      toast.error(firstErrorMessage(result.errors));
      return;
    }
    setSaving(true);
    try {
      const payload = { ...result.data, salesRepId: form.salesRepId || null };
      if (editing) {
        await api.put(`/customers/${editing.id}`, payload);
        toast.success("Customer updated");
      } else {
        await api.post("/customers", payload);
        toast.success("Customer created");
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  async function openView(c) {
    setViewingCustomer(c);
    setViewCliches([]);
    if (!showCliches) return;
    setLoadingCliches(true);
    try {
      const { data } = await api.get("/cliches", {
        params: { customerId: c.id, take: 100 },
      });
      setViewCliches(data.cliches || []);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setLoadingCliches(false);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await api.delete(`/customers/${deleteId}`);
      toast.success("Customer deleted");
      setDeleteId(null);
      load();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Manage customer directory and delivery addresses"
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        }
      />

      <ListToolbar>
        <p className="text-sm text-muted-foreground">
          {filteredCustomers.length} customer{filteredCustomers.length === 1 ? "" : "s"}
        </p>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search customers by name, phone, email, address or sales rep…"
          label="Search customers"
        />
      </ListToolbar>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px] text-center">#</TableHead>
              <TableHead>Customer Name</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Delivery Address</TableHead>
              <TableHead>Sales Person</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : paginatedCustomers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-8 text-muted-foreground"
                >
                  No customers found
                </TableCell>
              </TableRow>
            ) : (
              paginatedCustomers.map((c, idx) => (
                <TableRow key={c.id}>
                  <TableCell className="text-center font-mono text-xs text-muted-foreground">
                    {(bar.page - 1) * bar.pageSize + idx + 1}
                  </TableCell>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.phone || "—"}</TableCell>
                  <TableCell>{c.email || "—"}</TableCell>
                  <TableCell className="max-w-[200px] truncate">
                    {c.address || "—"}
                  </TableCell>
                  <TableCell>
                    {c.salesRep?.name || <span className="text-muted-foreground">Unassigned</span>}
                  </TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openView(c)}
                      title={showCliches ? "View customer & clichés" : "View customer"}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(c)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeleteId(c.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationBar {...bar} />

      {/* View Customer + Clichés Dialog */}
      <Dialog open={!!viewingCustomer} onOpenChange={(open) => !open && setViewingCustomer(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{viewingCustomer?.name}</DialogTitle>
          </DialogHeader>
          {viewingCustomer && (
            <Tabs defaultValue="info">
              <TabsList className="w-full">
                <TabsTrigger value="info">Info</TabsTrigger>
                {showCliches && (
                  <TabsTrigger value="cliches">
                    Clichés {viewCliches.length > 0 ? `(${viewCliches.length})` : ""}
                  </TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="info" className="space-y-3 py-2 text-sm">
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-muted-foreground">Phone</span>
                  <span className="col-span-2">{viewingCustomer.phone || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="col-span-2">{viewingCustomer.email || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-muted-foreground">Address</span>
                  <span className="col-span-2">{viewingCustomer.address || "—"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-muted-foreground">Sales person</span>
                  <span className="col-span-2">{viewingCustomer.salesRep?.name || "Unassigned"}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <span className="text-muted-foreground">Notes</span>
                  <span className="col-span-2">{viewingCustomer.notes || "—"}</span>
                </div>
              </TabsContent>

              <TabsContent value="cliches" className="py-2">
                {loadingCliches ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                ) : viewCliches.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground py-8">
                    No clichés on file for this customer yet.
                  </p>
                ) : (
                  <div className="border rounded-md divide-y max-h-80 overflow-y-auto">
                    {viewCliches.map((c) => (
                      <div key={c.id} className="p-3 text-xs flex items-start gap-2.5">
                        <Stamp className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold">{clicheSizeLabel(c)}</p>
                          <p className="text-muted-foreground">
                            {clicheDetailsLabel(c)} · {c.condition?.toLowerCase() || "active"}
                          </p>
                          {c.notes && <p className="text-muted-foreground italic mt-0.5">"{c.notes}"</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewingCustomer(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Customer" : "New Customer"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <FormField label="Customer Name" required error={errors.name}>
              <Input
                className={fieldClassName("", !!errors.name)}
                value={form.name}
                onChange={(e) => patchForm("name", e.target.value)}
                placeholder="Full name / Contact person"
              />
            </FormField>
            <FormField label="Phone" error={errors.phone}>
              <Input
                className={fieldClassName("", !!errors.phone)}
                value={form.phone}
                onChange={(e) => patchForm("phone", e.target.value)}
              />
            </FormField>
            <FormField label="Email" error={errors.email}>
              <Input
                className={fieldClassName("", !!errors.email)}
                value={form.email}
                onChange={(e) => patchForm("email", e.target.value)}
              />
            </FormField>
            <FormField label="Delivery Address" error={errors.address}>
              <Input
                className={fieldClassName("", !!errors.address)}
                value={form.address}
                onChange={(e) => patchForm("address", e.target.value)}
                placeholder="Full delivery address"
              />
            </FormField>
            <FormField label="Sales Person" hint="Only this sales person sees the customer and can create orders for them.">
              <Select
                value={form.salesRepId || NO_SALES_REP}
                onValueChange={(v) => patchForm("salesRepId", v === NO_SALES_REP ? "" : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_SALES_REP}>Unassigned</SelectItem>
                  {salesReps.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Notes" error={errors.notes}>
              <Input
                className={fieldClassName("", !!errors.notes)}
                value={form.notes}
                onChange={(e) => patchForm("notes", e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete customer?</AlertDialogTitle>
            <AlertDialogDescription>
              Customers with orders cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
