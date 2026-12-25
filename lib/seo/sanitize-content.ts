import sanitizeHtml from "sanitize-html"

// Keep archive formatting while admitting only simple, non-executable CSS values.
const color = /^(?:#[0-9a-f]{3,8}|[a-z]{1,20}|rgba?\([\d\s,.%]+\))$/i
const length = /^(?:0|\d+(?:\.\d+)?(?:px|em|rem|%))$/i

export function sanitizeContent(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "font", "u", "s", "strike"],
    allowedAttributes: {
      "*": ["class", "dir", "lang", "title", "style"],
      a: ["href", "name", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      font: ["color", "size", "face"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
      ol: ["start", "type"],
    },
    allowedStyles: {
      "*": {
        color: [color],
        "background-color": [color],
        "font-size": [length],
        "font-weight": [/^(?:normal|bold|[1-9]00)$/i],
        "font-style": [/^(?:normal|italic|oblique)$/i],
        "text-align": [/^(?:left|right|center|justify|start|end)$/i],
        "text-decoration": [/^(?:none|underline|line-through|overline)$/i],
        "line-height": [/^(?:normal|\d+(?:\.\d+)?(?:px|em|rem|%)?)$/i],
      },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    nonTextTags: ["script", "style", "textarea", "option", "iframe", "svg", "math"],
    exclusiveFilter: (frame) => frame.tag === "img" &&
      /^(?:https?:\/\/(?:www\.)?alukah\.net)?\/Images\/alukah30\/space\.gif$/i.test(frame.attribs.src || ""),
  })
}
