import { getRequest } from "@tanstack/react-start/server";

const TOKEN = "308d4b154e16b8bb25317694a3d51da87a2559947e665425e7b4d0468b13";
const PATH = "Caravan-article-views-12-24";
const TITLE = "Caravan article views";

export type ArticleViews = Record<string, Record<string, number>>;

type State = { views: ArticleViews };

function textOf(content: unknown) {
  const node = Array.isArray(content) ? content[0] : undefined;
  const children = node && typeof node === "object" && "children" in node ? (node as { children: unknown }).children : [];
  if (!Array.isArray(children)) return "";
  return children.map((part) => (typeof part === "string" ? part : "")).join("");
}

function parseState(content: unknown): State {
  try {
    const data = JSON.parse(textOf(content)) as { views?: ArticleViews };
    return { views: data.views && typeof data.views === "object" ? data.views : {} };
  } catch {
    return { views: {} };
  }
}

async function getState() {
  const response = await fetch(`https://api.telegra.ph/getPage/${PATH}?return_content=true`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: { "cache-control": "no-cache" },
  });
  if (!response.ok) throw new Error(`views ${response.status}`);
  const json = (await response.json()) as { ok?: boolean; result?: { content?: unknown } };
  if (!json.ok) throw new Error("views page");
  return parseState(json.result?.content);
}

async function putState(state: State) {
  const body = new URLSearchParams();
  body.set("access_token", TOKEN);
  body.set("path", PATH);
  body.set("title", TITLE);
  body.set("content", JSON.stringify([{ tag: "pre", children: [JSON.stringify({ views: state.views })] }]));
  const response = await fetch("https://api.telegra.ph/editPage", {
    method: "POST",
    body,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`views ${response.status}`);
  const json = (await response.json()) as { ok?: boolean };
  if (!json.ok) throw new Error("views write");
}

export async function readArticleViews() {
  return (await getState()).views;
}

export async function addArticleView(id: string, lang: string) {
  let ua = "";
  try {
    ua = getRequest()?.headers.get("user-agent") || "";
  } catch {
    return;
  }
  if (!ua || /bot|crawl|spider|preview|facebookexternalhit|whatsapp|slackbot|telegrambot|lighthouse|headless|vercel/i.test(ua)) return;
  const state = await getState();
  const row = { ...(state.views[id] ?? {}) };
  row[lang] = (row[lang] ?? 0) + 1;
  await putState({ views: { ...state.views, [id]: row } });
}
