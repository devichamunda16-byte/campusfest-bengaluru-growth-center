import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Database,
  Loader2,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import type { ActionProposal, CopilotMessage } from '../types/growth';
import { formatInr } from '../utils/analytics';

interface CopilotPanelProps {
  mode: 'drawer' | 'fullpage';
  messages: CopilotMessage[];
  loading: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onApproveProposal: (messageId: string, proposal: ActionProposal) => Promise<void>;
  onDismissProposal: (messageId: string, proposalId: string) => void;
  onClearChat: () => void;
  onCloseDrawer?: () => void;
  isModifiedFromBaseline: boolean;
}

const STARTER_PROMPTS = [
  {
    label: 'Diagnose worst CAC & propose cut',
    text: 'Which campaigns are burning the most budget with the worst CAC and show-up rates right now? Propose a concrete task to reallocate ₹40,000.',
  },
  {
    label: 'Point-in-time check (14 Mar 2025)',
    text: 'As of 2025-03-14 (before the target revision), what was our active goal, net spend, and confirmed registrations with zero future leakage?',
  },
  {
    label: 'Live vs. Original baseline diff',
    text: 'Compare our current live workspace metrics against the original CampusFest 2025 dataset and tell me what changed.',
  },
  {
    label: 'Test missing data handling',
    text: 'What was our total ticket revenue and which Bengaluru college sent the most verified attendees?',
  },
];

