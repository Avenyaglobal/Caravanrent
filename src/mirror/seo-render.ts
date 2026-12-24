import articleHtml from "../../public/mirror/the-advantages-of-traveling-in-motorhomes-in-spain/index.html?raw";
import { pagePath, translate, type Lang } from "@/mirror/locales";
import { articleBodyHtml, esc, type InlineGallery, type SeoPost } from "@/mirror/seo-post-check";
import { seoGallery, seoPostByPath, seoPosts } from "@/mirror/seo-posts";

function extractBody(html: string) {
  const match = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  return match ? match[1] : html;
}

const shell = extractBody(articleHtml);

function replaceDivInner(html: string, className: string, inner: string) {
  const open = `<div class="${className}">`;
  const at = html.indexOf(open);
  if (at < 0) return html;
  const start = at + open.length;
  let depth = 1;
  let i = start;
  while (i < html.length && depth > 0) {
    const nextOpen = html.indexOf("<div", i);
    const nextClose = html.indexOf("</div>", i);
    if (nextClose < 0) return html;
    if (nextOpen !== -1 && nextOpen < nextClose) {
      depth += 1;
      i = nextOpen + 4;
    } else {
      depth -= 1;
      if (depth === 0) return `${html.slice(0, start)}${inner}${html.slice(nextClose)}`;
      i = nextClose + 6;
    }
  }
  return html;
}

export function renderSeoArticle(path: string, lang: Lang) {
  const post = seoPostByPath(lang, path);
  if (!post) return null;
  const locale = post.locales[lang];
  const title = esc(locale.h1);
  let html = shell
    .replace("<h1>The Advantages of Traveling in Motorhomes in Spain</h1>", `<h1>${title}</h1>`)
    .replace(
      '<h2 class="breadcrumb-title">The Advantages of Traveling in Motorhomes in Spain</h2>',
      `<h2 class="breadcrumb-title">${title}</h2>`,
    )
    .replace(
      '<li class="breadcrumb-item">The Advantages of Traveling in Motorhomes in Spain</li>',
      `<li class="breadcrumb-item">${title}</li>`,
    );
  html = html.replace("August 5, 2024", shownDate(post.datePublished, lang));
  html = replaceRecentPosts(html, lang, post.id);
  html = replacePreviousPost(html, lang, post.id);
  const heroEnd = html.indexOf('<div class="blog-description entry-content">');
  const hero = html.slice(0, heroEnd);
  const rest = html.slice(heroEnd);
  const imgAt = hero.indexOf('<img fetchpriority="high"');
  const imgClose = imgAt < 0 ? -1 : hero.indexOf(">", imgAt);
  const cover = coverSize[post.image] ?? [1500, 1000];
  const image = `<img width="${cover[0]}" height="${cover[1]}" src="${esc(post.image)}" class="img-fluid wp-post-image" alt="${esc(locale.alt)}" decoding="async">`;
  let heroHtml = hero;
  if (imgAt >= 0) {
    const open = hero.lastIndexOf("<a ", imgAt);
    const close = hero.indexOf("</a>", imgClose);
    const wrapped = open >= 0 && close > imgClose && /^<a\b[^>]*>\s*$/.test(hero.slice(open, imgAt));
    heroHtml = wrapped
      ? `${hero.slice(0, open)}${image}${hero.slice(close + "</a>".length)}`
      : `${hero.slice(0, imgAt)}${image}${hero.slice(imgClose + 1)}`;
  }
  return replaceDivInner(heroHtml + rest, "blog-description entry-content", articleBodyHtml(locale, lang, inlineGallery(post, lang)));
}

const coverSize: Record<string, [number, number]> = {
  "/blog/rimor-kilig-79-plus-2027-alicante.webp": [1536, 865],
};

function inlineGallery(post: SeoPost, lang: Lang): InlineGallery | null {
  const gallery = seoGallery(post.id);
  if (!gallery) return null;
  return {
    sectionIndex: gallery.sectionIndex,
    h3Index: gallery.h3Index,
    afterParagraphIndex: gallery.afterParagraphIndex,
    images: gallery.images.map((image) => ({
      src: image.src,
      width: image.width,
      height: image.height,
      alt: image.locales[lang].alt,
      caption: image.locales[lang].caption,
    })),
  };
}

