export type ReceiptSharePayload =
  | { kind: "files"; data: ShareData }
  | { kind: "url"; data: ShareData }
  | { kind: "clipboard"; url: string }
  | { kind: "unavailable" };

function canShareData(data: ShareData): boolean {
  if (typeof navigator === "undefined") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    // Without canShare, only attempt URL/text share (file share is unreliable).
    return !data.files?.length;
  }
  try {
    return navigator.canShare(data);
  } catch {
    return false;
  }
}

export function toAbsoluteShareUrl(shareUrl: string, origin: string): string {
  if (!shareUrl) {
    return "";
  }
  if (/^https?:\/\//i.test(shareUrl)) {
    return shareUrl;
  }
  try {
    return new URL(shareUrl, origin).href;
  } catch {
    return shareUrl;
  }
}

/**
 * Pick a share strategy that can be started synchronously from a click handler.
 * Never requires awaiting PDF generation before opening the sheet.
 */
export function resolveReceiptSharePayload(options: {
  file: File | null;
  shareUrl: string;
  title: string;
  hasShare: boolean;
}): ReceiptSharePayload {
  const { file, shareUrl, title, hasShare } = options;

  if (hasShare && file) {
    const fileData: ShareData = {
      files: [file],
      title,
      text: title,
    };
    if (canShareData(fileData)) {
      return { kind: "files", data: fileData };
    }
  }

  if (hasShare && shareUrl) {
    const urlData: ShareData = {
      title,
      text: title,
      url: shareUrl,
    };
    if (canShareData(urlData)) {
      return { kind: "url", data: urlData };
    }
    // Some browsers expose share() but canShare(url) is missing/false — still try.
    if (typeof navigator.canShare !== "function") {
      return { kind: "url", data: urlData };
    }
  }

  if (shareUrl) {
    return { kind: "clipboard", url: shareUrl };
  }

  return { kind: "unavailable" };
}
