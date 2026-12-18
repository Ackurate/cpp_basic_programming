import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import api from '@/services/api.js';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';

const ALL_SENTINEL = '__all__';

const EMPTY_FORM = {
  id: null,
  chapter_id: '',
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  difficulty: 'medium',
  explanation: '',
};

export default function AdminQuestionsPage() {
  const [chapters, setChapters] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [filterChapterId, setFilterChapterId] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [chRes, qRes] = await Promise.all([
        api.get('/admin/chapters'),
        api.get('/admin/questions', {
          params: {
            ...(filterChapterId ? { chapterId: filterChapterId } : {}),
            ...(filterDifficulty ? { difficulty: filterDifficulty } : {}),
          },
        }),
      ]);
      const chList = chRes.data.chapters || [];
      setChapters(chList);
      setQuestions(qRes.data.questions || []);
      setForm((prev) =>
        prev.chapter_id || chList.length === 0 ? prev : { ...prev, chapter_id: String(chList[0].id) }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải ngân hàng câu hỏi.');
    } finally {
      setLoading(false);
    }
  }, [filterChapterId, filterDifficulty]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const payload = {
        chapter_id: Number(form.chapter_id),
        question_text: form.question_text,
        option_a: form.option_a,
        option_b: form.option_b,
        option_c: form.option_c,
        option_d: form.option_d,
        correct_option: form.correct_option,
        difficulty: form.difficulty,
        explanation: form.explanation,
      };
      if (form.id) {
        await api.put(`/admin/questions/${form.id}`, payload);
        setMessage('Đã cập nhật câu hỏi thành công.');
      } else {
        await api.post('/admin/questions', payload);
        setMessage('Đã thêm câu hỏi mới vào ngân hàng.');
      }
      setForm({
        ...EMPTY_FORM,
        chapter_id: filterChapterId || (chapters[0] ? String(chapters[0].id) : ''),
      });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu câu hỏi.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (q) => {
    setForm({
      id: q.id,
      chapter_id: String(q.chapter_id),
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      correct_option: q.correct_option,
      difficulty: q.difficulty,
      explanation: q.explanation,
    });
    setError('');
    setMessage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      await api.delete(`/admin/questions/${deleteTarget.id}`);
      if (form.id === deleteTarget.id) {
        setForm({ ...EMPTY_FORM, chapter_id: chapters[0] ? String(chapters[0].id) : '' });
      }
      setMessage(`Đã xóa câu hỏi #${deleteTarget.id}.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa câu hỏi.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Quản lý Ngân hàng Câu hỏi
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Thêm, chỉnh sửa câu hỏi trắc nghiệm, đọc hiểu code C++ và lời giải chi tiết theo chương
          </p>
        </div>
        {form.id && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setForm({ ...EMPTY_FORM, chapter_id: chapters[0] ? String(chapters[0].id) : '' })
            }
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            Thêm câu hỏi mới
          </Button>
        )}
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

      <TerminalPane
        moduleCode={form.id ? `SỬA #${form.id}` : 'THÊM MỚI'}
        title={form.id ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}
        icon={HelpCircle}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="q-chapter">Chương</FieldLabel>
                <Select
                  value={String(form.chapter_id || '')}
                  onValueChange={(val) => setForm({ ...form, chapter_id: val })}
                >
                  <SelectTrigger id="q-chapter">
                    <SelectValue placeholder="Chọn chương…" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {chapters.map((ch) => (
                        <SelectItem key={ch.id} value={String(ch.id)}>
                          {ch.title}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="q-correct">Đáp án đúng</FieldLabel>
                <Select
                  value={form.correct_option}
                  onValueChange={(val) => setForm({ ...form, correct_option: val })}
                >
                  <SelectTrigger id="q-correct">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="A">A</SelectItem>
                      <SelectItem value="B">B</SelectItem>
                      <SelectItem value="C">C</SelectItem>
                      <SelectItem value="D">D</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="q-diff">Độ khó</FieldLabel>
                <Select
                  value={form.difficulty}
                  onValueChange={(val) => setForm({ ...form, difficulty: val })}
                >
                  <SelectTrigger id="q-diff">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="easy">Dễ (easy)</SelectItem>
                      <SelectItem value="medium">Trung bình (medium)</SelectItem>
                      <SelectItem value="hard">Khó (hard)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="q-text">
                Nội dung câu hỏi (hỗ trợ Markdown &amp; code block <code>```cpp</code>)
              </FieldLabel>
              <Textarea
                id="q-text"
                spellCheck={false}
                className="font-mono text-xs leading-6"
                value={form.question_text}
                onChange={(e) => setForm({ ...form, question_text: e.target.value })}
                placeholder="Nhập câu hỏi hoặc đoạn mã C++…"
                required
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="q-a">Đáp án A</FieldLabel>
                <Input
                  id="q-a"
                  value={form.option_a}
                  onChange={(e) => setForm({ ...form, option_a: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="q-b">Đáp án B</FieldLabel>
                <Input
                  id="q-b"
                  value={form.option_b}
                  onChange={(e) => setForm({ ...form, option_b: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="q-c">Đáp án C</FieldLabel>
                <Input
                  id="q-c"
                  value={form.option_c}
                  onChange={(e) => setForm({ ...form, option_c: e.target.value })}
                  required
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="q-d">Đáp án D</FieldLabel>
                <Input
                  id="q-d"
                  value={form.option_d}
                  onChange={(e) => setForm({ ...form, option_d: e.target.value })}
                  required
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="q-exp">Lời giải chi tiết</FieldLabel>
              <Textarea
                id="q-exp"
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                placeholder="Giải thích lý do đáp án đúng…"
                required
              />
            </Field>
          </FieldGroup>

          <div>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                  Đang lưu…
                </>
              ) : form.id ? (
                'Cập nhật câu hỏi'
              ) : (
                'Thêm câu hỏi'
              )}
            </Button>
          </div>
        </form>
      </TerminalPane>

      <TerminalPane
        moduleCode="CÂU HỎI"
        title="Ngân hàng câu hỏi"
        icon={HelpCircle}
        accent="teal"
        bodyClassName="p-0"
        status={
          <Badge variant="teal" className="tabular-nums">
            {questions.length} câu hỏi
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={filterChapterId || ALL_SENTINEL}
              onValueChange={(val) => setFilterChapterId(val === ALL_SENTINEL ? '' : val)}
            >
              <SelectTrigger className="w-48 min-h-9 text-xs" aria-label="Lọc câu hỏi theo chương">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_SENTINEL}>Tất cả chương</SelectItem>
                  {chapters.map((ch) => (
                    <SelectItem key={ch.id} value={String(ch.id)}>
                      {ch.title}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={filterDifficulty || ALL_SENTINEL}
              onValueChange={(val) => setFilterDifficulty(val === ALL_SENTINEL ? '' : val)}
            >
              <SelectTrigger className="w-40 min-h-9 text-xs" aria-label="Lọc theo độ khó">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value={ALL_SENTINEL}>Tất cả độ khó</SelectItem>
                  <SelectItem value="easy">Dễ</SelectItem>
                  <SelectItem value="medium">Trung bình</SelectItem>
                  <SelectItem value="hard">Khó</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        }
      >
        {loading ? (
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-recessed text-left font-mono text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">ID</th>
                  <th className="px-4 py-3 font-medium">Chương</th>
                  <th className="px-4 py-3 font-medium">Câu hỏi</th>
                  <th className="px-4 py-3 font-medium">Đáp án</th>
                  <th className="px-4 py-3 font-medium">Độ khó</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {questions.map((q) => (
                  <tr key={q.id} className="transition-colors hover:bg-accent/40 align-top">
                    <td className="px-4 py-3 font-mono text-xs text-primary tabular-nums">
                      #{q.id}
                    </td>
                    <td className="max-w-44 px-4 py-3 text-xs text-muted-foreground">
                      {q.chapter_title}
                    </td>
                    <td className="max-w-md px-4 py-3">
                      <MarkdownRenderer content={q.question_text} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="success" className="font-mono">
                        {q.correct_option}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="font-mono">
                        {q.difficulty}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(q)}
                        >
                          <Pencil data-icon="inline-start" aria-hidden="true" />
                          Sửa
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(q)}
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

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận xóa câu hỏi</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa câu hỏi <strong className="font-mono text-foreground">#{deleteTarget?.id}</strong> khỏi ngân hàng câu hỏi?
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
                'Xóa câu hỏi'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
