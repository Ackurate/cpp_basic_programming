import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import api, { AI_REQUEST_TIMEOUT } from '@/services/api.js';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { cn } from '@/lib/utils';

export default function LessonAiChat({
  contextType,
  referenceId,
  selectedOption = null,
  defaultPrompt = '',
  title = 'Trợ lý Học tập AI',
  hideHeader = false,
  className,
  messagesMaxHeightClass = 'max-h-[420px]',
}) {
  const [logs, setLogs] = useState([]);
  const [prompt, setPrompt] = useState(defaultPrompt);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setPrompt(defaultPrompt);
  }, [defaultPrompt, referenceId]);

  useEffect(() => {
    if (!contextType || !referenceId) return undefined;
    let cancelled = false;
    setLoadingLogs(true);
    setError('');

    api
      .get('/ai/logs', {
        params: { context_type: contextType, reference_id: referenceId },
      })
      .then((res) => {
        if (!cancelled) {
          setLogs(res.data.logs || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLogs([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingLogs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [contextType, referenceId]);

  const submitPrompt = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError('');
    try {
      const res = await api.post(
        '/ai/chat',
        {
          context_type: contextType,
          reference_id: referenceId,
          user_prompt: trimmed,
          selected_option: selectedOption,
        },
        { timeout: AI_REQUEST_TIMEOUT }
      );
      setLogs((prev) => [
        ...prev,
        {
          id: res.data.logId,
          user_prompt: trimmed,
          ai_response: res.data.ai_response,
          model_used: res.data.model_used,
          is_helpful: res.data.is_helpful,
        },
      ]);
      setPrompt('');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Trợ lý AI hiện không phản hồi được. Vui lòng thử lại sau.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e) => {
    e.preventDefault();
    submitPrompt();
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitPrompt();
    }
  };

  const handleFeedback = async (logId, isHelpful) => {
    try {
      const res = await api.patch(`/ai/logs/${logId}/feedback`, {
        is_helpful: isHelpful,
      });
      setLogs((prev) =>
        prev.map((item) =>
          item.id === logId ? { ...item, is_helpful: res.data.is_helpful } : item
        )
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu đánh giá phản hồi AI.');
    }
  };

  return (
    <div className={cn('flex flex-col gap-3.5', className)}>
      {hideHeader ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          AI chỉ trả lời bám sát nội dung {contextType === 'lesson' ? 'bài học' : 'câu hỏi'} hiện tại.
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-accent-teal shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-foreground">{title}</h3>
            </div>
            <span
              className="rounded border border-accent-teal/40 bg-accent-teal/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent-teal"
            >
              Sẵn sàng
            </span>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            AI chỉ trả lời bám sát nội dung {contextType === 'lesson' ? 'bài học' : 'câu hỏi'} hiện tại.
          </p>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div
        className={cn(
          'flex flex-col gap-3 overflow-y-auto pr-1 overscroll-contain',
          messagesMaxHeightClass
        )}
      >
        {loadingLogs ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : logs.length === 0 ? (
          <div className="scope-well rounded-xl border border-dashed border-border-bright px-3.5 py-4 text-xs leading-relaxed text-muted-foreground">
            Chưa có câu hỏi nào. Hãy nhập thắc mắc về lý thuyết hoặc đoạn code C++ trong phần này.
          </div>
        ) : (
          logs.map((entry) => (
            <div
              key={entry.id}
              className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface-recessed p-3.5"
            >
              <div className="flex items-start gap-2 text-sm font-semibold text-foreground">
                <span
                  className="mt-0.5 rounded bg-primary/20 border border-primary/45 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary shrink-0"
                >
                  BẠN
                </span>
                <span className="min-w-0 break-words">{entry.user_prompt}</span>
              </div>

              <div className="border-t border-border pt-2.5 text-sm">
                <div className="mb-1.5 inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-accent-teal">
                  <span className="size-1.5 rounded-[1.5px] bg-accent-teal" aria-hidden="true" />
                  TRỢ LÝ AI
                </div>
                <MarkdownRenderer content={entry.ai_response} />
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2">
                <span className="font-mono text-[11px] text-muted-foreground">ĐÁNH GIÁ:</span>
                <Button
                  type="button"
                  size="sm"
                  variant={entry.is_helpful === 1 ? 'success' : 'outline'}
                  onClick={() => handleFeedback(entry.id, true)}
                  aria-pressed={entry.is_helpful === 1}
                  className="min-h-8 px-2.5 text-xs"
                >
                  <ThumbsUp data-icon="inline-start" aria-hidden="true" />
                  Hữu ích
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={entry.is_helpful === 0 ? 'destructive' : 'outline'}
                  onClick={() => handleFeedback(entry.id, false)}
                  aria-pressed={entry.is_helpful === 0}
                  className="min-h-8 px-2.5 text-xs"
                >
                  <ThumbsDown data-icon="inline-start" aria-hidden="true" />
                  Chưa chính xác
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex flex-col gap-2.5 border-t border-border pt-3">
        <label htmlFor={`ai-prompt-${contextType}-${referenceId}`} className="sr-only">
          Câu hỏi gửi Trợ lý AI
        </label>
        <Textarea
          id={`ai-prompt-${contextType}-${referenceId}`}
          className="min-h-20 resize-y text-sm"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Nhập câu hỏi về lý thuyết hoặc đoạn code C++ (Ctrl + Enter để gửi)…"
          disabled={sending}
        />
        <Button type="submit" disabled={sending || !prompt.trim()} className="w-full">
          {sending ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
              Đang trả lời…
            </>
          ) : (
            <>
              <Send data-icon="inline-start" aria-hidden="true" />
              Gửi câu hỏi
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
