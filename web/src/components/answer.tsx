import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

const components: Components = {
  // Wide tables scroll sideways instead of stretching the message.
  table: ({ node: _node, ...props }) => (
    <div className="answer__table">
      <table {...props} />
    </div>
  ),
  // Answers never need images, and loading one could contact another site.
  img: () => null,
};

/** The agent's answer, written in Markdown. */
export function Answer({ text }: { text: string }) {
  return (
    <div className="answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={components}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
