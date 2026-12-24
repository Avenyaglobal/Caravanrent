import type { Lang } from "@/mirror/locales";
import { checkSeoPost, seoLangs, type SeoLang, type SeoPost } from "@/mirror/seo-post-check";
import airportPost from "./posts/alicante-airport-motorhome-guide.json";

const files = import.meta.glob("./posts/*.json", { eager: true });
const galleryFiles = import.meta.glob("./posts/galleries/*.json", { eager: true });

export type SeoGalleryImage = {
  src: string;
  width: number;
  height: number;
  locales: Record<SeoLang, { alt: string; caption: string }>;
};

export type SeoGallery = {
  articleId: string;
  sectionIndex: number;
  h3Index: number;
  afterParagraphIndex: number;
  images: SeoGalleryImage[];
};

function loadGalleries() {
  const galleries = new Map<string, SeoGallery>();
  for (const mod of Object.values(galleryFiles)) {
    const data = (mod as { default: unknown }).default;
    if (!data || typeof data !== "object") continue;
    const raw = data as {
      articleId?: unknown;
      placement?: { sectionIndex?: unknown; h3Index?: unknown; afterParagraphIndex?: unknown };
      images?: unknown;
    };
    if (typeof raw.articleId !== "string" || !Array.isArray(raw.images)) continue;
    const images: SeoGalleryImage[] = [];
    for (const item of raw.images) {
      if (!item || typeof item !== "object") continue;
      const image = item as { src?: unknown; width?: unknown; height?: unknown; locales?: unknown };
      if (typeof image.src !== "string" || typeof image.width !== "number" || typeof image.height !== "number") continue;
      if (!image.locales || typeof image.locales !== "object") continue;
      const source = { ...(image.locales as Record<string, unknown>) };
      if (source.uk && !source.ua) source.ua = source.uk;
      const locales = {} as SeoGalleryImage["locales"];
      let complete = true;
      for (const lang of seoLangs) {
        const text = source[lang];
        if (!text || typeof text !== "object") {
          complete = false;
          break;
        }
        const copy = text as { alt?: unknown; caption?: unknown };
        if (typeof copy.alt !== "string" || typeof copy.caption !== "string") {
          complete = false;
          break;
        }
        locales[lang] = { alt: copy.alt, caption: copy.caption };
      }
      if (!complete) continue;
      images.push({ src: image.src, width: image.width, height: image.height, locales });
    }
    if (!images.length) continue;
    const place = raw.placement ?? {};
    galleries.set(raw.articleId, {
      articleId: raw.articleId,
      sectionIndex: typeof place.sectionIndex === "number" ? place.sectionIndex : 0,
      h3Index: typeof place.h3Index === "number" ? place.h3Index : 0,
      afterParagraphIndex: typeof place.afterParagraphIndex === "number" ? place.afterParagraphIndex : 1,
      images,
    });
  }
  return galleries;
}

const galleries = loadGalleries();

export function seoGallery(articleId: string) {
  return galleries.get(articleId) ?? null;
}

export function seoPostImagePaths(post: SeoPost) {
  const gallery = galleries.get(post.id);
  return gallery ? [post.image, ...gallery.images.map((image) => image.src)] : [post.image];
}

function loadPosts() {
  const taken = new Set<string>();
  const posts: SeoPost[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  const raws: unknown[] = [airportPost, ...Object.values(files).map((mod) => (mod as { default: unknown }).default)];
  for (const data of raws) {
    const id = data && typeof data === "object" && "id" in data ? String((data as { id: unknown }).id) : "";
    if (id && seen.has(id)) continue;
    if (id) seen.add(id);
    const result = checkSeoPost(data, taken);
    if (!result.ok) {
      errors.push(`${id || "post"}: ${result.errors.join(" ")}`);
      continue;
    }
    for (const locale of Object.values(result.post.locales)) taken.add(locale.slug);
    posts.push(result.post);
  }
  if (errors.length) throw new Error(errors.join("\n"));
  return posts;
}

const posts = loadPosts();

export function seoPosts() {
  return posts;
}

export function publishedSeoPosts() {
  return posts
    .filter((post) => post.status === "published")
    .slice()
    .sort((a, b) => b.datePublished.localeCompare(a.datePublished) || b.dateModified.localeCompare(a.dateModified) || a.id.localeCompare(b.id));
}

export function seoPostBySlug(lang: Lang, slug: string) {
  return posts.find((post) => post.locales[lang].slug === slug) ?? null;
}

export function seoPostByPath(lang: Lang, path: string) {
  const clean = path.replace(/^\/+|\/+$/g, "");
  if (!clean.startsWith("blog/")) return null;
  return seoPostBySlug(lang, clean.slice("blog/".length));
}

export function seoAlternatePath(lang: Lang, path: string, target: Lang) {
  const post = seoPostByPath(lang, path);
  if (!post) return null;
  const slug = `blog/${post.locales[target].slug}`;
  return target === "es" ? `/${slug}` : `/${target}/${slug}`;
}
