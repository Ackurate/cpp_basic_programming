import { useState } from 'react';
import {
  Bot,
  Check,
  Code2,
  MessageSquare,
  Pencil,
  Plus,
  Route as RouteIcon,
  Trash2,
  X,
} from 'lucide-react';
import { formatDateTimeVi, cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx';
import { Input } from '@/components/ui/input.jsx';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx';

const MODE_META = {
  qa: { label: 'Hỏi đáp', icon: MessageSquare, variant: 'teal' },
  exercise: { label: 'Bài tập', icon: Code2, variant: 'default' },
  study_plan: { label: 'Lộ trình', icon: RouteIcon, variant: 'secondary' },
};

export default function TutorSessionSidebar({
  sessions,
  activeSessionId,
  chapters = [],
  creating = false,
  hideTitle = false,
  onSelectSession,
  onCreateSession,
  onRenameSession,
  onDeleteSession,
}) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newMode, setNewMode] = useState('qa');
  const [newChapterId, setNewChapterId] = useState('none');
  const [newTitle, setNewTitle] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    const ok = await onCreateSession({
      mode: newMode,
      chapter_id: newChapterId !== 'none' ? Number(newChapterId) : null,
      title: newTitle.trim() || undefined,
    });
    if (ok) {
      setNewTitle('');
      setNewChapterId('none');
      setShowNewForm(false);
    }
  };

  const handleStartEdit = (session) => {
    setEditingId(session.id);
    setEditingTitle(session.title);
  };

  const handleSaveEdit = async (sessionId) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    await onRenameSession(sessionId, trimmed);
    setEditingId(null);
    setEditingTitle('');
  };

  const confirmDeleteSession = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await onDeleteSession(id);
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className={cn('flex items-center gap-2', hideTitle ? 'justify-end' : 'justify-between')}>
        {!hideTitle && (
          <div className="flex items-center gap-2">
            <Bot className="size-4 shrink-0 text-accent-teal" aria-hidden="true" />
            <span className="font-display text-sm font-bold text-foreground">Phiên học AI</span>
          </div>
        )}
        <Button
          type="button"
          size="sm"
          variant={showNewForm ? 'outline' : 'teal'}
          onClick={() => setShowNewForm((prev) => !prev)}
          className={hideTitle ? 'w-full' : undefined}
        >
          {showNewForm ? (
            <>
              <X data-icon="inline-start" aria-hidden="true" />
              Đóng biểu mẫu
            </>
          ) : (
            <>
              <Plus data-icon="inline-start" aria-hidden="true" />
              Tạo phiên mới
            </>
          )}
        </Button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreate}
          className="flex flex-col gap-2.5 rounded-xl border border-border-bright bg-surface-recessed p-3"
        >
          <Input
            aria-label="Tên phiên học mới"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Tên phiên (để trống sẽ tự đặt)…"
            className="h-9 text-xs"
          />

          <Select value={newMode} onValueChange={setNewMode}>
            <SelectTrigger className="min-h-9 text-xs" aria-label="Chọn chế độ phiên">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="qa">Hỏi đáp &amp; Debug C++</SelectItem>
                <SelectItem value="exercise">Giao &amp; Chấm bài tập</SelectItem>
                <SelectItem value="study_plan">Lộ trình ôn tập cá nhân</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Select value={newChapterId} onValueChange={setNewChapterId}>
            <SelectTrigger className="min-h-9 text-xs" aria-label="Chọn chương ngữ cảnh">
              <SelectValue placeholder="Tất cả / C++ tự do" />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Tất cả / C++ tự do</SelectItem>
                {chapters.map((ch) => (
                  <SelectItem key={ch.id} value={String(ch.id)}>
                    Ch.{ch.order_index}: {ch.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>

          <Button type="submit" size="sm" disabled={creating} className="w-full">
            {creating ? 'Đang tạo…' : 'Bắt đầu phiên'}
          </Button>
        </form>
      )}

      <div className="flex max-h-[62vh] flex-1 flex-col gap-2 overflow-y-auto pr-0.5 lg:max-h-[calc(100vh-290px)]">
        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border-bright bg-surface-recessed px-3 py-4 text-xs text-muted-foreground">
            Chưa có phiên nào. Nhấn <strong>Tạo phiên mới</strong> để bắt đầu hỏi đáp hoặc luyện bài tập với Gia sư AI.
          </div>
        ) : (
          sessions.map((session) => {
            const meta = MODE_META[session.mode] || MODE_META.qa;
            const ModeIcon = meta.icon;
            const isActive = session.id === activeSessionId;
            const isEditing = editingId === session.id;

            return (
              <div
                key={session.id}
                className={cn(
                  'group flex flex-col gap-1.5 rounded-xl border p-2.5 transition-colors',
                  isActive
                    ? 'border-accent-teal/60 bg-accent-teal/10'
                    : 'border-border bg-surface-recessed hover:border-border-bright'
                )}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1.5">
                    <Input
                      aria-label="Tên phiên mới"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSaveEdit(session.id);
                        } else if (e.key === 'Escape') {
                          setEditingId(null);
                        }
                      }}
                      className="h-8 text-xs"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="teal"
                      className="size-8 shrink-0"
                      onClick={() => handleSaveEdit(session.id)}
                      aria-label="Lưu tên phiên"
                    >
                      <Check className="size-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="size-8 shrink-0"
                      onClick={() => setEditingId(null)}
                      aria-label="Hủy đổi tên"
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="truncate font-display text-xs font-bold text-foreground">
                        {session.title}
                      </div>
                      {session.chapter_title && (
                        <div className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground">
                          {session.chapter_title}
                        </div>
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(session)}
                        aria-label={`Đổi tên phiên ${session.title}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(session)}
                        aria-label={`Xóa phiên ${session.title}`}
                        className="inline-flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/20 hover:text-[#ff7a93] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <Badge variant={meta.variant} className="px-1.5 py-0 text-[10px]">
                    <ModeIcon className="size-2.5" aria-hidden="true" />
                    {meta.label}
                  </Badge>
                  <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                    {formatDateTimeVi(session.updated_at)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa phiên Gia sư AI</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa phiên{' '}
              <strong className="text-foreground">&ldquo;{deleteTarget?.title}&rdquo;</strong>? Toàn bộ lịch sử trò chuyện và bài tập trong phiên này sẽ bị xóa vĩnh viễn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button type="button" variant="destructive" onClick={confirmDeleteSession}>
              Xóa phiên
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
