"use client";

import { PaginationBar } from "@/components/shared/pagination-bar";
import { useClientPaging } from "@/hooks/use-page-size";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Loader2, ChevronDown, ChevronRight, ChevronsUp, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { ListToolbar } from "@/components/shared/list-controls";
import { SearchInput } from "@/components/shared/search-input";
import { StatusBadge } from "@/components/shared/status-badge";
import { useUrlSearch } from "@/hooks/use-url-search";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormField, fieldClassName } from "@/components/ui/form-field";
import { toast } from "sonner";
import api, { getApiErrorMessage } from "@/lib/api/client";
import { machineSchema, MACHINE_STATUSES } from "@/lib/validations/admin-forms";
import { validateForm, clearFieldError, firstErrorMessage } from "@/lib/validations/form-utils";
import { STAGE_PIPELINE, getStageLabel } from "@/lib/production-constants";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

/** Machine status: label and colour (lib/status-tones.js). */
const MACHINE_STATUS_META = {
  ACTIVE: { label: "Active", tone: "success" },
  MAINTENANCE: { label: "Maintenance", tone: "attention" },
  DOWN: { label: "Down", tone: "danger" },
  INACTIVE: { label: "Inactive", tone: "neutral" },
};

const emptyForm = { machineCode: "", name: "", stageType: "PRINTING", status: "ACTIVE" };

