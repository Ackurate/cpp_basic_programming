import { defaultSchema } from 'rehype-sanitize';

/**
 * Extends rehype-sanitize defaultSchema to preserve rehype-highlight syntax
 * classes (`language-*` and `hljs*`) on code blocks while stripping dangerous
 * HTML tags, event handlers, and `javascript:` URIs.
 */
export const markdownSanitizeSchema = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'p',
    'br',
    'hr',
    'pre',
    'code',
    'span',
    'strong',
    'em',
    'del',
    'blockquote',
    'ul',
    'ol',
    'li',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'a',
  ],
  attributes: {
    ...defaultSchema.attributes,
    code: [
      ...(defaultSchema.attributes?.code || []),
      ['className', /^language-/, /^hljs/, /^math-/],
    ],
    pre: [
      ...(defaultSchema.attributes?.pre || []),
      ['className', /^language-/, /^hljs/],
    ],
    span: [
      ...(defaultSchema.attributes?.span || []),
      ['className', /^hljs/, /^math-/],
    ],
    a: ['href', 'title', 'target', 'rel'],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
  },
};
