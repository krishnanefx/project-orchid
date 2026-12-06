// Receipts for expense claims. The browser uploads the file straight to Supabase storage (the
// "receipts" bucket, in a folder named after the person's user id), because a phone photo is
// usually bigger than a Next.js server action (1 MB) or a Vercel request (4.5 MB) allows. The
// server then only attaches the stored file to the claim (attachReceiptAction in lib/actions.ts).
// The bucket enforces the same size and type limits itself, so these checks are for clear errors.

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;

/** File extension → the content type it's stored with. */
const RECEIPT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

/** The `accept` list for the file picker. */
export const RECEIPT_ACCEPT = Object.keys(RECEIPT_TYPES).map((ext) => `.${ext}`).join(",");

/** The extension and content type to store a receipt with, or null if it isn't a PDF or an image
 *  we take. Goes by the file's name, since browsers often leave the type blank for HEIC photos. */
export function receiptKind(file: { name: string }): { ext: string; contentType: string } | null {
  const ext = file.name.toLowerCase().split(".").pop() ?? "";
  const contentType = RECEIPT_TYPES[ext];
  return contentType && file.name.includes(".") ? { ext, contentType } : null;
}

/** Why this file can't be a receipt, or null if it can. */
export function receiptProblem(file: { name: string; size: number }): string | null {
  if (!receiptKind(file)) return "The receipt has to be a PDF or a photo (JPG, PNG, HEIC or WebP).";
  if (file.size === 0) return "That file is empty.";
  if (file.size > RECEIPT_MAX_BYTES) return "The receipt has to be 10 MB or smaller.";
  return null;
}

/** Where a claim's receipt is stored: `<user id>/<claim id>-<time>.<ext>`. A new name each time,
 *  so attaching a receipt again never overwrites the old file. */
export function receiptPath(userId: string, claimId: string, ext: string, now = Date.now()): string {
  return `${userId}/${claimId}-${now}.${ext}`;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const PATH = new RegExp(`^(${UUID})/(${UUID})-[0-9]{1,16}\\.(${Object.keys(RECEIPT_TYPES).join("|")})$`);

/** True if `path` is a receipt path for this user and this claim, in the form receiptPath makes. */
export function isReceiptPathFor(path: string, userId: string, claimId: string): boolean {
  const match = PATH.exec(path);
  return !!match && match[1] === userId.toLowerCase() && match[2] === claimId.toLowerCase();
}
