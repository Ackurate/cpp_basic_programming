import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import rehypeSanitize from 'rehype-sanitize';
import { markdownSanitizeSchema } from '../../utils/markdownSanitize.js';

export default function MarkdownRenderer({ content, className = '' }) {
  return (
    <div className={`markdown-body ${className}`.trim()}>
      <ReactMarkdown
        rehypePlugins={[rehypeHighlight, [rehypeSanitize, markdownSanitizeSchema]]}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
}