export default function MachinesPage() {
  const [machines, setMachines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [downtimeMachine, setDowntimeMachine] = useState(null);
  const [downtime, setDowntime] = useState([]);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useUrlSearch();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/machines");
      setMachines(data.machines || []);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function loadDowntime(machineId) {
    try {
      const { data } = await api.get(`/machines/${machineId}/downtime`);
      setDowntime(data.downtimes || []);
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    }
  }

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

  function openEdit(m) {
    setEditing(m);
    setForm({ machineCode: m.machineCode, name: m.name, stageType: m.stageType, status: m.status });
    setErrors({});
    setDialogOpen(true);
  }

  async function handleSave() {
    const result = validateForm(machineSchema, form);
    if (!result.success) {
      setErrors(result.errors);
      toast.error(firstErrorMessage(result.errors));
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/machines/${editing.id}`, result.data);
        toast.success("Machine updated");
      } else {
        await api.post("/machines", result.data);
        toast.success("Machine created");
      }
      setDialogOpen(false);
      load();
    } catch (e) {
      toast.error(getApiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  const filteredMachines = useMemo(() => {
    let list = machines;
    if (statusFilter !== "ALL") {
      list = list.filter((m) => m.status === statusFilter);
    }
    if (stageFilter !== "ALL") {
      list = list.filter((m) => m.stageType === stageFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((m) => {
        const name = (m.name || "").toLowerCase();
        const code = (m.machineCode || "").toLowerCase();
        const stage = (getStageLabel(m.stageType) || "").toLowerCase();
        return name.includes(q) || code.includes(q) || stage.includes(q);
      });
    }
    return list;
  }, [machines, statusFilter, stageFilter, searchQuery]);

  const { rows: pageMachines, bar } = useClientPaging(filteredMachines, `${statusFilter}|${stageFilter}|${searchQuery.trim()}`);

  const groupedMachines = useMemo(() => {
    const groupsMap = new Map();

    for (const m of pageMachines) {
      const key = m.stageType || "OTHER";
      const label = getStageLabel(key);
      if (!groupsMap.has(key)) {
        groupsMap.set(key, { key, label, items: [] });
      }
      groupsMap.get(key).items.push(m);
    }

    return Array.from(groupsMap.values());
  }, [pageMachines]);

  const toggleGroup = useCallback((groupKey) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  }, []);

  const handleExpandAll = useCallback(() => {
    setCollapsedGroups({});
  }, []);

  const handleCollapseAll = useCallback(() => {
    const collapsed = {};
    for (const group of groupedMachines) {
      collapsed[group.key] = true;
    }
    setCollapsedGroups(collapsed);
  }, [groupedMachines]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Machines"
        description="Production equipment grouped by stage and downtime tracking"
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Machine
          </Button>
        }
      />

      <ListToolbar>
        <Select value={stageFilter} onValueChange={setStageFilter}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All stages</SelectItem>
            {STAGE_PIPELINE.map((s) => (
              <SelectItem key={s.stageType} value={s.stageType}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-44" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {MACHINE_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{MACHINE_STATUS_META[s].label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={handleExpandAll}>
          <ChevronsUpDown className="h-4 w-4" /> Expand all
        </Button>
        <Button variant="outline" size="sm" onClick={handleCollapseAll}>
          <ChevronsUp className="h-4 w-4" /> Collapse all
        </Button>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search machines by code, name or stage…"
          label="Search machines"
        />
      </ListToolbar>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[50px] text-center">#</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Machine Name</TableHead>
              <TableHead>Stage</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto" /></TableCell></TableRow>
            ) : filteredMachines.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No machines found</TableCell></TableRow>
            ) : (
              groupedMachines.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.key]);
                return (
                  <Fragment key={`group-${group.key}`}>
                    <TableRow
                      className="bg-muted/60 hover:bg-muted/80 cursor-pointer font-medium select-none transition-colors"
                      onClick={() => toggleGroup(group.key)}
                    >
                      <TableCell colSpan={6} className="py-2.5 px-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            {isCollapsed ? (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            )}
                            <span className="font-semibold text-foreground text-sm">
                              {group.label}
                            </span>
                            <Badge variant="secondary" className="text-xs font-normal">
                              {group.items.length} {group.items.length === 1 ? "machine" : "machines"}
                            </Badge>
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>

                    {!isCollapsed &&
                      group.items.map((m, idx) => (
                        <TableRow key={m.id}>
                          <TableCell className="text-center font-mono text-xs text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-mono text-sm font-semibold">{m.machineCode}</TableCell>
                          <TableCell className="font-medium">{m.name}</TableCell>
                          <TableCell>{getStageLabel(m.stageType)}</TableCell>
                          <TableCell>
                            <StatusBadge tone={MACHINE_STATUS_META[m.status]?.tone}>{MACHINE_STATUS_META[m.status]?.label ?? m.status}</StatusBadge>
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button variant="ghost" size="sm" onClick={() => { setDowntimeMachine(m); loadDowntime(m.id); }}>Downtime</Button>
                            <Button variant="ghost" size="icon" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                          </TableCell>
                        </TableRow>
                      ))}
                  </Fragment>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      <PaginationBar {...bar} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Edit Machine" : "New Machine"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <FormField label="Code" required error={errors.machineCode}>
              <Input className={fieldClassName("", !!errors.machineCode)} value={form.machineCode} onChange={(e) => patchForm("machineCode", e.target.value.toUpperCase())} disabled={!!editing} placeholder="e.g. SLIT-01, PRT-02" />
            </FormField>
            <FormField label="Name" required error={errors.name}>
              <Input className={fieldClassName("", !!errors.name)} value={form.name} onChange={(e) => patchForm("name", e.target.value)} placeholder="Machine description" />
            </FormField>
            <FormField label="Stage type" required error={errors.stageType}>
              <Select value={form.stageType} onValueChange={(v) => patchForm("stageType", v)}>
                <SelectTrigger className={cn(errors.stageType && "border-destructive")}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGE_PIPELINE.map((s) => <SelectItem key={s.stageType} value={s.stageType}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormField>
            {editing && (
              <FormField label="Status" error={errors.status}>
                <Select value={form.status} onValueChange={(v) => patchForm("status", v)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {MACHINE_STATUSES.map((s) => <SelectItem key={s} value={s}>{MACHINE_STATUS_META[s].label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormField>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!downtimeMachine} onOpenChange={() => setDowntimeMachine(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Downtime — {downtimeMachine?.name}</DialogTitle>
          </DialogHeader>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">History</CardTitle></CardHeader>
            <CardContent className="max-h-64 overflow-y-auto">
              {downtime.length === 0 ? (
                <p className="text-sm text-muted-foreground">No downtime records</p>
              ) : downtime.map((d) => (
                <div key={d.id} className="border-b py-2 last:border-0 text-sm">
                  <p className="font-medium">{d.reason}</p>
                  <p className="text-muted-foreground">{formatDateTime(d.startTime)} — {d.endTime ? formatDateTime(d.endTime) : "ongoing"}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </DialogContent>
      </Dialog>
    </div>
  );
}
