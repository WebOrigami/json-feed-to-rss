/**
 * Convert an object in JSON Feed format to RSS XML text
 *
 * @param {any} jsonFeed
 * @param {any} options
 */
export default function jsonFeedToRss(jsonFeed, options = {}) {
  const { description, home_page_url, items, title } = jsonFeed;

  let { feed_url, language } = options;
  if (!feed_url && jsonFeed.feed_url) {
    // Presume that the RSS feed lives in same location as feed_url
    // but with a .xml extension.
    feed_url = jsonFeed.feed_url;
    if (feed_url.endsWith(".json")) {
      feed_url = feed_url.replace(".json", ".xml");
    }
  }

  validateXmlCharacters(description);
  validateXmlCharacters(home_page_url);
  validateXmlCharacters(title);
  validateXmlCharacters(feed_url);
  validateXmlCharacters(language);

  const imageUrl = jsonFeed.icon || jsonFeed.favicon;
  let imageElement = "";
  if (imageUrl && title && home_page_url) {
    validateXmlCharacters(imageUrl);
    imageElement = `    <image>
      <url>${escapeXml(imageUrl)}</url>
      <title>${escapeXml(title)}</title>
      <link>${escapeXml(home_page_url)}</link>
    </image>
`;
  }

  const itemsRss = items?.map((story) => itemRss(story)).join("") ?? [];

  const titleElement = title ? `    <title>${escapeXml(title)}</title>\n` : "";
  const descriptionElement = description
    ? `    <description>${escapeXml(description)}</description>\n`
    : "";
  const linkElement = home_page_url
    ? `    <link>${escapeXml(home_page_url)}</link>\n`
    : "";
  const languageElement = language
    ? `    <language>${escapeXml(language)}</language>\n`
    : "";
  const feedLinkElement = `    <atom:link href="${
    feed_url ? escapeXml(feed_url) : feed_url
  }" rel="self" type="application/rss+xml"/>\n`;

  return `<?xml version="1.0" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
${titleElement}${descriptionElement}${linkElement}${languageElement}${feedLinkElement}${imageElement}${itemsRss}  </channel>
</rss>`;
}

function itemRss(jsonFeedItem) {
  const { content_html, id, summary, title, url } = jsonFeedItem;
  let { date_published } = jsonFeedItem;

  validateXmlCharacters(content_html);
  validateXmlCharacters(id);
  validateXmlCharacters(summary);
  validateXmlCharacters(title);
  validateXmlCharacters(url);
  validateXmlCharacters(date_published);
  validateDate(date_published);

  if (typeof date_published === "string") {
    // Parse as ISO 8601 date.
    date_published = new Date(date_published);
  }
  const date =
    date_published instanceof Date
      ? toRFC822Date(date_published)
      : date_published;

  const dateElement = date ? `      <pubDate>${date}</pubDate>\n` : "";
  const isPermaLink =
    id !== undefined && !URL.canParse(id) ? ` isPermaLink="false"` : "";
  const guidElement = id
    ? `      <guid${isPermaLink}>${escapeXml(id)}</guid>\n`
    : "";
  const descriptionElement = summary
    ? `      <description>${escapeXml(summary)}</description>\n`
    : "";
  const contentElement = content_html
    ? `      <content:encoded><![CDATA[${escapeCdata(
        content_html,
      )}]]></content:encoded>\n`
    : "";
  const titleElement = title
    ? `      <title>${escapeXml(title)}</title>\n`
    : "";
  const linkElement = url ? `      <link>${escapeXml(url)}</link>\n` : "";

  return `    <item>
${dateElement}${titleElement}${linkElement}${guidElement}${descriptionElement}${contentElement}    </item>
`;
}

// Escape XML entities for in the text.
function escapeXml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function escapeCdata(text) {
  return text.replace(/]]>/g, "]]]]><![CDATA[>");
}

// RSS wants dates in RFC-822.
function toRFC822Date(date) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const day = days[date.getUTCDay()];
  const dayOfMonth = date.getUTCDate().toString().padStart(2, "0");
  const month = months[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  const hours = date.getUTCHours().toString().padStart(2, "0");
  const minutes = date.getUTCMinutes().toString().padStart(2, "0");
  const seconds = date.getUTCSeconds().toString().padStart(2, "0");
  return `${day}, ${dayOfMonth} ${month} ${year} ${hours}:${minutes}:${seconds} GMT`;
}

function validateDate(date) {
  if (date === undefined || date === null) {
    return;
  }
  const parsedDate = typeof date === "string" ? new Date(date) : date;
  if (!(parsedDate instanceof Date) || Number.isNaN(parsedDate.getTime())) {
    throw new Error(`Invalid date_published: ${String(date)}`);
  }
}

function validateXmlCharacters(text) {
  if (typeof text !== "string") {
    return;
  }
  const invalidCharacter = text.match(
    /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u,
  )?.[0];
  if (invalidCharacter) {
    const codePoint = invalidCharacter
      .codePointAt(0)
      .toString(16)
      .toUpperCase()
      .padStart(4, "0");
    throw new Error(
      `Input contains a character that is invalid in XML 1.0 (U+${codePoint}).`,
    );
  }
  return text;
}