function publishedPosts() {
  return seoPosts()
    .filter((post) => post.status === "published")
    .slice()
    .sort((a, b) => b.datePublished.localeCompare(a.datePublished) || b.dateModified.localeCompare(a.dateModified) || a.id.localeCompare(b.id));
}

const classicPosts = [
  {
    id: "the-advantages-of-traveling-in-motorhomes-in-spain",
    date: "2026-10-15",
    title: "The Advantages of Traveling in Motorhomes in Spain",
    image: "/mirror/wp-content/uploads/2024/01/mh.jpg",
  },
  {
    id: "what-to-take-on-a-motorhome-trip-to-spain-essential-packing-guide",
    date: "2026-09-18",
    title: "What to Take on a Motorhome Trip to Spain: Essential Packing Guide",
    image: "/mirror/wp-content/uploads/2024/01/motorhome3.jpg",
  },
  {
    id: "how-to-choose-a-motorhome-for-rent-and-key-things-to-consider",
    date: "2026-08-20",
    title: "How to Choose a Motorhome for Rent and Key Things to Consider",
    image: "/mirror/wp-content/uploads/2024/01/motorhomerent.jpg",
  },
];

type ListedPost = { id: string; date: string; href: string; title: string; image: string; alt: string };

function listedPosts(lang: Lang): ListedPost[] {
  const fresh = publishedPosts().map((post) => {
    const locale = post.locales[lang];
    return {
      id: post.id,
      date: post.datePublished,
      href: pagePath(lang, `blog/${locale.slug}`),
      title: locale.h1,
      image: post.image,
      alt: locale.alt,
    };
  });
  const older = classicPosts.map((post) => {
    const title = translate(post.title, lang);
    return { id: post.id, date: post.date, href: pagePath(lang, post.id), title, image: post.image, alt: title };
  });
  return [...fresh, ...older].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

function recentItem(post: ListedPost, lang: Lang) {
  const href = esc(post.href);
  return `<div class="article"><div class="article-blog"> <a href="${href}"> <img class="img-fluid" src="${esc(post.image)}" alt="${esc(post.alt)}"> </a></div><div class="article-content"><h5><a href="${href}">${esc(post.title)}</a></h5><div class="article-date"> <i class="fa-solid fa-calendar-days"></i> <span>${esc(shownDate(post.date, lang))}</span></div></div></div>`;
}

function replaceRecentPosts(html: string, lang: Lang, currentId: string) {
  const start = html.indexOf('<h4 class="">Recent Post</h4>');
  const end = html.indexOf('<div id="search-2"', start);
  if (start < 0 || end < 0) return html;
  const head = '<h4 class="">Recent Post</h4>';
  const items = listedPosts(lang)
    .filter((post) => post.id !== currentId)
    .slice(0, 3)
    .map((post) => recentItem(post, lang))
    .join("");
  return `${html.slice(0, start + head.length)}${items}${html.slice(end)}`;
}

export function injectRecentPosts(html: string, lang: Lang) {
  return replaceRecentPosts(html, lang, "");
}

function replacePreviousPost(html: string, lang: Lang, currentId: string) {
  const start = html.indexOf('<div class="blogdetails-pagination">');
  const end = html.indexOf('<div class="content_comments">', start);
  if (start < 0 || end < 0) return html;
  const posts = listedPosts(lang);
  const index = posts.findIndex((post) => post.id === currentId);
  const previous = index >= 0 ? posts[index + 1] : undefined;
  const block = previous
    ? `<div class="blogdetails-pagination"><ul><li><a href="${esc(previous.href)}" class="prev-link"><i class="fas fa-regular fa-arrow-left"></i>Previous Post</a> <a href="${esc(previous.href)}"><h3>${esc(previous.title)}</h3> </a></li><li></li></ul></div>`
    : `<div class="blogdetails-pagination"><ul><li></li><li></li></ul></div>`;
  return `${html.slice(0, start)}${block}${html.slice(end)}`;
}

export function injectPublishedBlogCards(html: string, lang: Lang) {
  const posts = publishedPosts();
  if (!posts.length) return html;
  const mark = "<article id=\"post-";
  const at = html.indexOf(mark);
  if (at < 0) return html;
  return `${html.slice(0, at)}${posts.map((post) => cardHtml(post, lang)).join("")}${html.slice(at)}`;
}

export function injectHomeBlogCards(html: string, lang: Lang) {
  const posts = publishedPosts();
  if (!posts.length) return html;
  const mark = 'data-widget_type="dreamsrent_elementor_blog.default"';
  const widget = html.indexOf(mark);
  if (widget < 0) return html;
  const row = html.indexOf('<div class="row">', widget);
  if (row < 0) return html;
  const insert = row + '<div class="row">'.length;
  return `${html.slice(0, insert)}${posts.map((post) => homeCardHtml(post, lang)).join("")}${html.slice(insert)}`;
}

function cardExcerpt(locale: SeoPost["locales"]["es"]) {
  const parts: string[] = [];
  for (const section of locale.sections) {
    for (const paragraph of section.paragraphs) parts.push(typeof paragraph === "string" ? paragraph : paragraph.text);
    for (const block of section.h3 ?? []) {
      for (const paragraph of block.paragraphs) parts.push(typeof paragraph === "string" ? paragraph : paragraph.text);
    }
  }
  return clipExcerpt(parts.join(" "));
}

function clipExcerpt(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 200) return text;
  const slice = text.slice(0, 200);
  const space = slice.lastIndexOf(" ");
  const end = space >= 150 ? space : 200;
  return `${text.slice(0, end).replace(/[,:;.\s]+$/u, "")}…`;
}

