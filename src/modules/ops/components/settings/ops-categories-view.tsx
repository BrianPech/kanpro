"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowRight01Icon,
  Cancel01Icon,
  Search01Icon,
} from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  createOpsCategoryAction,
  deleteOpsCategoryAction,
  renameOpsCategoryAction,
  toggleOpsCategoryAction,
} from "@/modules/ops/actions/ops-categories";
import type { OpsCategoryItem } from "@/modules/ops/services/ops-categories.service";

export const OPS_CATEGORIES_CREATE_EVENT = "ops:categories-open-create";

export interface OpsCategoriesViewProps {
  initialCategories: OpsCategoryItem[];
}

function subscribeVisualViewport(callback: () => void): () => void {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  if (!vv) return () => {};
  vv.addEventListener("resize", callback);
  vv.addEventListener("scroll", callback);
  return () => {
    vv.removeEventListener("resize", callback);
    vv.removeEventListener("scroll", callback);
  };
}

function getKeyboardInsetSnapshot(): number {
  const vv = typeof window !== "undefined" ? window.visualViewport : null;
  if (!vv) return 0;
  return Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
}

export function OpsCategoriesView({
  initialCategories,
}: OpsCategoriesViewProps) {
  const t = useTranslations("ops.categories");
  const tAccount = useTranslations("ops.account");

  const [categories, setCategories] =
    React.useState<OpsCategoryItem[]>(initialCategories);
  const [query, setQuery] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [selected, setSelected] = React.useState<OpsCategoryItem | null>(null);
  const [editName, setEditName] = React.useState("");
  const [isPending, startTransition] = React.useTransition();
  const keyboardInset = React.useSyncExternalStore(
    subscribeVisualViewport,
    getKeyboardInsetSnapshot,
    () => 0
  );

  React.useEffect(() => {
    const handleOpenCreate = () => {
      setNewName("");
      setCreateOpen(true);
    };
    window.addEventListener(OPS_CATEGORIES_CREATE_EVENT, handleOpenCreate);
    return () => {
      window.removeEventListener(OPS_CATEGORIES_CREATE_EVENT, handleOpenCreate);
    };
  }, []);

  const normalizedQuery = query.trim().toLowerCase();
  const filteredCategories = normalizedQuery
    ? categories.filter((cat) =>
        cat.name.toLowerCase().includes(normalizedQuery)
      )
    : categories;

  const handleOpenEdit = (category: OpsCategoryItem) => {
    setSelected(category);
    setEditName(category.name);
  };

  const handleCreate = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2 || isPending) return;

    startTransition(async () => {
      const result = await createOpsCategoryAction({ name: trimmed });
      if (!result.success) {
        toast.error(
          result.code === "duplicate"
            ? t("errors.duplicate")
            : t("errors.createFailed")
        );
        return;
      }

      setCategories(result.data);
      setCreateOpen(false);
      setNewName("");
      toast.success(t("createdSuccess"));
    });
  };

  const handleRename = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || isPending) return;
    const trimmed = editName.trim();
    if (trimmed.length < 2 || trimmed === selected.name) return;

    startTransition(async () => {
      const result = await renameOpsCategoryAction({
        id: selected.id,
        name: trimmed,
      });
      if (!result.success) {
        toast.error(
          result.code === "duplicate"
            ? t("errors.duplicate")
            : t("errors.renameFailed")
        );
        return;
      }

      setCategories(result.data);
      setSelected(null);
      toast.success(t("renamedSuccess"));
    });
  };

  const handleToggleActive = () => {
    if (!selected || isPending) return;
    const nextActive = !selected.isActive;

    startTransition(async () => {
      const result = await toggleOpsCategoryAction({
        id: selected.id,
        isActive: nextActive,
      });
      if (!result.success) {
        toast.error(t("errors.updateFailed"));
        return;
      }

      setCategories(result.data);
      setSelected(null);
      toast.success(
        nextActive ? t("activatedSuccess") : t("deactivatedSuccess")
      );
    });
  };

  const handleDelete = () => {
    if (!selected || selected.vacancyCount > 0 || isPending) return;

    startTransition(async () => {
      const result = await deleteOpsCategoryAction({ id: selected.id });
      if (!result.success) {
        toast.error(t("errors.deleteFailed"));
        return;
      }

      setCategories(result.data.categories);
      setSelected(null);
      toast.success(
        result.data.action === "deactivated"
          ? t("deactivatedSuccess")
          : t("deletedSuccess")
      );
    });
  };

  const canCreate = newName.trim().length >= 2 && !isPending;
  const canRename =
    Boolean(selected) &&
    editName.trim().length >= 2 &&
    editName.trim() !== selected?.name &&
    !isPending;

  return (
    <main className="mx-auto w-full flex-1 max-w-2xl px-4 sm:px-6 py-4 space-y-4">
      <h1 className="sr-only">{t("title")}</h1>

      {/* Buscador */}
      <div className="relative flex items-center">
        <HugeiconsIcon
          icon={Search01Icon}
          size={18}
          strokeWidth={1.75}
          className="pointer-events-none absolute left-3.5 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="h-11 rounded-full pl-10 pr-10"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label={t("clearSearch")}
            className="absolute right-0 inline-flex size-11 items-center justify-center rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={16}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>
        ) : null}
      </div>

      {/* Lista de categorías */}
      {filteredCategories.length === 0 ? (
        <div className="rounded-2xl border border-border bg-card px-5 py-10 text-center">
          <p className="text-sm text-muted-foreground">{t("empty")}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card divide-y divide-border">
          {filteredCategories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => handleOpenEdit(category)}
              className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring cursor-pointer"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span
                    className={
                      category.isActive
                        ? "truncate text-sm font-medium text-foreground"
                        : "truncate text-sm font-medium text-muted-foreground"
                    }
                  >
                    {category.name}
                  </span>
                  {!category.isActive ? (
                    <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {t("inactiveBadge")}
                    </span>
                  ) : null}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-muted-foreground">
                <span className="text-xs font-medium">
                  {t("vacancyCount", { count: category.vacancyCount })}
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={18}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Hoja para crear nueva categoría */}
      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={keyboardInset > 0 ? { bottom: `${keyboardInset}px` } : undefined}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="text-base font-semibold text-foreground">
              {t("createSheetTitle")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("createSheetDescription")}
            </SheetDescription>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label={tAccount("close")}
                  className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={20}
                strokeWidth={2}
                aria-hidden="true"
              />
            </SheetClose>
          </SheetHeader>

          <form
            onSubmit={handleCreate}
            className="overflow-y-auto space-y-4 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="ops-new-category-name"
                className="block text-sm font-medium text-foreground"
              >
                {t("nameLabel")}
              </label>
              <Input
                id="ops-new-category-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t("namePlaceholder")}
                maxLength={80}
                enterKeyHint="done"
                autoFocus
                className="h-11"
              />
            </div>

            <Button
              type="submit"
              disabled={!canCreate}
              className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
            >
              {isPending ? t("creating") : t("createButton")}
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      {/* Hoja para renombrar / desactivar / eliminar */}
      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent
          side="bottom"
          showCloseButton={false}
          style={keyboardInset > 0 ? { bottom: `${keyboardInset}px` } : undefined}
          className="mx-auto max-h-[85dvh] w-full max-w-lg rounded-t-3xl border border-border bg-card p-0 sm:mb-4 sm:rounded-3xl"
        >
          <SheetHeader className="flex-row items-center justify-between gap-2 border-b border-border px-5 py-3">
            <SheetTitle className="truncate text-base font-semibold text-foreground">
              {selected?.name ?? t("editSheetTitle")}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {t("editSheetDescription")}
            </SheetDescription>
            <SheetClose
              render={
                <button
                  type="button"
                  aria-label={tAccount("close")}
                  className="-mr-2 inline-flex size-12 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground cursor-pointer"
                />
              }
            >
              <HugeiconsIcon
                icon={Cancel01Icon}
                size={20}
                strokeWidth={2}
                aria-hidden="true"
              />
            </SheetClose>
          </SheetHeader>

          {selected ? (
            <div className="overflow-y-auto space-y-5 px-5 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
              <form onSubmit={handleRename} className="space-y-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="ops-edit-category-name"
                    className="block text-sm font-medium text-foreground"
                  >
                    {t("nameLabel")}
                  </label>
                  <Input
                    id="ops-edit-category-name"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    enterKeyHint="done"
                    className="h-11"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!canRename}
                  className="h-12 w-full rounded-full text-sm font-semibold disabled:opacity-100 disabled:bg-muted disabled:text-muted-foreground"
                >
                  {isPending ? t("saving") : t("renameButton")}
                </Button>
              </form>

              <div className="space-y-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={handleToggleActive}
                  className="h-12 w-full rounded-full text-sm font-semibold"
                >
                  {selected.isActive
                    ? t("deactivateButton")
                    : t("activateButton")}
                </Button>

                {selected.isActive ? (
                  <p className="px-1 text-xs text-muted-foreground">
                    {selected.vacancyCount > 0
                      ? t("hasVacanciesHint", { count: selected.vacancyCount })
                      : t("deactivateHint")}
                  </p>
                ) : null}

                {selected.vacancyCount === 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isPending}
                    onClick={handleDelete}
                    className="h-12 w-full rounded-full text-sm font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    {t("deleteButton")}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </main>
  );
}
