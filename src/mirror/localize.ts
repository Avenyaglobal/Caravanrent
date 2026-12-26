import { articlePhrases } from "@/mirror/article-phrases";
import { seoAlternatePath } from "@/mirror/seo-posts";
import { injectHomeBlogCards, injectPublishedBlogCards, injectRecentPosts } from "@/mirror/seo-render";
import { contentSlugs } from "@/mirror/sources";
import { homePlaceLinks } from "@/mirror/places";
import siteHeader from "@/mirror/site-header.html?raw";
import { languageCode, languageName, languages, pagePath, translate, type Lang } from "@/mirror/locales";
import { rentalFactsHtml } from "@/mirror/rental-facts";
import { termsCopy } from "@/mirror/terms-copy";

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  nbsp: " ",
  apos: "'",
};

const pages = new Set(contentSlugs);

function decode(value: string) {
  return value.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? Number.parseInt(entity.slice(2), 16) : Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return entities[entity] ?? match;
  });
}

function encode(value: string) {
  return value.replace(/&/g, "\u0026amp;").replace(/</g, "\u0026lt;").replace(/>/g, "\u0026gt;");
}

function longestPhrase(start: string) {
  return Object.keys(articlePhrases)
    .filter((key) => key.startsWith(start))
    .sort((a, b) => b.length - a.length)[0];
}

const oldCardParts: Record<string, string[]> = {
  "the-advantages-of-traveling-in-motorhomes-in-spain": [
    longestPhrase("Spain, with its sun-drenched beaches"),
    longestPhrase("One of the greatest joys of traveling in a motorhome"),
  ],
  "what-to-take-on-a-motorhome-trip-to-spain-essential-packing-guide": [
    longestPhrase("Traveling by motorhome in Spain offers a unique combination"),
    longestPhrase("Before setting off, make sure you have all necessary documents"),
  ],
  "how-to-choose-a-motorhome-for-rent-and-key-things-to-consider": [
    longestPhrase("Renting a motorhome for a trip is an exciting way"),
    longestPhrase("Start by thinking about the kind of trip"),
    longestPhrase("Motorhomes come in different sizes"),
  ],
};

function clipExcerpt(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 200) return text;
  const slice = text.slice(0, 200);
  const space = slice.lastIndexOf(" ");
  const end = space >= 150 ? space : 200;
  return `${text.slice(0, end).replace(/[,:;.\s]+$/u, "")}…`;
}

function fillBlogExcerpts(html: string, lang: Lang) {
  return html.replace(/<p class="blog-description">[^<]*<\/p>/g, (full, offset: number) => {
    const before = html.slice(Math.max(0, offset - 900), offset);
    const href = [...before.matchAll(/href="([^"]+)"/g)].at(-1)?.[1] ?? "";
    const id = Object.keys(oldCardParts).find((slug) => href.includes(slug));
    if (!id) return full;
    const text = clipExcerpt(
      oldCardParts[id].map((key) => (lang === "en" ? key : (articlePhrases[key]?.[lang] ?? key))).join(" "),
    );
    return `<p class="blog-description">${encode(text)}</p>`;
  });
}

function afterGallery(html: string) {
  const mark = "elementor-widget-gallery";
  const at = html.indexOf(mark);
  if (at < 0) return html;
  const start = html.lastIndexOf("<div", at);
  if (start < 0) return html;
  let depth = 0;
  let i = start;
  while (i < html.length) {
    const open = html.indexOf("<div", i);
    const close = html.indexOf("</div>", i);
    if (close < 0) return html;
    if (open !== -1 && open < close) {
      depth += 1;
      i = open + 4;
    } else {
      depth -= 1;
      i = close + 6;
      if (depth === 0) return `${html.slice(0, i)}<div id="cr-booking-slot"></div>${html.slice(i)}`;
    }
  }
  return html;
}

function rewriteHref(href: string, lang: Lang) {
  if (!href.startsWith("/mirror")) return null;
  const path = href.slice("/mirror".length).replace(/^\/+/, "").replace(/\/+$/, "");
  if (path.startsWith("wp-content") || path.startsWith("wp-includes")) return null;
  if (path !== "" && !pages.has(path)) return null;
  return pagePath(lang, path);
}

const languageFlag: Record<Lang, string> = {
  es: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#c60b1e"/><rect y="3" width="18" height="6" fill="#ffc400"/></svg>`,
  en: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="12" fill="#012169"/><path d="M0 0 L18 12 M18 0 L0 12" stroke="#fff" stroke-width="2.4"/><path d="M0 0 L18 12 M18 0 L0 12" stroke="#c8102e" stroke-width="1.2"/><path d="M9 0 V12 M0 6 H18" stroke="#fff" stroke-width="4"/><path d="M9 0 V12 M0 6 H18" stroke="#c8102e" stroke-width="2.2"/></svg>`,
  fr: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="6" height="12" fill="#0055a4"/><rect x="6" width="6" height="12" fill="#fff"/><rect x="12" width="6" height="12" fill="#ef4135"/></svg>`,
  de: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="4" fill="#000"/><rect y="4" width="18" height="4" fill="#dd0000"/><rect y="8" width="18" height="4" fill="#ffce00"/></svg>`,
  ru: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="4" fill="#fff"/><rect y="4" width="18" height="4" fill="#0039a6"/><rect y="8" width="18" height="4" fill="#d52b1e"/></svg>`,
  ua: `<svg viewBox="0 0 18 12" aria-hidden="true"><rect width="18" height="6" fill="#005bbb"/><rect y="6" width="18" height="6" fill="#ffd500"/></svg>`,
};

