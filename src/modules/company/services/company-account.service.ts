import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/supabase";
import type { CompanyAccountFormValues } from "../schemas/company-account.schema";

export interface CompanyUserAccount {
  id: string;
  full_name: string;
  email: string;
  whatsapp_number: string;
  location: string;
  location_lat: number | null;
  location_lng: number | null;
  avatar_url: string;
}

function parseFiniteCoord(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  return null;
}

export async function getCompanyUserAccount(
  supabase: SupabaseClient<Database>,
  userId: string,
  fallback: {
    email?: string | null;
    fullName?: string | null;
    avatarUrl?: string | null;
    locationLat?: unknown;
    locationLng?: unknown;
  } = {}
): Promise<CompanyUserAccount> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, whatsapp_number, location, avatar_url")
    .eq("id", userId)
    .maybeSingle();

  return {
    id: userId,
    full_name:
      profile?.full_name ||
      fallback.fullName ||
      fallback.email?.split("@")[0] ||
      "",
    email: fallback.email || profile?.email || "",
    whatsapp_number: profile?.whatsapp_number || "",
    location: profile?.location || "",
    location_lat: parseFiniteCoord(fallback.locationLat),
    location_lng: parseFiniteCoord(fallback.locationLng),
    avatar_url: profile?.avatar_url || fallback.avatarUrl || "",
  };
}

export async function updateCompanyUserAccount(
  supabase: SupabaseClient<Database>,
  userId: string,
  values: CompanyAccountFormValues
): Promise<CompanyUserAccount> {
  const cleanName = values.full_name.trim();
  const cleanPhone = values.whatsapp_number?.trim() || null;
  const cleanLocation = values.location?.trim() || null;
  const cleanAvatar = values.avatar_url?.trim() || null;
  const hasCoordsUpdate =
    values.location_lat !== undefined && values.location_lng !== undefined;

  const { data: updated, error } = await supabase
    .from("profiles")
    .update({
      full_name: cleanName,
      whatsapp_number: cleanPhone,
      location: cleanLocation,
      avatar_url: cleanAvatar,
      updated_at: new Date().toISOString(),
    })
    .eq("id", userId)
    .select("id, full_name, email, whatsapp_number, location, avatar_url")
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "No se pudo actualizar tu perfil.");
  }

  // Sincroniza metadatos de auth (incluyendo coordenadas exactas del pin cuando se guardan)
  const metadataUpdate: Record<string, string | number | null> = {
    full_name: cleanName,
    avatar_url: cleanAvatar,
  };
  if (hasCoordsUpdate) {
    metadataUpdate.location_lat = values.location_lat ?? null;
    metadataUpdate.location_lng = values.location_lng ?? null;
  }

  const { data: authUpdated } = await supabase.auth.updateUser({
    data: metadataUpdate,
  });

  const meta = authUpdated?.user?.user_metadata;

  return {
    id: userId,
    full_name: updated?.full_name || cleanName,
    email: updated?.email || "",
    whatsapp_number: updated?.whatsapp_number || "",
    location: updated?.location || "",
    location_lat: parseFiniteCoord(
      hasCoordsUpdate ? values.location_lat : meta?.location_lat
    ),
    location_lng: parseFiniteCoord(
      hasCoordsUpdate ? values.location_lng : meta?.location_lng
    ),
    avatar_url: updated?.avatar_url || "",
  };
}

export async function uploadCompanyUserAvatar(
  supabase: SupabaseClient<Database>,
  userId: string,
  file: File
): Promise<{ publicUrl: string; path: string }> {
  const fileExt = file.name.split(".").pop()?.toLowerCase() || "webp";
  // Nombre único con upsert: false para respetar la política INSERT de storage.objects en `avatars`
  const filePath = `${userId}/avatar-${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from("avatars")
    .upload(filePath, file, {
      upsert: false,
      contentType: file.type,
      cacheControl: "31536000",
    });

  if (uploadError) {
    throw new Error(uploadError.message || "No se pudo subir tu foto de perfil.");
  }

  const { data: urlData } = supabase.storage
    .from("avatars")
    .getPublicUrl(filePath);

  if (!urlData?.publicUrl) {
    throw new Error("No se pudo obtener la URL pública de la foto.");
  }

  return { publicUrl: urlData.publicUrl, path: filePath };
}
