import { createServerFn } from "@tanstack/react-start";
import { seoPosts } from "@/mirror/seo-posts";

const langs = new Set(["es", "en", "fr", "de", "ru", "ua"]);
const classic = new Set([
  "the-advantages-of-traveling-in-motorhomes-in-spain",
  "what-to-take-on-a-motorhome-trip-to-spain-essential-packing-guide",
  "how-to-choose-a-motorhome-for-rent-and-key-things-to-consider",
]);

function knownArticle(id: string) {
  return classic.has(id) || seoPosts().some((post) => post.id === id);
}

export const recordArticleView = createServerFn({ method: "POST" })
  .inputValidator((input: { id: string; lang: string }) => {
    const id = String(input?.id || "");
    const lang = String(input?.lang || "");
    if (!knownArticle(id) || !langs.has(lang)) throw new Error("article");
    return { id, lang };
  })
  .handler(async ({ data }) => {
    const { addArticleView } = await import("./article-views.server");
    await addArticleView(data.id, data.lang);
    return { ok: true as const };
  });