function hreflangOf(code: Lang) {
  return code === "ua" ? "uk" : code;
}

function languageItem(lang: Lang, slug: string) {
  const items = languages
    .map((code) => {
      const current = code === lang ? ' aria-current="true"' : "";
      const href = seoAlternatePath(lang, slug, code) ?? pagePath(code, slug);
      return `<li><a href="${href}" hreflang="${hreflangOf(code)}"${current}><span class="lang-flag">${languageFlag[code]}</span>${languageName[code]}</a></li>`;
    })
    .join("");
  return `<li class="elementor-icon-list-item elementor-inline-item lang-switch-item"><details class="lang-switch"><summary class="lang-switch-btn">${languageCode[lang]}</summary><ul class="lang-switch-list">${items}</ul></details></li>`;
}

function sectionHref(lang: Lang, id: string) {
  const base = pagePath(lang);
  return base === "/" ? `/#${id}` : `${base}#${id}`;
}

const menuSections: Record<string, string> = {
  "How It Works": "how",
  "About us": "aboutus",
  "Our fleet": "vans",
  FAQ: "faq",
  Reviews: "reviews",
  Blog: "blog",
  "\u0421ontacts": "contact",
  Contacts: "contact",
};

function stripThemeHeader(html: string) {
  if (!html.includes("elementor-sticky--active")) return html;
  const start = html.indexOf('<header class="header">');
  if (start < 0) return html;
  const end = html.indexOf("</header>", start);
  if (end < 0) return html;
  return html.slice(0, start) + html.slice(end + "</header>".length);
}

const footerSocial = `<ul class="nav-social"><li><a href="https://www.instagram.com/caravanrentalicante" target="_blank" rel="noopener" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a></li><li><a href="https://www.facebook.com/profile.php?id=61572446753379" target="_blank" rel="noopener" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a></li><li><a href="https://www.youtube.com/@caravanrentalicante" target="_blank" rel="noopener" aria-label="YouTube"><i class="fa-brands fa-youtube"></i></a></li><li><a href="https://t.me/caravanrentalicante" target="_blank" rel="noopener" aria-label="Telegram"><i class="fa-brands fa-telegram"></i></a></li></ul>`;

function stripElement(html: string, id: string) {
  const start = html.indexOf(`<div class="elementor-element elementor-element-${id}`);
  if (start < 0) return html;
  const re = /<\/?div\b[^>]*>/g;
  re.lastIndex = start;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + html.slice(match.index + match[0].length);
  }
  return html;
}

function cutSection(html: string, id: string) {
  const marker = html.indexOf(`id="${id}"`);
  if (marker < 0) return null;
  const start = html.lastIndexOf("<section", marker);
  if (start < 0) return null;
  const re = /<\/?section\b[^>]*>/g;
  re.lastIndex = start;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) {
      const end = match.index + match[0].length;
      return { rest: html.slice(0, start) + html.slice(end), section: html.slice(start, end) };
    }
  }
  return null;
}

const googleReview =
  "https://www.google.com/maps?cid=10053196144775619233&hl=es#lrd=0x6c7de1883dccdd2f:0x8b8420a12aad62a1,3";

