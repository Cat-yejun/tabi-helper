import { parseDataUrl } from "@/lib/anthropic";

const PHOTO_PATH = "/storage/v1/object/public/photos/";

// data URL 이나 이 프로젝트의 공개 사진 주소만 읽는다. 다른 주소를 서버가 대신 열어 주지 않는다.
export async function loadImage(image: string): Promise<{ mediaType: string; data: string }> {
  if (image.startsWith("data:")) return parseDataUrl(image);

  let url: URL;
  try {
    url = new URL(image);
  } catch {
    throw new Error("이미지 주소가 올바르지 않습니다");
  }
  const allowed =
    url.origin === new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin &&
    url.pathname.startsWith(PHOTO_PATH) &&
    !/%2f|%5c|%2e/i.test(url.pathname);
  if (!allowed) throw new Error("앱에 올린 사진만 쓸 수 있습니다");

  const r = await fetch(url.origin + url.pathname, { redirect: "error" });
  const mediaType = r.headers.get("content-type") || "";
  if (!r.ok || !mediaType.startsWith("image/")) throw new Error("이미지를 불러오지 못했습니다");
  return { mediaType, data: Buffer.from(await r.arrayBuffer()).toString("base64") };
}