function shownDate(iso: string, lang: Lang) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const locale = lang === "ua" ? "uk-UA" : lang === "en" ? "en-US" : `${lang}-${lang.toUpperCase()}`;
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    .format(date)
    .replace(/ г\.$/u, "")
    .replace(/ р\.$/u, "");
}

function homeCardHtml(post: SeoPost, lang: Lang) {
  const locale = post.locales[lang];
  const href = pagePath(lang, `blog/${locale.slug}`);
  const avatar =
    "https://secure.gravatar.com/avatar/5222de8343502149d945eb3da898b1d9aae3ed388a4013a50e17a45a9692ca21?s=32&d=mm&r=g";
  return `<div class="col-xl-4 col-lg-4 col-md-4 col-12 flex"><div class="blog grid-blog"><div class="blog-image"><img loading="lazy" decoding="async" class="img-fluid" src="${esc(post.image)}" width="416" height="286" alt="${esc(locale.alt)}"></div><div class="blog-content"><p class="blog-category"></p><h3 class="blog-title"><a href="${esc(href)}">${esc(locale.h1)}</a></h3><div class="blog-description">${esc(cardExcerpt(locale))}</div><ul class="meta-item"><li><div class="post-author"><div class="post-author-img"><img alt="" src="${avatar}" class="avatar avatar-32 photo" height="32" width="32"></div><span class="author-name">Адміністратор</span></div></li><li class="date-icon"><i class="fa-solid fa-calendar-days"></i><span>${esc(shownDate(post.datePublished, lang))}</span></li></ul></div></div></div>`;
}

function cardHtml(post: SeoPost, lang: Lang) {
  const locale = post.locales[lang];
  const href = pagePath(lang, `blog/${locale.slug}`);
  const blog = pagePath(lang, "category/blog");
  const avatar =
    "https://secure.gravatar.com/avatar/5222de8343502149d945eb3da898b1d9aae3ed388a4013a50e17a45a9692ca21?s=30&d=mm&r=g";
  return `<article class="post-wrap post type-post status-publish format-standard has-post-thumbnail hentry category-blog"><div class="blog grid-blog"><div class="blog-image-list"><a href="${esc(href)}"><img width="855" height="570" src="${esc(post.image)}" class="img-fluid wp-post-image" alt="${esc(locale.alt)}" decoding="async"></a></div><div class="blog-content"><div class="blog-list-date"><p class="blog-category"> <a href="${esc(blog)}"><span> Blog </span></a></p><ul class="meta-item-list"><li><div class="post-author"><div class="post-author-img"> <img alt="" src="${avatar}" class="avatar avatar-30 photo" height="30" width="30" decoding="async"></div> <a href="javascript:void(0)"><span>Адміністратор</span></a></div></li><li class="date-icon ms-3"> <i class="fa-solid fa-calendar-days"></i><span>${esc(shownDate(post.datePublished, lang))}</span></li><li class="date-icon ms-3"><i class="fa-solid fa-comments"></i><span>No Comments</span></li></ul></div><h3 class="blog-title"><a href="${esc(href)}">${esc(locale.h1)}</a></h3><p class="blog-description">${esc(cardExcerpt(locale))}</p></div></div></article>`;
}