export function localizeHtml(html: string, lang: Lang, slug = "") {
  let source = html;
  if (slug === "category/blog") source = injectRecentPosts(injectPublishedBlogCards(html, lang), lang);
  if (!slug) source = injectHomeBlogCards(html, lang);
  if (slug === "category/blog" || slug === "privacy-policy-2" || slug === "terms-conditions") {
    source = source
      .replace('<h2 class="breadcrumb-title">', '<h1 class="breadcrumb-title">')
      .replace('</h2><ol class="breadcrumb">', '</h1><ol class="breadcrumb">');
  }
  if (!source.includes("elementor-sticky--active")) {
    source = `${siteHeader}<div class="cr-head-spacer" aria-hidden="true"></div>${source}`;
  }
  source = stripThemeHeader(source);
  let out = source.replace(/href="([^"]+)"/g, (full, href: string) => {
    const next = rewriteHref(decode(href), lang);
    return next ? `href="${next}"` : full;
  });
  out = out.replace(/<link\b[^>]*rel="(?:canonical|shortlink)"[^>]*>/gi, "");

  out = out.replace(/<a\b([^>]*)>/g, (full, attrs: string) => {
    const href = attrs.match(/href="([^"]*)"/)?.[1] ?? "";
    if (!href.startsWith("/") || href.startsWith("//")) return full;
    const next = attrs.replace(/\s+target="_blank"/g, "").replace(/\s+rel="noopener(?: noreferrer)?"/g, "");
    return `<a${next}>`;
  });

  out = out.replace(/<a\b([^>]*)>(\s*)([^<]*?)(\s*)<\/a>/g, (full, attrs: string, lead: string, text: string, trail: string) => {
    if (!/elementor-item|nav-link/.test(attrs)) return full;
    const label = decode(text).replace(/\s+/g, " ").trim();
    const id = menuSections[label];
    if (!id) return full;
    const href = sectionHref(lang, id);
    const nextAttrs = attrs.includes("href=")
      ? attrs.replace(/href="[^"]*"/, `href="${href}"`)
      : ` href="${href}"${attrs}`;
    return `<a${nextAttrs}>${lead}${text}${trail}</a>`;
  });

  out = out.replace(/<a\b([^>]*\btarget="_blank"[^>]*)>/g, (full, attrs: string) => {
    if (/\brel=/.test(attrs)) return full;
    return `<a${attrs} rel="noopener noreferrer">`;
  });

  out = out.replace(/<div class="gtranslate_wrapper[\s\S]*?<div id="google_translate_element2"><\/div><\/div><\/div>/, "");

  if (!slug) {
    out = out.replace(
      '<h2 class="title text-white">Our motorhomes</h2>',
      '<h2 id="vans" class="title text-white">Our motorhomes</h2>',
    );
    const heroEnd = 'How book <span><i class="feather-arrow-right ms-2"></i></span></a></div>';
    const heroStart = out.indexOf('<p class="explore-text">');
    const heroStop = heroStart >= 0 ? out.indexOf(heroEnd, heroStart) : -1;
    if (heroStart >= 0 && heroStop >= 0) {
      const hero = `<div class="cr-hero"><h1>Motorhome rental in Alicante, Torrevieja and Elche</h1><p class="cr-hero-slogan">Your travel story begins here</p><ul class="cr-badges"><li>Wi-Fi Starlink</li><li>Unlimited kilometres</li><li>Free handover at Alicante Airport</li></ul><p class="cr-hero-lead">Your house on wheels on the Costa Blanca. Choose your dates and collect it in Alicante, Torrevieja, Elche or at the airport.</p><div class="view-all cr-hero-actions"><a href="#vans" class="btn btn-view d-inline-flex align-items-center">See availability</a><a href="https://wa.me/34607223726?text=Hola%2C%20solicitud%20desde%20la%20web%20de%20Caravanrent%20Alicante" class="btn btn-view cr-wa" target="_blank" rel="noopener">WhatsApp</a></div><div id="cr-place-slot"></div></div>`;
      out = out.slice(0, heroStart) + hero + out.slice(heroStop + heroEnd.length);
    }
    const cut = cutSection(out, "reviews");
    if (cut) {
      const section = stripElement(cut.section, "298626b").replace(
        '<div id="trustindex-reviews" class="cr-trustindex"></div>',
        `<div id="trustindex-reviews" class="cr-trustindex"></div><p class="cr-review-cta"><a href="${googleReview}" target="_blank" rel="noopener">Leave a review</a></p>`,
      );
      const faq = cut.rest.indexOf('id="faq"');
      const faqStart = faq >= 0 ? cut.rest.lastIndexOf("<section", faq) : -1;
      out = faqStart >= 0 ? cut.rest.slice(0, faqStart) + section + cut.rest.slice(faqStart) : section + cut.rest;
    }
  }

  const modelYear: Record<string, string> = {
    "ford-weinsberg": "2024",
    "peugeot-chausson": "2024",
    "fiat-mclouis-mc4-379": "2025",
    "ford-rimor-kilig-79-plus": "2027",
  };
  if (modelYear[slug]) {
    out = out.replace(
      /(Model:\s*[^<]+<\/span><\/li>)/,
      `$1<li class="elementor-icon-list-item"><span class="elementor-icon-list-text">Year: ${modelYear[slug]}</span></li>`,
    );
  }

  const isofixCount: Record<string, string> = {
    "ford-weinsberg": "2",
    "peugeot-chausson": "3",
    "fiat-mclouis-mc4-379": "0",
    "ford-rimor-kilig-79-plus": "2",
  };
  if (isofixCount[slug]) {
    out = out.replace(
      /(Beds:\s*\d+\s*person<\/span><\/li>)/,
      `$1<li class="elementor-icon-list-item"><span class="elementor-icon-list-text">ISOFIX: ${isofixCount[slug]}</span></li>`,
    );
  }

  out = out.replace(/>([^<]+)</g, (full, text: string) => {
    const key = decode(text).replace(/\s+/g, " ").trim();
    const next = translate(key, lang);
    if (!key || next === key) return full;
    const lead = text.match(/^\s*/)?.[0] ?? "";
    const trail = text.match(/\s*$/)?.[0] ?? "";
    return `>${lead}${encode(next)}${trail}<`;
  });

  out = out.replace(/\b(alt|title)="([^"]*)"/g, (full, attr: string, value: string) => {
    const key = decode(value).replace(/\s+/g, " ").trim();
    const next = translate(key, lang);
    if (!key || next === key) return full;
    return `${attr}="${encode(next)}"`;
  });

  if (slug === "category/blog") out = fillBlogExcerpts(out, lang);
  out = out.replace('<div id="cr-rental-facts"></div>', `<div id="cr-rental-facts">${rentalFactsHtml(lang)}</div>`);
  out = out.replace(
    /<div class="e-gallery-image([^>]*?)data-thumbnail="([^"]+)"([^>]*)>\s*<\/div>/g,
    (_full, before: string, url: string, after: string) =>
      `<div class="e-gallery-image${before}data-thumbnail="${url}"${after}><img src="${url}" alt=""></div>`,
  );
  out = out.replaceAll('action="/mirror/wp-comments-post.php"', 'action="#"');

  let navToggle = 0;
  out = out.replace(/<div class="elementor-menu-toggle"([^>]*)>([\s\S]*?)<\/div>/g, (_full, attrs: string, inner: string) => {
    navToggle += 1;
    const id = `nav-toggle-${navToggle}`;
    return `<input type="checkbox" id="${id}" class="nav-check"><label class="elementor-menu-toggle"${attrs} for="${id}">${inner}</label>`;
  });

  const langItem = languageItem(lang, slug);
  out = out.replace(/<ul class="elementor-icon-list-items elementor-inline-items">([\s\S]*?)<\/ul>/g, (_full, inner: string) => {
    return `<ul class="elementor-icon-list-items elementor-inline-items">${inner}${langItem}</ul>`;
  });

  const cities: Record<Lang, string> = {
    es: "Recogida en Alicante, Torrevieja y Elche",
    en: "Pickup in Alicante, Torrevieja and Elche",
    fr: "Prise en charge à Alicante, Torrevieja et Elche",
    de: "Abholung in Alicante, Torrevieja und Elche",
    ru: "Выдача в Аликанте, Торревьехе и Эльче",
    ua: "Видача в Аліканте, Торрев'єсі та Ельче",
  };
  if (!slug && out.includes('id="cr-place-slot"')) out = out.replace('<div id="cr-place-slot"></div>', homePlaceLinks(lang));
  else if (!slug) out = out.replace("</h1>", `</h1><p class="cr-cities">${cities[lang]}</p>${homePlaceLinks(lang)}`);
  const peugeotPrice = "120";
  const cardMeta: Record<string, Record<Lang, string>> = {
    "Ford - Weinsberg CaraSuite 650 MEG": {
      es: "4 plazas con cinturón de seguridad para viajar y 4 camas para dormir · manual · desde 120 €/día",
      en: "4 seats with seatbelts for travel and 4 beds for sleeping · manual · from €120/day",
      fr: "4 places avec ceinture de sécurité pour voyager et 4 couchages pour dormir · manuelle · dès 120 €/jour",
      de: "4 Sitzplätze mit Sicherheitsgurt für die Fahrt und 4 Schlafplätze · Schaltung · ab 120 €/Tag",
      ru: "4 места с ремнями безопасности для поездки и 4 спальных места · механика · от 120 €/день",
      ua: "4 місця з ременями безпеки для поїздки і 4 спальних місця · механіка · від 120 €/день",
    },
    "Fiat-McLouis MC4 379": {
      es: "5 plazas con cinturón de seguridad para viajar y 5 camas para dormir · automático · desde 130 €/día",
      en: "5 seats with seatbelts for travel and 5 beds for sleeping · automatic · from €130/day",
      fr: "5 places avec ceinture de sécurité pour voyager et 5 couchages pour dormir · automatique · dès 130 €/jour",
      de: "5 Sitzplätze mit Sicherheitsgurt für die Fahrt und 5 Schlafplätze · Automatik · ab 130 €/Tag",
      ru: "5 мест с ремнями безопасности для поездки и 5 спальных мест · автомат · от 130 €/день",
      ua: "5 місць з ременями безпеки для поїздки і 5 спальних місць · автомат · від 130 €/день",
    },
    "Peugeot - Chausson 724 EtapeLine": {
      es: `5 plazas con cinturón de seguridad para viajar y 6 camas para dormir · manual · desde ${peugeotPrice} €/día`,
      en: `5 seats with seatbelts for travel and 6 beds for sleeping · manual · from €${peugeotPrice}/day`,
      fr: `5 places avec ceinture de sécurité pour voyager et 6 couchages pour dormir · manuelle · dès ${peugeotPrice} €/jour`,
      de: `5 Sitzplätze mit Sicherheitsgurt für die Fahrt und 6 Schlafplätze · Schaltung · ab ${peugeotPrice} €/Tag`,
      ru: `5 мест с ремнями безопасности для поездки и 6 спальных мест · механика · от ${peugeotPrice} €/день`,
      ua: `5 місць з ременями безпеки для поїздки і 6 спальних місць · механіка · від ${peugeotPrice} €/день`,
    },
    "Ford Rimor Kilig 79 Plus": {
      es: "7 plazas con cinturón de seguridad para viajar y 7 camas para dormir · automático · desde 130 €/día",
      en: "7 seats with seatbelts for travel and 7 beds for sleeping · automatic · from €130/day",
      fr: "7 places avec ceinture de sécurité pour voyager et 7 couchages pour dormir · automatique · dès 130 €/jour",
      de: "7 Sitzplätze mit Sicherheitsgurt für die Fahrt und 7 Schlafplätze · Automatik · ab 130 €/Tag",
      ru: "7 мест с ремнями безопасности для поездки и 7 спальных мест · автомат · от 130 €/день",
      ua: "7 місць з ременями безпеки для поїздки і 7 спальних місць · автомат · від 130 €/день",
    },
  };
  for (const [name, meta] of Object.entries(cardMeta)) {
    out = out.replaceAll(
      `${name}</figcaption>`,
      `${name}<br><span class="cr-van-meta">${meta[lang]}</span><br><span class="cr-cities">${cities[lang]}</span></figcaption>`,
    );
  }
  out = out.replace(/<div id="(faq_\d+)" class="card-collapse[^"]*">/g, `<div id="$1" class="card-collapse show" style="display:block">`);
  out = out.replace(/<div id="faq_\d+" class="card-collapse show" style="display:block"><p>/g, (full) => full.replace("<p>", `<p style="display:block;color:#201f1d;font-size:16px;line-height:1.45;margin:12px 0 0">`));

  const maps = "https://www.google.com/maps/dir/?api=1&destination=Calle%20La%20Sagra%2092%2C%20Torrevieja";
  out = out.replaceAll('href="tel:+34 607 223 726"', 'href="tel:+34607223726"');
  out = out.replaceAll('href="tel:(+1) 88888 88888"', 'href="tel:+34607223726"');
  out = out.replaceAll("(+1) 88888 88888", "+34 607 223 726");
  out = out.replaceAll('href="mailto:demo@example.com"', 'href="mailto:info@caravanrent-alicante.com"');
  out = out.replaceAll("demo@example.com", "info@caravanrent-alicante.com");
  out = out.replaceAll(
    'href="javascript:void(0);">Torrevieja, calle La Sagra num. 92',
    `href="${maps}" target="_blank" rel="noopener">Torrevieja, calle La Sagra num. 92`,
  );

  if (slug === "terms-conditions" && lang !== "es") {
    const copy = termsCopy(lang);
    out = out.replace(
      /(data-widget_type="text-editor\.default">)[\s\S]*?(<\/div><\/div><\/div><\/div><div class="clearfix")/,
      `$1${copy}$2`,
    );
  }

  if (slug === "ford-weinsberg" || slug === "fiat-mclouis-mc4-379" || slug === "peugeot-chausson" || slug === "ford-rimor-kilig-79-plus") {
    out = afterGallery(out);
  }

  if (lang === "en") {
    out = out.replace(/<p class="explore-text">[\s\S]*?100% Trusted motorhome rental platform<\/p>/, "");
  }
  out = out.replace(/<ul class="nav-social">[\s\S]*?<\/ul>/g, footerSocial);
  out = out.replaceAll("https://www.facebook.com/share/1B68t6WTrZ/", "https://www.facebook.com/profile.php?id=61572446753379");
  out = out.replace(/https:\/\/www\.facebook\.com\/profile\.php\?id=61572446753379(?:&|&)[^"']*/g, "https://www.facebook.com/profile.php?id=61572446753379");
  out = out.replaceAll("callProcessText: 'We are calling you to phone'", "callProcessText: 'We\\'re calling you now'");
  out = out.replaceAll("callSuccessText: 'Thank you.<br/>We are call you back soon.'", "callSuccessText: 'Thank you.<br/>We\\'ll call you back soon.'");

  if (slug === "ford-weinsberg") {
    const link = (path: string, label: string) => `<a href="${pagePath(lang, path)}">${label}</a>`;
    const note: Record<Lang, string> = {
      es: `<h2>Para quién es este Ford Weinsberg</h2><p>El Ford Weinsberg CaraSuite 650 MEG encaja en una pareja o una familia de hasta cuatro personas. Tiene 4 plazas con cinturón de seguridad para viajar y 4 camas para dormir, cambio manual y 2 anclajes ISOFIX. Mide 6,99 m de largo, 2,30 m de ancho y 3,1 m de alto. La recogida y la devolución son en ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} y el ${link("alquiler-autocaravana-aeropuerto-alicante", "aeropuerto de Alicante")}, sin suplemento.</p>`,
      en: `<h2>Who this Ford Weinsberg is for</h2><p>The Ford Weinsberg CaraSuite 650 MEG suits a couple or a family of up to four. It has 4 seats with seatbelts for travel and 4 beds for sleeping, a manual gearbox and 2 ISOFIX mounts. It is 6.99 m long, 2.30 m wide and 3.1 m high. Pickup and return are in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} and at ${link("alquiler-autocaravana-aeropuerto-alicante", "Alicante Airport")}, at no extra cost.</p>`,
      fr: `<h2>À qui convient ce Ford Weinsberg</h2><p>Le Ford Weinsberg CaraSuite 650 MEG convient à un couple ou à une famille de quatre personnes. Il a 4 places avec ceinture de sécurité pour voyager et 4 couchages pour dormir, une boîte manuelle et 2 fixations ISOFIX. Il mesure 6,99 m de long, 2,30 m de large et 3,1 m de haut. La prise en charge et le retour se font à ${link("alquiler-autocaravana-alicante", "Alicante")}, à ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, à ${link("alquiler-autocaravana-elche", "Elche")} et à l'${link("alquiler-autocaravana-aeropuerto-alicante", "aéroport d'Alicante")}, sans supplément.</p>`,
      de: `<h2>Für wen dieses Ford Weinsberg passt</h2><p>Das Ford Weinsberg CaraSuite 650 MEG passt für ein Paar oder eine Familie mit bis zu vier Personen. Es hat 4 Sitzplätze mit Sicherheitsgurt für die Fahrt und 4 Schlafplätze, ein Schaltgetriebe und 2 ISOFIX-Halterungen. Es ist 6,99 m lang, 2,30 m breit und 3,1 m hoch. Abholung und Rückgabe sind in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} und am ${link("alquiler-autocaravana-aeropuerto-alicante", "Flughafen Alicante")}, ohne Aufpreis.</p>`,
      ru: `<h2>Кому подходит этот Ford Weinsberg</h2><p>Ford Weinsberg CaraSuite 650 MEG подходит паре или семье до четырёх человек. В нём 4 места с ремнями безопасности для поездки и 4 спальных места, механическая коробка и 2 крепления ISOFIX. Размеры: 6,99 м в длину, 2,30 м в ширину и 3,1 м в высоту. Выдача и возврат в ${link("alquiler-autocaravana-alicante", "Аликанте")}, ${link("alquiler-autocaravana-torrevieja", "Торревьехе")}, ${link("alquiler-autocaravana-elche", "Эльче")} и в ${link("alquiler-autocaravana-aeropuerto-alicante", "аэропорту Аликанте")}, без доплаты.</p>`,
      ua: `<h2>Кому підходить цей Ford Weinsberg</h2><p>Ford Weinsberg CaraSuite 650 MEG підходить парі або родині до чотирьох осіб. У ньому 4 місця з ременями безпеки для поїздки і 4 спальних місця, механічна коробка і 2 кріплення ISOFIX. Розміри: 6,99 м завдовжки, 2,30 м завширшки і 3,1 м заввишки. Видача і повернення в ${link("alquiler-autocaravana-alicante", "Аліканте")}, ${link("alquiler-autocaravana-torrevieja", "Торрев'єсі")}, ${link("alquiler-autocaravana-elche", "Ельче")} та в ${link("alquiler-autocaravana-aeropuerto-alicante", "аеропорту Аліканте")}, без доплати.</p>`,
    };
    out = out.replace('<div id="cr-booking-slot"></div>', `<div class="cr-vehicle-note">${note[lang]}</div><div id="cr-booking-slot"></div>`);
  }

  if (slug === "ford-rimor-kilig-79-plus") {
    const link = (path: string, label: string) => `<a href="${pagePath(lang, path)}">${label}</a>`;
    const note: Record<Lang, string> = {
      es: `<h2>Para quién es este Ford Rimor</h2><p>El Ford Rimor Kilig 79 Plus es automático y tiene las mismas condiciones que el McLouis: desde 130 € al día y depósito de 1.200 €. Lleva 7 plazas con cinturón de seguridad para viajar y 7 camas para dormir: literas traseras, cama basculante y dinette convertible. Tiene 2 anclajes ISOFIX. Mide 6,97 m de largo, 2,34 m de ancho y 3,1 m de alto. La recogida y la devolución son en ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} y el ${link("alquiler-autocaravana-aeropuerto-alicante", "aeropuerto de Alicante")}, sin suplemento.</p>`,
      en: `<h2>Who this Ford Rimor is for</h2><p>The Ford Rimor Kilig 79 Plus is automatic and follows the same conditions as the McLouis: from €130 a day and a €1,200 deposit. It has 7 seats with seatbelts for travel and 7 beds for sleeping: rear bunks, a drop-down bed and a convertible dinette. It has 2 ISOFIX mounts. It is 6.97 m long, 2.34 m wide and 3.1 m high. Pickup and return are in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} and at ${link("alquiler-autocaravana-aeropuerto-alicante", "Alicante Airport")}, at no extra cost.</p>`,
      fr: `<h2>À qui convient ce Ford Rimor</h2><p>Le Ford Rimor Kilig 79 Plus est automatique et suit les mêmes conditions que le McLouis : dès 130 € par jour et une caution de 1 200 €. Il a 7 places avec ceinture de sécurité pour voyager et 7 couchages pour dormir : lits superposés à l'arrière, lit relevable et dinette convertible. Il a 2 fixations ISOFIX. Il mesure 6,97 m de long, 2,34 m de large et 3,1 m de haut. La prise en charge et le retour se font à ${link("alquiler-autocaravana-alicante", "Alicante")}, à ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, à ${link("alquiler-autocaravana-elche", "Elche")} et à l'${link("alquiler-autocaravana-aeropuerto-alicante", "aéroport d'Alicante")}, sans supplément.</p>`,
      de: `<h2>Für wen dieses Ford Rimor passt</h2><p>Das Ford Rimor Kilig 79 Plus hat ein Automatikgetriebe und dieselben Bedingungen wie der McLouis: ab 130 € pro Tag und 1.200 € Kaution. Es hat 7 Sitzplätze mit Sicherheitsgurt für die Fahrt und 7 Schlafplätze: Heck-Etagenbetten, ein Hubbett und eine umbaubare Sitzgruppe. Es hat 2 ISOFIX-Halterungen. Es ist 6,97 m lang, 2,34 m breit und 3,1 m hoch. Abholung und Rückgabe sind in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} und am ${link("alquiler-autocaravana-aeropuerto-alicante", "Flughafen Alicante")}, ohne Aufpreis.</p>`,
      ru: `<h2>Кому подходит этот Ford Rimor</h2><p>Ford Rimor Kilig 79 Plus — автомат, условия как у McLouis: от 130 € в день и депозит 1 200 €. В нём 7 мест с ремнями безопасности для поездки и 7 спальных мест: задние двухъярусные кровати, опускная кровать и раскладывающийся диван. Есть 2 крепления ISOFIX. Размеры: 6,97 м в длину, 2,34 м в ширину и 3,1 м в высоту. Выдача и возврат в ${link("alquiler-autocaravana-alicante", "Аликанте")}, ${link("alquiler-autocaravana-torrevieja", "Торревьехе")}, ${link("alquiler-autocaravana-elche", "Эльче")} и в ${link("alquiler-autocaravana-aeropuerto-alicante", "аэропорту Аликанте")}, без доплаты.</p>`,
      ua: `<h2>Кому підходить цей Ford Rimor</h2><p>Ford Rimor Kilig 79 Plus — автомат, умови як у McLouis: від 130 € на день і депозит 1 200 €. У ньому 7 місць з ременями безпеки для поїздки і 7 спальних місць: задні двоярусні ліжка, підйомне ліжко і розкладний диван. Є 2 кріплення ISOFIX. Розміри: 6,97 м завдовжки, 2,34 м завширшки і 3,1 м заввишки. Видача і повернення в ${link("alquiler-autocaravana-alicante", "Аліканте")}, ${link("alquiler-autocaravana-torrevieja", "Торрев'єсі")}, ${link("alquiler-autocaravana-elche", "Ельче")} та в ${link("alquiler-autocaravana-aeropuerto-alicante", "аеропорту Аліканте")}, без доплати.</p>`,
    };
    out = out.replace('<div id="cr-booking-slot"></div>', `<div class="cr-vehicle-note">${note[lang]}</div><div id="cr-booking-slot"></div>`);
  }

  if (slug === "fiat-mclouis-mc4-379" || slug === "peugeot-chausson") {
    const link = (path: string, label: string) => `<a href="${pagePath(lang, path)}">${label}</a>`;
    const hand: Record<Lang, string> = {
      es: `La recogida y la devolución son en ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} y el ${link("alquiler-autocaravana-aeropuerto-alicante", "aeropuerto de Alicante")}, sin suplemento.`,
      en: `Pickup and return are in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} and at ${link("alquiler-autocaravana-aeropuerto-alicante", "Alicante Airport")}, at no extra cost.`,
      fr: `La prise en charge et le retour se font à ${link("alquiler-autocaravana-alicante", "Alicante")}, à ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, à ${link("alquiler-autocaravana-elche", "Elche")} et à l'${link("alquiler-autocaravana-aeropuerto-alicante", "aéroport d'Alicante")}, sans supplément.`,
      de: `Abholung und Rückgabe sind in ${link("alquiler-autocaravana-alicante", "Alicante")}, ${link("alquiler-autocaravana-torrevieja", "Torrevieja")}, ${link("alquiler-autocaravana-elche", "Elche")} und am ${link("alquiler-autocaravana-aeropuerto-alicante", "Flughafen Alicante")}, ohne Aufpreis.`,
      ru: `Выдача и возврат в ${link("alquiler-autocaravana-alicante", "Аликанте")}, ${link("alquiler-autocaravana-torrevieja", "Торревьехе")}, ${link("alquiler-autocaravana-elche", "Эльче")} и в ${link("alquiler-autocaravana-aeropuerto-alicante", "аэропорту Аликанте")}, без доплаты.`,
      ua: `Видача і повернення в ${link("alquiler-autocaravana-alicante", "Аліканте")}, ${link("alquiler-autocaravana-torrevieja", "Торрев'єсі")}, ${link("alquiler-autocaravana-elche", "Ельче")} та в ${link("alquiler-autocaravana-aeropuerto-alicante", "аеропорту Аліканте")}, без доплати.`,
    };
    const note: Record<string, Record<Lang, string>> = {
      "fiat-mclouis-mc4-379": {
        es: `<h2>Para quién es este Fiat McLouis</h2><p>El Fiat McLouis MC4 379 es automático y encaja en una familia o un grupo de hasta cinco personas. Tiene 5 plazas con cinturón de seguridad para viajar y 5 camas para dormir. El alquiler parte de 130 € al día y el depósito es de 1.200 €. Mide 7,45 m de largo, 2,30 m de ancho y 3,1 m de alto. ${hand.es}</p>`,
        en: `<h2>Who this Fiat McLouis is for</h2><p>The Fiat McLouis MC4 379 is automatic and suits a family or a group of up to five. It has 5 seats with seatbelts for travel and 5 beds for sleeping. Rental starts at €130 a day and the deposit is €1,200. It is 7.45 m long, 2.30 m wide and 3.1 m high. ${hand.en}</p>`,
        fr: `<h2>À qui convient ce Fiat McLouis</h2><p>Le Fiat McLouis MC4 379 est automatique et convient à une famille ou à un groupe de cinq personnes. Il a 5 places avec ceinture de sécurité pour voyager et 5 couchages pour dormir. La location part de 130 € par jour et la caution est de 1 200 €. Il mesure 7,45 m de long, 2,30 m de large et 3,1 m de haut. ${hand.fr}</p>`,
        de: `<h2>Für wen dieser Fiat McLouis passt</h2><p>Der Fiat McLouis MC4 379 hat ein Automatikgetriebe und passt für eine Familie oder eine Gruppe von bis zu fünf Personen. Es hat 5 Sitzplätze mit Sicherheitsgurt für die Fahrt und 5 Schlafplätze. Die Miete beginnt bei 130 € pro Tag, die Kaution beträgt 1.200 €. Es ist 7,45 m lang, 2,30 m breit und 3,1 m hoch. ${hand.de}</p>`,
        ru: `<h2>Кому подходит этот Fiat McLouis</h2><p>Fiat McLouis MC4 379 — автомат и подходит семье или компании до пяти человек. В нём 5 мест с ремнями безопасности для поездки и 5 спальных мест. Аренда от 130 € в день, депозит 1 200 €. Размеры: 7,45 м в длину, 2,30 м в ширину и 3,1 м в высоту. ${hand.ru}</p>`,
        ua: `<h2>Кому підходить цей Fiat McLouis</h2><p>Fiat McLouis MC4 379 — автомат і підходить родині або компанії до п'яти осіб. У ньому 5 місць з ременями безпеки для поїздки і 5 спальних місць. Оренда від 130 € на день, депозит 1 200 €. Розміри: 7,45 м завдовжки, 2,30 м завширшки і 3,1 м заввишки. ${hand.ua}</p>`,
      },
      "peugeot-chausson": {
        es: `<h2>Para quién es este Peugeot Chausson</h2><p>El Peugeot Chausson 724 EtapeLine tiene cambio manual y encaja en una familia de hasta cinco personas en ruta. Tiene 5 plazas con cinturón de seguridad para viajar y 6 camas para dormir, y 3 anclajes ISOFIX. El alquiler parte de 120 € al día y el depósito es de 1.000 €. Mide 7,17 m de largo, 2,30 m de ancho y 3,1 m de alto. ${hand.es}</p>`,
        en: `<h2>Who this Peugeot Chausson is for</h2><p>The Peugeot Chausson 724 EtapeLine has a manual gearbox and suits a family of up to five while travelling. It has 5 seats with seatbelts for travel and 6 beds for sleeping, and 3 ISOFIX mounts. Rental starts at €120 a day and the deposit is €1,000. It is 7.17 m long, 2.30 m wide and 3.1 m high. ${hand.en}</p>`,
        fr: `<h2>À qui convient ce Peugeot Chausson</h2><p>Le Peugeot Chausson 724 EtapeLine a une boîte manuelle et convient à une famille de cinq personnes en route. Il a 5 places avec ceinture de sécurité pour voyager et 6 couchages pour dormir, et 3 fixations ISOFIX. La location part de 120 € par jour et la caution est de 1 000 €. Il mesure 7,17 m de long, 2,30 m de large et 3,1 m de haut. ${hand.fr}</p>`,
        de: `<h2>Für wen dieser Peugeot Chausson passt</h2><p>Der Peugeot Chausson 724 EtapeLine hat ein Schaltgetriebe und passt für eine Familie von bis zu fünf Personen auf der Fahrt. Es hat 5 Sitzplätze mit Sicherheitsgurt für die Fahrt und 6 Schlafplätze und 3 ISOFIX-Halterungen. Die Miete beginnt bei 120 € pro Tag, die Kaution beträgt 1.000 €. Es ist 7,17 m lang, 2,30 m breit und 3,1 m hoch. ${hand.de}</p>`,
        ru: `<h2>Кому подходит этот Peugeot Chausson</h2><p>Peugeot Chausson 724 EtapeLine — механика и подходит семье до пяти человек в пути. В нём 5 мест с ремнями безопасности для поездки и 6 спальных мест, и 3 крепления ISOFIX. Аренда от 120 € в день, депозит 1 000 €. Размеры: 7,17 м в длину, 2,30 м в ширину и 3,1 м в высоту. ${hand.ru}</p>`,
        ua: `<h2>Кому підходить цей Peugeot Chausson</h2><p>Peugeot Chausson 724 EtapeLine — механіка і підходить родині до п'яти осіб у дорозі. У ньому 5 місць з ременями безпеки для поїздки і 6 спальних місць, і 3 кріплення ISOFIX. Оренда від 120 € на день, депозит 1 000 €. Розміри: 7,17 м завдовжки, 2,30 м завширшки і 3,1 м заввишки. ${hand.ua}</p>`,
      },
    };
    out = out.replace('<div id="cr-booking-slot"></div>', `<div class="cr-vehicle-note">${note[slug][lang]}</div><div id="cr-booking-slot"></div>`);
  }

  const vehicleHeading: Record<string, Record<Lang, string>> = {
    "ford-weinsberg": {
      es: "Alquiler Ford Weinsberg en Alicante",
      en: "Ford Weinsberg motorhome rental in Alicante",
      fr: "Location Ford Weinsberg à Alicante",
      de: "Ford Weinsberg in Alicante mieten",
      ru: "Аренда Ford Weinsberg в Аликанте",
      ua: "Оренда Ford Weinsberg в Аліканте",
    },
    "fiat-mclouis-mc4-379": {
      es: "Alquiler Fiat McLouis en Alicante",
      en: "Fiat McLouis motorhome rental in Alicante",
      fr: "Location Fiat McLouis à Alicante",
      de: "Fiat McLouis in Alicante mieten",
      ru: "Аренда Fiat McLouis в Аликанте",
      ua: "Оренда Fiat McLouis в Аліканте",
    },
    "peugeot-chausson": {
      es: "Alquiler Peugeot Chausson en Alicante",
      en: "Peugeot Chausson motorhome rental in Alicante",
      fr: "Location Peugeot Chausson à Alicante",
      de: "Peugeot Chausson in Alicante mieten",
      ru: "Аренда Peugeot Chausson в Аликанте",
      ua: "Оренда Peugeot Chausson в Аліканте",
    },
    "ford-rimor-kilig-79-plus": {
      es: "Alquiler Ford Rimor Kilig 79 Plus en Alicante",
      en: "Ford Rimor Kilig 79 Plus motorhome rental in Alicante",
      fr: "Location Ford Rimor Kilig 79 Plus à Alicante",
      de: "Ford Rimor Kilig 79 Plus in Alicante mieten",
      ru: "Аренда Ford Rimor Kilig 79 Plus в Аликанте",
      ua: "Оренда Ford Rimor Kilig 79 Plus в Аліканте",
    },
  };
  if (vehicleHeading[slug]) {
    out = out.replace(
      /<h2 class="breadcrumb-title">[\s\S]*?<\/h2>/,
      `<h1 class="breadcrumb-title">${vehicleHeading[slug][lang]}</h1>`,
    );
  }

  const planAlt: Record<string, Record<Lang, string>> = {
    "ford-weinsberg": {
      es: "Plano del Ford Weinsberg",
      en: "Ford Weinsberg floor plan",
      fr: "Plan du Ford Weinsberg",
      de: "Grundriss Ford Weinsberg",
      ru: "Планировка Ford Weinsberg",
      ua: "Планування Ford Weinsberg",
    },
    "peugeot-chausson": {
      es: "Plano del Peugeot Chausson",
      en: "Peugeot Chausson floor plan",
      fr: "Plan du Peugeot Chausson",
      de: "Grundriss Peugeot Chausson",
      ru: "Планировка Peugeot Chausson",
      ua: "Планування Peugeot Chausson",
    },
    "fiat-mclouis-mc4-379": {
      es: "Plano del Fiat McLouis",
      en: "Fiat McLouis floor plan",
      fr: "Plan du Fiat McLouis",
      de: "Grundriss Fiat McLouis",
      ru: "Планировка Fiat McLouis",
      ua: "Планування Fiat McLouis",
    },
    "ford-rimor-kilig-79-plus": {
      es: "Plano del Ford Rimor",
      en: "Ford Rimor floor plan",
      fr: "Plan du Ford Rimor",
      de: "Grundriss Ford Rimor",
      ru: "Планировка Ford Rimor",
      ua: "Планування Ford Rimor",
    },
  };
  if (planAlt[slug]) {
    const english = planAlt[slug].en;
    out = out.replaceAll(english, planAlt[slug][lang]);
  }

  return out;
}
