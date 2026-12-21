"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PackagePlus, Plus, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { LinkTabs } from "@/components/shared/list-controls";
import { inventoryConfigFor } from "@/lib/inventory-routes";
import { AdjustStockDialog } from "./adjust-stock-dialog";
import { CatalogMaterialDialog } from "./catalog-material-dialog";
import { MovementHistory } from "./movement-history";
import { StockOverview } from "./stock-overview";

/**
 * Inventory screen shared by Admin, Manager and Warehouse: stock by material
 * and location, and the movement history, with Receive / New Material /
 * Adjust actions. `tab` is "stock" or "movements"; stock shows paper rolls or other materials by `?view=`.
 */
export function InventoryHub({ role, tab = "stock" }) {
  const router = useRouter();
  const config = inventoryConfigFor(role);
  const [reloadKey, setReloadKey] = useState(0);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [newMaterialOpen, setNewMaterialOpen] = useState(false);
  const reload = () => setReloadKey((k) => k + 1);

  // One row of tabs: the two stock tables (?view=) and the movement history.
  const stockView = useSearchParams().get("view") === "other" ? "other" : "rolls";
  const activeTab = tab === "movements" ? "movements" : stockView;
  const tabs = [
    { value: "rolls", label: "Paper Rolls", href: `${config.stockHref}?view=rolls` },
    { value: "other", label: "Other Materials", href: `${config.stockHref}?view=other` },
    { value: "movements", label: "Movements", href: config.movementsHref },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Stock in the warehouse and on the factory floor."
        actions={
          !config.readOnly && (
            <>
              {config.canCorrect && (
                <Button variant="outline" size="sm" onClick={() => setAdjustOpen(true)}>
                  <SlidersHorizontal className="h-4 w-4" /> Adjust Stock
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setNewMaterialOpen(true)}>
                <Plus className="h-4 w-4" /> New Material
              </Button>
              <Button asChild size="sm">
                <Link href={config.receiveHref}>
                  <PackagePlus className="h-4 w-4" /> Receive Stock
                </Link>
              </Button>
            </>
          )
        }
      />

      <LinkTabs value={activeTab} options={tabs} label="Inventory view" />

      {tab === "movements" ? (
        <MovementHistory role={role} reloadKey={reloadKey} />
      ) : (
        <Suspense fallback={null}>
          <StockOverview role={role} reloadKey={reloadKey} />
        </Suspense>
      )}

      <AdjustStockDialog open={adjustOpen} onOpenChange={setAdjustOpen} onDone={reload} />
      <CatalogMaterialDialog
        open={newMaterialOpen}
        onOpenChange={setNewMaterialOpen}
        onSaved={reload}
        onUseExisting={(existing) => router.push(config.materialHref(existing.id))}
      />
    </div>
  );
}
