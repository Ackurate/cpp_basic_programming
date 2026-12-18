import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import rehypeSanitize from 'rehype-sanitize';
import { markdownSanitizeSchema } from '../../utils/markdownSanitize.js';

const MARKDOWN_COMPONENTS = {
  a({ node: _node, target, rel, ...props }) {
    const safeRel =
      target === '_blank' ? 'noopener noreferrer' : rel;
    return <a target={target} rel={safeRel} {...props} />;
  },
  table({ node: _node, ...props }) {
    return (
      <div className="my-4 w-full overflow-x-auto rounded-xl border border-border">
        <table {...props} />
      </div>
    );
  },
};

export default function MarkdownRenderer({ content, className = '' }) {
  return (
    <div className={`markdown-body ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeSanitize, markdownSanitizeSchema], rehypeHighlight, rehypeKatex]}
        components={MARKDOWN_COMPONENTS}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  );
}
