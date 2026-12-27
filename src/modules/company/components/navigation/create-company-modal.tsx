"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createCompanySchema,
  type CreateCompanyInput,
} from "@/modules/company/schemas/tenant.schema";
import { createCompanyAction } from "@/modules/company/actions/tenant-actions";
import { CompanyUsageModeSelector } from "@/modules/company/components/shared/company-usage-mode-selector";

const INDUSTRIES = [
  { value: "Hotelería & Turismo", label: "Hotelería y Turismo" },
  { value: "Restaurantes & Alimentos", label: "Restaurantes y Bebidas" },
  { value: "Comercio & Retail", label: "Comercio y Retail" },
  { value: "Construcción & Inmobiliaria", label: "Construcción e Inmuebles" },
  { value: "Tecnología & Servicios", label: "Tecnología y TI" },
  { value: "Logística & Transporte", label: "Logística y Transporte" },
  { value: "Salud & Bienestar", label: "Salud y Cuidado" },
  { value: "Servicios Generales", label: "Servicios Generales" },
  { value: "Otros", label: "Otros" },
] as const;

const CITIES = [
  "Mérida, Yucatán",
  "Cancún, Quintana Roo",
  "Playa del Carmen, Quintana Roo",
  "Tulum, Quintana Roo",
  "Chetumal, Quintana Roo",
  "Valladolid, Yucatán",
  "Cozumel, Quintana Roo",
  "Bacalar, Quintana Roo",
  "Puerto Morelos, Quintana Roo",
  "Campeche, Campeche",
  "Ciudad del Carmen, Campeche",
  "Progreso, Yucatán",
  "Otra ciudad",
] as const;

const COMPANY_SIZES = [
  { value: "1-10", label: "1 a 10 colaboradores" },
  { value: "11-50", label: "11 a 50 colaboradores" },
  { value: "51-200", label: "51 a 200 colaboradores" },
  { value: "201+", label: "Más de 200 colaboradores" },
] as const;

const DEFAULT_VALUES: CreateCompanyInput = {
  company_name: "",
  industry: "Hotelería & Turismo",
  location: "Mérida, Yucatán",
  company_size: "1-10",
  usage_mode: "operativa",
};

export interface CreateCompanyModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCompanyModal({
  open,
  onOpenChange,
}: CreateCompanyModalProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateCompanyInput>({
    resolver: zodResolver(createCompanySchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
  });

  const [currentIndustry, currentLocation, currentSize, currentUsageMode] = useWatch({
    control,
    name: ["industry", "location", "company_size", "usage_mode"],
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && !isSubmitting) {
      reset(DEFAULT_VALUES);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (data: CreateCompanyInput) => {
    setIsSubmitting(true);
    try {
      const res = await createCompanyAction(data);
      if (!res.success) {
        toast.error("No se pudo registrar la empresa", {
          description: res.error,
        });
        return;
      }

      toast.success("Empresa registrada", {
        description: `Ahora estás operando como ${res.data.companyName}.`,
      });
      reset(DEFAULT_VALUES);
      onOpenChange(false);
      router.refresh();
    } catch (err) {
      console.error("Error creating company:", err);
      toast.error("Error inesperado al registrar la empresa.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl p-6 gap-5 sm:max-w-lg">
        <DialogHeader className="gap-1.5">
          <DialogTitle className="text-lg font-semibold">
            Registrar nueva empresa
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Completa los datos básicos. Podrás agregar RFC y detalles fiscales
            después en Perfil de empresa.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="modal-company-name" className="text-sm font-medium">
              Nombre de la empresa{" "}
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
            </Label>
            <Input
              id="modal-company-name"
              placeholder="Ej. Hotel Gran Península"
              autoFocus
              aria-required="true"
              aria-invalid={Boolean(errors.company_name)}
              aria-describedby={
                errors.company_name ? "modal-company-name-error" : undefined
              }
              {...register("company_name")}
            />
            {errors.company_name && (
              <p
                id="modal-company-name-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.company_name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="modal-company-industry" className="text-sm font-medium">
              Industria{" "}
              <span aria-hidden="true" className="text-destructive">
                *
              </span>
            </Label>
            <Select
              value={currentIndustry}
              onValueChange={(val) => {
                if (val) setValue("industry", val, { shouldValidate: true });
              }}
            >
              <SelectTrigger id="modal-company-industry" className="w-full">
                <SelectValue placeholder="Selecciona una industria" />
              </SelectTrigger>
              <SelectContent>
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind.value} value={ind.value}>
                    {ind.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.industry && (
              <p role="alert" className="text-xs text-destructive">
                {errors.industry.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="modal-company-location" className="text-sm font-medium">
                Ciudad{" "}
                <span aria-hidden="true" className="text-destructive">
                  *
                </span>
              </Label>
              <Select
                value={currentLocation}
                onValueChange={(val) => {
                  if (val) setValue("location", val, { shouldValidate: true });
                }}
              >
                <SelectTrigger id="modal-company-location" className="w-full">
                  <SelectValue placeholder="Selecciona ciudad" />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((city) => (
                    <SelectItem key={city} value={city}>
                      {city}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.location && (
                <p role="alert" className="text-xs text-destructive">
                  {errors.location.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="modal-company-size" className="text-sm font-medium">
                Tamaño (opcional)
              </Label>
              <Select
                value={currentSize ?? "1-10"}
                onValueChange={(val) => {
                  if (val) setValue("company_size", val);
                }}
              >
                <SelectTrigger id="modal-company-size" className="w-full">
                  <SelectValue placeholder="Selecciona rango" />
                </SelectTrigger>
                <SelectContent>
                  {COMPANY_SIZES.map((size) => (
                    <SelectItem key={size.value} value={size.value}>
                      {size.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <CompanyUsageModeSelector
            value={currentUsageMode || "operativa"}
            onChange={(nextMode) =>
              setValue("usage_mode", nextMode, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }
            disabled={isSubmitting}
          />

          <DialogFooter className="pt-3 gap-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              )}
              <span>{isSubmitting ? "Creando..." : "Crear empresa"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
