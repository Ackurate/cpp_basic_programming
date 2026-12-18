import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Code2,
  Loader2,
  Send,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { cn } from '@/lib/utils';

const QUICK_PROMPTS = [
  'Giải thích khái niệm này dễ hiểu kèm ví dụ C++ ngắn',
  'Tìm lỗi sai và giải thích từng dòng đoạn code C++ sau:\n```cpp\n\n```',
  'Trace giá trị các biến qua từng bước chạy của đoạn code này',
  'Cho mình 3 lỗi hay gặp nhất của chủ đề này để tránh',
];

export default function TutorChatView({
  session,
  messages,
  chapters = [],
  sending = false,
  onSendMessage,
  onUpdateContext,
  onRateMessage,
}) {
  const [prompt, setPrompt] = useState('');
  const bottomRef = useRef(null);

  const selectedChapterId = session?.chapter_id ? String(session.chapter_id) : 'none';
  const selectedLessonId = session?.lesson_id ? String(session.lesson_id) : 'none';

  const currentChapter = chapters.find((ch) => String(ch.id) === selectedChapterId);
  const availableLessons = currentChapter?.lessons || [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleChapterChange = (value) => {
    const nextChapterId = value === 'none' ? null : Number(value);
    onUpdateContext({ chapter_id: nextChapterId, lesson_id: null });
  };

  const handleLessonChange = (value) => {
    const nextLessonId = value === 'none' ? null : Number(value);
    onUpdateContext({
      chapter_id: session?.chapter_id || null,
      lesson_id: nextLessonId,
    });
  };

  const submitPrompt = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || sending) return;
    const ok = await onSendMessage(trimmed);
    if (ok) {
      setPrompt('');
    }
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      submitPrompt();
    }
  };

  const insertCppBlock = () => {
    setPrompt((prev) => {
      const prefix = prev.trim() ? `${prev.trimEnd()}\n\n` : '';
      return `${prefix}\`\`\`cpp\n// Dán code C++ của bạn tại đây\n\n\`\`\``;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Context Selector Bar */}
      <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface-recessed p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground shrink-0">
          <BookOpen className="size-3.5 text-accent-teal" aria-hidden="true" />
          <span>Ngữ cảnh giáo trình:</span>
        </div>
        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2 sm:max-w-xl">
          <Select value={selectedChapterId} onValueChange={handleChapterChange}>
            <SelectTrigger className="min-h-9 text-xs" aria-label="Chọn chương ngữ cảnh">
              <SelectValue placeholder="Tự do (C++ tổng quát)" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Tự do (C++ tổng quát)</SelectItem>
                {chapters.map((ch) => (
                  <SelectItem key={ch.id} value={String(ch.id)}>
                    Ch.{ch.order_index}: {ch.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select
            value={selectedLessonId}
            onValueChange={handleLessonChange}
            disabled={selectedChapterId === 'none'}
          >
            <SelectTrigger className="min-h-9 text-xs" aria-label="Chọn bài học cụ thể">
              <SelectValue placeholder="Toàn bộ chương" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Toàn bộ chương</SelectItem>
                {availableLessons.map((ls) => (
                  <SelectItem key={ls.id} value={String(ls.id)}>
                    {ls.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Chat Messages Thread */}
      <div className="flex max-h-[460px] min-h-[280px] flex-col gap-3 overflow-y-auto pr-1 overscroll-contain">
        {messages.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-border-bright bg-surface-recessed p-5">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-accent-teal" aria-hidden="true" />
              <span className="font-display text-sm font-bold text-foreground">
                Gia sư AI sẵn sàng đồng hành cùng bạn
              </span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Bạn có thể hỏi bất kỳ khái niệm C++ nào, dán đoạn code đang bị lỗi để Gia sư phân tích từng dòng, hoặc chọn nhanh một gợi ý bên dưới. Gia sư ghi nhớ mạch hội thoại nhiều lượt trong phiên này.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_PROMPTS.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPrompt(q)}
                  className="rounded-lg border border-border-bright bg-card px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:border-accent-teal/60 hover:text-accent-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {q.split('\n')[0]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                'flex flex-col gap-2 rounded-xl border p-3.5',
                msg.role === 'user'
                  ? 'border-primary/30 bg-primary/5'
                  : 'border-border bg-surface-recessed'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={msg.role === 'user' ? 'default' : 'teal'}>
                    {msg.role === 'user' ? 'BẠN' : 'GIA SƯ AI'}
                  </Badge>
                  {msg.message_type === 'exercise_prompt' && (
                    <Badge variant="outline">Bài tập</Badge>
                  )}
                  {msg.message_type === 'exercise_review' && (
                    <Badge variant="outline">Chấm bài</Badge>
                  )}
                  {msg.message_type === 'study_plan' && (
                    <Badge variant="outline">Lộ trình</Badge>
                  )}
                </div>
              </div>

              <div className="text-sm">
                <MarkdownRenderer content={msg.content} />
              </div>

              {msg.role === 'assistant' && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-2">
                  <span className="font-mono text-[11px] text-muted-foreground">ĐÁNH GIÁ:</span>
                  <Button
                    type="button"
                    size="sm"
                    variant={msg.is_helpful === 1 ? 'success' : 'outline'}
                    onClick={() => onRateMessage(msg.id, true)}
                    aria-pressed={msg.is_helpful === 1}
                    className="min-h-7 px-2 text-xs"
                  >
                    <ThumbsUp data-icon="inline-start" aria-hidden="true" />
                    Hữu ích
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={msg.is_helpful === 0 ? 'destructive' : 'outline'}
                    onClick={() => onRateMessage(msg.id, false)}
                    aria-pressed={msg.is_helpful === 0}
                    className="min-h-7 px-2 text-xs"
                  >
                    <ThumbsDown data-icon="inline-start" aria-hidden="true" />
                    Chưa ổn
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt();
        }}
        className="flex flex-col gap-2.5 border-t border-border pt-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-[11px] text-muted-foreground">
            Hỗ trợ Markdown &amp; code C++ • Nhấn Ctrl + Enter để gửi
          </span>
          <Button type="button" size="sm" variant="outline" onClick={insertCppBlock}>
            <Code2 data-icon="inline-start" aria-hidden="true" />
            Chèn khung code C++
          </Button>
        </div>

        <Textarea
          aria-label="Câu hỏi hoặc đoạn code gửi Gia sư AI"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Đặt câu hỏi C++ hoặc dán đoạn code cần Gia sư debug…"
          className="min-h-24 font-sans text-sm"
          disabled={sending}
        />

        <div className="flex justify-end">
          <Button type="submit" variant="teal" disabled={sending || !prompt.trim()}>
            {sending ? (
              <>
                <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                Gia sư đang phân tích…
              </>
            ) : (
              <>
                <Send data-icon="inline-start" aria-hidden="true" />
                Gửi cho Gia sư AI
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
