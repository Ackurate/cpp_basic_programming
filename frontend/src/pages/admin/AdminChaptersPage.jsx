import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import api from '@/services/api.js';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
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
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field.jsx';
import { Input } from '@/components/ui/input.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';

const EMPTY_FORM = { id: null, title: '', description: '', order_index: 1 };

export default function AdminChaptersPage() {
  const [chapters, setChapters] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadChapters = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/chapters');
      setChapters(res.data.chapters || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách chương.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChapters();
  }, [loadChapters]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        order_index: Number(form.order_index),
      };
      if (form.id) {
        await api.put(`/admin/chapters/${form.id}`, payload);
        setMessage('Đã cập nhật chương học thành công.');
      } else {
        await api.post('/admin/chapters', payload);
        setMessage('Đã thêm chương học mới.');
      }
      setForm({ ...EMPTY_FORM, order_index: chapters.length + 1 });
      await loadChapters();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu chương học.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (ch) => {
    setForm({
      id: ch.id,
      title: ch.title,
      description: ch.description || '',
      order_index: ch.order_index,
    });
    setMessage('');
    setError('');
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      await api.delete(`/admin/chapters/${deleteTarget.id}`);
      if (form.id === deleteTarget.id) {
        setForm(EMPTY_FORM);
      }
      setMessage(`Đã xóa chương "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await loadChapters();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa chương học.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Quản lý Chương học
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Thêm, chỉnh sửa, sắp xếp thứ tự và xóa các chương lý thuyết C++
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert variant="success">
          <CheckCircle2 aria-hidden="true" />
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <TerminalPane
          moduleCode={form.id ? `SỬA #${form.id}` : 'THÊM MỚI'}
          title={form.id ? 'Chỉnh sửa chương học' : 'Tạo chương học mới'}
          icon={FolderKanban}
        >
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="ch-title">Tên chương</FieldLabel>
                <Input
                  id="ch-title"
                  name="title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Ví dụ: Chương 1: Biến và Kiểu dữ liệu…"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="ch-order">Thứ tự hiển thị (order_index)</FieldLabel>
                <Input
                  id="ch-order"
                  name="order_index"
                  type="number"
                  min={1}
                  value={form.order_index}
                  onChange={(e) => setForm({ ...form, order_index: e.target.value })}
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="ch-desc">Mô tả ngắn</FieldLabel>
                <Textarea
                  id="ch-desc"
                  name="description"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Tóm tắt trọng tâm kiến thức của chương…"
                />
              </Field>
            </FieldGroup>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                    Đang lưu…
                  </>
                ) : form.id ? (
                  'Cập nhật chương'
                ) : (
                  <>
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    Thêm chương
                  </>
                )}
              </Button>
              {form.id && (
                <Button type="button" variant="outline" onClick={() => setForm(EMPTY_FORM)}>
                  Hủy sửa
                </Button>
              )}
            </div>
          </form>
        </TerminalPane>

        <TerminalPane
          moduleCode="CHƯƠNG HỌC"
          title="Danh sách chương học"
          icon={FolderKanban}
          accent="teal"
          bodyClassName="p-0"
          status={
            <Badge variant="teal" className="tabular-nums">
              {chapters.length} chương
            </Badge>
          }
        >
          {loading ? (
            <div className="flex flex-col gap-3 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-recessed text-left font-mono text-xs text-muted-foreground">
                    <th className="whitespace-nowrap px-3 py-3 font-medium">STT</th>
                    <th className="px-3 py-3 font-medium">Tên chương</th>
                    <th className="whitespace-nowrap px-3 py-3 font-medium">Bài / Câu hỏi</th>
                    <th className="whitespace-nowrap px-3 py-3 text-right font-medium">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {chapters.map((ch) => (
                    <tr key={ch.id} className="transition-colors hover:bg-accent/40">
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-primary tabular-nums">
                        {ch.order_index}
                      </td>
                      <td className="min-w-44 px-3 py-3 font-medium text-foreground">{ch.title}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                        {ch.lesson_count} bài / {ch.question_count} câu
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleEdit(ch)}
                          >
                            <Pencil data-icon="inline-start" aria-hidden="true" />
                            Sửa
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={() => setDeleteTarget(ch)}
                          >
                            <Trash2 data-icon="inline-start" aria-hidden="true" />
                            Xóa
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TerminalPane>
      </div>

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa chương học</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa <strong className="text-foreground">&ldquo;{deleteTarget?.title}&rdquo;</strong>? Toàn bộ bài học ({deleteTarget?.lesson_count ?? 0}), câu hỏi ({deleteTarget?.question_count ?? 0}) và tiến độ/kết quả quiz thuộc chương này cũng sẽ bị xóa vĩnh viễn.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={confirmDelete}
            >
              {deleting ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                  Đang xóa…
                </>
              ) : (
                'Xóa chương học'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