function renderInline(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return tokens.map((tok, j) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={j} className="font-semibold text-slate-900">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code key={j} className="font-mono text-[11px] bg-slate-200/70 text-slate-900 px-1 py-0.5 rounded">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      return (
        <em key={j} className="italic text-slate-600">
          {tok.slice(1, -1)}
        </em>
      );
    }
    return <span key={j}>{tok}</span>;
  });
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      elements.push(<div key={`sp-${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      elements.push(<hr key={`hr-${i}`} className="border-slate-200 my-2" />);
      i++;
      continue;
    }

    // Markdown pipe table block
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      if (tableLines.length >= 2) {
        const parseRow = (r: string) =>
          r
            .slice(1, -1)
            .split('|')
            .map((cell) => cell.trim());
        const headers = parseRow(tableLines[0]);
        const isSep = /^[\s|:-]+$/.test(tableLines[1]);
        const bodyRows = tableLines.slice(isSep ? 2 : 1).map(parseRow);
        elements.push(
          <div key={`tbl-${i}`} className="my-2 overflow-x-auto border border-slate-200 rounded bg-white">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                  {headers.map((h, hi) => (
                    <th key={hi} className="py-1.5 px-2 whitespace-nowrap">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bodyRows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td
                        key={ci}
                        className={`py-1.5 px-2 whitespace-nowrap ${
                          ci > 1 ? 'font-mono tabular-nums' : ''
                        }`}
                      >
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    if (trimmed.startsWith('> ')) {
      elements.push(
        <div
          key={`bq-${i}`}
          className="my-1.5 rounded border border-slate-200 bg-white px-3 py-2 text-slate-700"
        >
          {renderInline(trimmed.slice(2))}
        </div>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={`h4-${i}`} className="text-xs font-bold text-slate-900 mt-2.5 mb-1">
          {renderInline(trimmed.slice(4))}
        </h4>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="text-sm font-bold text-slate-900 mt-3 mb-1">
          {renderInline(trimmed.slice(3))}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={`li-${i}`} className="flex items-start gap-2 pl-1">
          <span className="text-slate-400 select-none">•</span>
          <span className="flex-1 leading-relaxed">{renderInline(trimmed.slice(2))}</span>
        </div>
      );
      i++;
      continue;
    }

    elements.push(
      <p key={`p-${i}`} className="leading-relaxed">
        {renderInline(lines[i])}
      </p>
    );
    i++;
  }

  return elements;
}

export function CopilotPanel({
  mode,
  messages,
  loading,
  onSendMessage,
  onApproveProposal,
  onDismissProposal,
  onClearChat,
  onCloseDrawer,
  isModifiedFromBaseline,
}: CopilotPanelProps) {
  const [input, setInput] = useState('');
  const [executingId, setExecutingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setInput('');
    await onSendMessage(text);
  }

  async function handleApprove(msgId: string, proposal: ActionProposal) {
    setExecutingId(proposal.id);
    try {
      await onApproveProposal(msgId, proposal);
    } finally {
      setExecutingId(null);
    }
  }

  return (
    <div
      className={`flex flex-col bg-white ${
        mode === 'drawer'
          ? 'h-full border-l border-slate-200'
          : 'h-[calc(100vh-8.5rem)] border border-slate-200 rounded-lg'
      }`}
    >
      {/* Copilot Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 truncate">
              AI Growth Analyst &amp; Copilot
            </h2>
            <p className="text-[11px] text-slate-500 truncate">
              Grounded on {isModifiedFromBaseline ? 'Live Edited State + Original 2025' : 'Original CampusFest 2025 Dataset'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearChat}
              aria-label="Clear conversation"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
              title="Clear conversation"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          {mode === 'drawer' && onCloseDrawer && (
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close AI Copilot drawer"
              className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-slate-900">
                Ask anything about live campaign metrics, bottlenecks, or budget tradeoffs.
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Every response queries live workspace data and the deduplicated CampusFest 2025 dataset via deterministic server tools. Insights can be converted into tracked tasks with your confirmation, and unsupported questions are flagged honestly.
              </p>
            </div>

            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-slate-500">Suggested verification prompts</p>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((sp) => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => onSendMessage(sp.text)}
                    disabled={loading}
                    className="text-left p-3 rounded-md border border-slate-200 hover:border-blue-400 hover:bg-slate-50 transition-colors"
                  >
                    <div className="text-xs font-semibold text-slate-900">{sp.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{sp.text}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-xs ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : msg.error
                    ? 'bg-red-50 border border-red-200 text-red-800'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}
              >
                {msg.error && (
                  <div className="flex items-center gap-1.5 font-semibold text-red-800 mb-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    API Request Error
                  </div>
                )}

                {msg.role === 'user' ? (
                  <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                ) : (
                  <div className="space-y-1">{renderFormattedText(msg.content)}</div>
                )}

                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/80 flex items-center gap-1.5 text-[11px] text-slate-500 font-mono">
                    <Database className="w-3 h-3 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate">
                      Verified via: {msg.toolsUsed.join(', ')}
                    </span>
                  </div>
                )}
              </div>

              {/* Interactive Action Proposals requiring explicit user confirmation */}
              {msg.proposals && msg.proposals.length > 0 && (
                <div className="mt-2 w-full max-w-[92%] space-y-2">
                  {msg.proposals.map((prop) => (
                    <div
                      key={prop.id}
                      data-testid="copilot-action-proposal"
                      className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 space-y-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-blue-900">
                          Proposed Action · {prop.actionType.toUpperCase()}
                        </span>
                        <span className="font-mono text-slate-600">
                          {prop.campaignName} · {prop.ownerName}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{prop.title}</p>
                      <p className="text-slate-700 leading-relaxed">{prop.description}</p>
                      <div className="text-slate-600 space-y-0.5">
                        <div>
                          <span className="font-medium text-slate-800">Impact:</span>{' '}
                          {prop.expectedImpact}
                        </div>
                        <div>
                          <span className="font-medium text-slate-800">Deadline:</span>{' '}
                          <span className="font-mono">{prop.deadline}</span>
                        </div>
                        {prop.campaignPatch && (
                          <div className="font-mono text-blue-800">
                            Campaign update:{' '}
                            {prop.campaignPatch.budgetCapInr !== undefined
                              ? `Budget Cap → ${formatInr(prop.campaignPatch.budgetCapInr)} `
                              : ''}
                            {prop.campaignPatch.status ? `Status → ${prop.campaignPatch.status} ` : ''}
                            {prop.campaignPatch.decision ? `Decision → ${prop.campaignPatch.decision}` : ''}
                          </div>
                        )}
                      </div>

                      {prop.executed ? (
                        <div className="pt-1 flex items-center gap-1.5 text-emerald-700 font-semibold">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Executed and saved to Execution Tracker
                        </div>
                      ) : prop.dismissed ? (
                        <div className="pt-1 text-slate-500">Dismissed</div>
                      ) : (
                        <div className="pt-1.5 flex items-center gap-2">
                          <button
                            type="button"
                            disabled={executingId === prop.id}
                            onClick={() => handleApprove(msg.id, prop)}
                            className="h-8 px-3 rounded-md bg-blue-700 text-white font-medium hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
                          >
                            {executingId === prop.id ? 'Executing...' : 'Approve & Execute'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissProposal(msg.id, prop.id)}
                            className="h-8 px-3 rounded-md border border-slate-300 bg-white text-slate-700 font-medium hover:bg-slate-50 whitespace-nowrap"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" aria-hidden="true" />
            Querying live dataset &amp; running calculations...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-slate-200 shrink-0">
        <div className="flex items-center gap-2">
          <label htmlFor={`copilot-input-${mode}`} className="sr-only">
            Ask AI Growth Analyst
          </label>
          <input
            id={`copilot-input-${mode}`}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            placeholder="Ask about CAC, show-up leaks, budget shifts, or propose a task..."
            className="flex-1 h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none disabled:bg-slate-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message to AI Copilot"
            className="h-9 px-3.5 rounded-md bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
