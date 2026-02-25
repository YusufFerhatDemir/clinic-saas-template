/**
 * HTML sanitization wrapper using DOMPurify.
 * Prevents XSS in user-generated content (messages, ticket descriptions, etc.)
 */
import DOMPurify from "dompurify";

const ALLOWED_TAGS = [
  "b", "i", "em", "strong", "a", "p", "br", "ul", "ol", "li",
  "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre",
  "span", "div", "img",
];

const ALLOWED_ATTRS = ["href", "target", "rel", "src", "alt", "class"];

/**
 * Sanitize HTML string for safe rendering.
 */
export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ALLOWED_ATTRS,
    ADD_ATTR: ["target"],
  });
}

/**
 * Sanitize CSS for use in style tags.
 * Strips any HTML tags while preserving CSS text content.
 */
export function sanitizeCss(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });
}

/**
 * Strip all HTML tags, returning plain text.
 */
export function stripHtml(html: string): string {
  return DOMPurify.sanitize(html, { ALLOWED_TAGS: [] });
}

/**
 * Sanitize and auto-link URLs in plain text.
 */
export function sanitizeWithLinks(text: string): string {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const withLinks = text.replace(
    urlRegex,
    '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return sanitizeHtml(withLinks);
}
