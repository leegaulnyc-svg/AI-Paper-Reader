import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface SummaryDisplayProps {
  summary: string;
}

const SummaryDisplay: React.FC<SummaryDisplayProps> = ({ summary }) => {
  return (
    <div className="bg-gray-200/50 rounded-md p-6 border border-medium-gray/30">
      <h2 className="text-xs font-bold mb-4 text-medium-gray tracking-widest">
        AI SUMMARY
      </h2>
      <div className="text-gray-800 leading-relaxed prose prose-sm max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            h1: ({...props}) => <h1 className="text-xl font-bold my-4 text-button-dark" {...props} />,
            h2: ({...props}) => <h2 className="text-lg font-bold my-3 text-button-dark" {...props} />,
            h3: ({...props}) => <h3 className="text-base font-bold my-2 text-button-dark" {...props} />,
            p: ({...props}) => <p className="mb-3" {...props} />,
            ul: ({...props}) => <ul className="list-disc list-inside mb-4 pl-2 space-y-1" {...props} />,
            ol: ({...props}) => <ol className="list-decimal list-inside mb-4 pl-2 space-y-1" {...props} />,
            li: ({...props}) => <li className="pl-2" {...props} />,
            strong: ({...props}) => <strong className="font-bold text-black" {...props} />,
            em: ({...props}) => <em className="italic" {...props} />,
            code: ({ inline, ...props}) => 
              inline ? (
                <code className="bg-medium-gray/30 rounded px-1 py-0.5 text-sm font-mono text-accent-orange" {...props} />
              ) : (
                <pre className="bg-device-bg rounded p-3 my-4 overflow-x-auto border border-medium-gray/30">
                  <code className="font-mono text-sm text-button-dark" {...props} />
                </pre>
              ),
            a: ({...props}) => <a className="text-accent-orange hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
          }}
        >
          {summary}
        </ReactMarkdown>
      </div>
    </div>
  );
};

export default SummaryDisplay;