/**
 * Supabase Storage upload helper (zero extra dependencies).
 * Uploads to a public bucket via Supabase Storage REST API when VITE_SUPABASE_URL
 * and VITE_SUPABASE_ANON_KEY are configured; otherwise returns a local reference
 * with a clear flag so the UI can inform the user.
 */

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const DEFAULT_BUCKET = (import.meta.env.VITE_SUPABASE_BUCKET as string | undefined) || 'documents';

export interface UploadResult {
  fileName: string;
  publicUrl: string;
  uploadedToCloud: boolean;
}

export const isCloudStorageConfigured = (): boolean =>
  Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('your-supabase-project-id') &&
      !SUPABASE_ANON_KEY.includes('your-supabase-anon-key')
  );

export async function uploadFileToStorage(
  file: File,
  folder: 'facility-docs' | 'vehicle-photos' | 'renter-ids' | 'inspections',
  bucket: string = DEFAULT_BUCKET
): Promise<UploadResult> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const objectPath = `${folder}/${Date.now()}_${safeName}`;

  if (!isCloudStorageConfigured()) {
    // Graceful local fallback when Supabase env vars are not configured yet
    return {
      fileName: file.name,
      publicUrl: `local://${objectPath}`,
      uploadedToCloud: false,
    };
  }

  const baseUrl = SUPABASE_URL!.replace(/\/$/, '');
  const uploadEndpoint = `${baseUrl}/storage/v1/object/${bucket}/${objectPath}`;

  const response = await fetch(uploadEndpoint, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY!,
      Authorization: `Bearer ${SUPABASE_ANON_KEY!}`,
      'Content-Type': file.type || 'application/octet-stream',
      'x-upsert': 'true',
    },
    body: file,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Upload failed (${response.status}): ${errText || 'Check Supabase bucket permissions.'}`);
  }

  const publicUrl = `${baseUrl}/storage/v1/object/public/${bucket}/${objectPath}`;
  return {
    fileName: file.name,
    publicUrl,
    uploadedToCloud: true,
  };
}

