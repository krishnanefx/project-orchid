import { describe, it, expect } from "vitest";
import { RECEIPT_MAX_BYTES, canCompress, compressedName, formatSize, isHeic, isReceiptPathFor, receiptKind, receiptPath, receiptProblem } from "@/lib/receipts";

const user = "11111111-2222-3333-4444-555555555555";
const claim = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("receiptKind", () => {
  it("goes by the extension, whatever its case", () => {
    expect(receiptKind({ name: "Receipt.JPG" })).toEqual({ ext: "jpg", contentType: "image/jpeg" });
    expect(receiptKind({ name: "IMG_0042.heic" })).toEqual({ ext: "heic", contentType: "image/heic" });
    expect(receiptKind({ name: "invoice.pdf" })).toEqual({ ext: "pdf", contentType: "application/pdf" });
  });

  it("refuses other files and names with no extension", () => {
    expect(receiptKind({ name: "page.html" })).toBeNull();
    expect(receiptKind({ name: "receipt.svg" })).toBeNull();
    expect(receiptKind({ name: "pdf" })).toBeNull();
    expect(receiptKind({ name: "x./../../evil" })).toBeNull();
  });
});

describe("receiptProblem", () => {
  it("accepts a normal phone photo", () => {
    expect(receiptProblem({ name: "receipt.jpg", size: 4 * 1024 * 1024 })).toBeNull();
  });

  it("explains what's wrong", () => {
    expect(receiptProblem({ name: "receipt.jpg", size: RECEIPT_MAX_BYTES + 1 })).toMatch(/10 MB/);
    expect(receiptProblem({ name: "receipt.jpg", size: 0 })).toMatch(/empty/);
    expect(receiptProblem({ name: "receipt.exe", size: 10 })).toMatch(/PDF or a photo/);
  });
});

describe("isReceiptPathFor", () => {
  it("accepts the path receiptPath makes for this person and claim", () => {
    expect(isReceiptPathFor(receiptPath(user, claim, "png", 1765000000000), user, claim)).toBe(true);
  });

  it("refuses someone else's folder, another claim, or anything odd", () => {
    const other = "99999999-2222-3333-4444-555555555555";
    expect(isReceiptPathFor(receiptPath(other, claim, "png"), user, claim)).toBe(false);
    expect(isReceiptPathFor(receiptPath(user, other, "png"), user, claim)).toBe(false);
    expect(isReceiptPathFor(`${user}/../${other}/${claim}-1.png`, user, claim)).toBe(false);
    expect(isReceiptPathFor(`${user}/${claim}-1.html`, user, claim)).toBe(false);
    expect(isReceiptPathFor(`${user}/${claim}-1.png/extra`, user, claim)).toBe(false);
  });
});

describe("compressing photos", () => {
  it("offers it for photos, not PDFs", () => {
    expect(canCompress({ name: "IMG_1.PNG" })).toBe(true);
    expect(canCompress({ name: "IMG_1.heic" })).toBe(true);
    expect(canCompress({ name: "invoice.pdf" })).toBe(false);
    expect(canCompress({ name: "notes.txt" })).toBe(false);
  });

  it("names the copy .jpg", () => {
    expect(compressedName("IMG_0042.PNG")).toBe("IMG_0042.jpg");
    expect(compressedName("my.receipt.heic")).toBe("my.receipt.jpg");
    expect(compressedName("receipt")).toBe("receipt.jpg");
  });

  it("says sizes the way people do", () => {
    expect(formatSize(850 * 1024)).toBe("850 KB");
    expect(formatSize(100)).toBe("1 KB");
    expect(formatSize(14.24 * 1024 * 1024)).toBe("14.2 MB");
  });
});

describe("isHeic", () => {
  it("spots iPhone photos only", () => {
    expect(isHeic({ name: "IMG_0042.HEIC" })).toBe(true);
    expect(isHeic({ name: "IMG_0042.heif" })).toBe(true);
    expect(isHeic({ name: "IMG_0042.jpg" })).toBe(false);
  });
});
