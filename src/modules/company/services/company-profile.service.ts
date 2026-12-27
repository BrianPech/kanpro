import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type {
  CompanyAssetKind,
  CompanyProfileFormValues,
} from "../schemas/company.schema";
import { companyService } from "./company-service";

const LOGO_ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/svg+xml",
]);

const BANNER_ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_UPLOAD_ASSET_BYTES = 5 * 1024 * 1024;

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

export class CompanyProfileService {
  static async updateProfile(
    supabase: SupabaseClient<Database>,
    companyId: string,
    values: CompanyProfileFormValues
  ): Promise<{ companyId: string }> {
    await companyService.updateProfile(companyId, values, supabase);
    return { companyId };
  }

  static async uploadAsset(
    supabase: SupabaseClient<Database>,
    companyId: string,
    kind: CompanyAssetKind,
    file: File
  ): Promise<{ publicUrl: string; path: string }> {
    if (!file || file.size === 0) {
      throw new Error("No se proporcionó un archivo de imagen válido.");
    }

    if (file.size > MAX_UPLOAD_ASSET_BYTES) {
      throw new Error("La imagen optimizada no debe superar los 5 MB.");
    }

    const allowedMimes =
      kind === "logo" ? LOGO_ALLOWED_MIMES : BANNER_ALLOWED_MIMES;
    if (!allowedMimes.has(file.type)) {
      throw new Error(
        kind === "logo"
          ? "Formato no compatible. Usa JPG, PNG, WEBP o SVG."
          : "Formato no compatible. Usa JPG, PNG o WEBP."
      );
    }

    const ext = EXT_BY_MIME[file.type] || "webp";
    const filePath = `${companyId}/${kind}.${ext}`;

    const { error: uploadErr } = await supabase.storage
      .from("company_assets")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: "31536000",
      });

    if (uploadErr) {
      throw new Error(
        uploadErr.message || "No se pudo subir la imagen al almacenamiento."
      );
    }

    const { data: urlData } = supabase.storage
      .from("company_assets")
      .getPublicUrl(filePath);

    if (!urlData?.publicUrl) {
      throw new Error("No se pudo obtener la URL pública de la imagen.");
    }

    return {
      publicUrl: `${urlData.publicUrl}?v=${Date.now()}`,
      path: filePath,
    };
  }
}
