import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  FileCode2,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';

const NONE_SENTINEL = '__none__';
const ALL_SENTINEL = '__all__';

const VIZ_TYPES = [
  { value: NONE_SENTINEL, label: 'Không gắn trực quan hóa' },
  { value: 'loop', label: 'loop (Vòng lặp for / while)' },
  { value: 'array', label: 'array (Mảng 1 chiều)' },
  { value: 'recursion_stack', label: 'recursion_stack (Ngăn xếp đệ quy)' },
  { value: 'sorting', label: 'sorting (Thuật toán sắp xếp)' },
  { value: 'tree_graph', label: 'tree_graph (Cây / Đồ thị)' },
];

const SAMPLE_VIZ_JSON = JSON.stringify(
  {
    title: 'Minh họa từng bước',
    description: 'Mô tả ngắn kịch bản trực quan hóa',
    code: 'int x = 1;\nx = x + 2;',
    steps: [
      {
        stepNumber: 1,
        highlightLine: 1,
        explanation: 'Khởi tạo biến x = 1.',
        variables: { x: 1 },
        visualState: {
          iteration: 1,
          maxIterations: 1,
          condition: 'x = 1',
          conditionResult: true,
          phase: 'init',
          history: [],
        },
      },
    ],
  },
  null,
  2
);

const EMPTY_CHECKPOINT_ITEM = {
  question_text: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  explanation: '',
};

const INITIAL_FORM = {
  id: null,
  chapter_id: '',
  title: '',
  order_index: 1,
  content_md:
    '## Tiêu đề mục\n\nNội dung lý thuyết C++:\n\n```cpp\n#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Hello C++";\n    return 0;\n}\n```',
  visualization_type: '',
  visualization_json: '',
  checkpoint_questions: [],
};

export default function AdminLessonsPage() {
  const [chapters, setChapters] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [filterChapterId, setFilterChapterId] = useState('');
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      const [chRes, lsRes] = await Promise.all([
        api.get('/admin/chapters'),
        api.get('/admin/lessons', {
          params: filterChapterId ? { chapterId: filterChapterId } : {},
        }),
      ]);
      const chList = chRes.data.chapters || [];
      setChapters(chList);
      setLessons(lsRes.data.lessons || []);
      setForm((prev) =>
        prev.chapter_id || chList.length === 0 ? prev : { ...prev, chapter_id: String(chList[0].id) }
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải danh sách bài học.');
    } finally {
      setLoading(false);
    }
  }, [filterChapterId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleSelectLesson = (lesson) => {
    setForm({
      id: lesson.id,
      chapter_id: String(lesson.chapter_id),
      title: lesson.title,
      order_index: lesson.order_index,
      content_md: lesson.content_md || '',
      visualization_type: lesson.visualization_type || '',
      visualization_json: lesson.visualization_data
        ? JSON.stringify(lesson.visualization_data, null, 2)
        : '',
      checkpoint_questions: Array.isArray(lesson.checkpoint_questions)
        ? lesson.checkpoint_questions.map((q) => ({
            question_text: q.question_text || '',
            option_a: q.option_a || '',
            option_b: q.option_b || '',
            option_c: q.option_c || '',
            option_d: q.option_d || '',
            correct_option: q.correct_option || 'A',
            explanation: q.explanation || '',
          }))
        : [],
    });
    setMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCheckpointQuestion = () => {
    setForm((prev) => ({
      ...prev,
      checkpoint_questions: [...prev.checkpoint_questions, { ...EMPTY_CHECKPOINT_ITEM }],
    }));
  };

  const handleUpdateCheckpointQuestion = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      checkpoint_questions: prev.checkpoint_questions.map((item, i) =>
        i === idx ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleRemoveCheckpointQuestion = (idx) => {
    setForm((prev) => ({
      ...prev,
      checkpoint_questions: prev.checkpoint_questions.filter((_, i) => i !== idx),
    }));
  };

  const handleResetForm = () => {
    setForm({
      ...INITIAL_FORM,
      chapter_id: filterChapterId || (chapters[0] ? String(chapters[0].id) : ''),
    });
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    let parsedVizData = null;
    if (form.visualization_type) {
      if (!form.visualization_json.trim()) {
        setError('Vui lòng nhập JSON kịch bản trực quan hóa hoặc bỏ chọn loại trực quan hóa.');
        return;
      }
      try {
        parsedVizData = JSON.parse(form.visualization_json);
      } catch {
        setError('Dữ liệu JSON trực quan hóa không đúng cú pháp.');
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        chapter_id: Number(form.chapter_id),
        title: form.title,
        order_index: Number(form.order_index),
        content_md: form.content_md,
        visualization_type: form.visualization_type || null,
        visualization_data: form.visualization_type ? parsedVizData : null,
        checkpoint_questions: form.checkpoint_questions,
      };

      if (form.id) {
        await api.put(`/admin/lessons/${form.id}`, payload);
        setMessage('Đã cập nhật bài học thành công.');
      } else {
        await api.post('/admin/lessons', payload);
        setMessage('Đã tạo bài học mới thành công.');
      }
      await loadInitial();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu bài học.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      await api.delete(`/admin/lessons/${deleteTarget.id}`);
      if (form.id === deleteTarget.id) {
        handleResetForm();
      }
      setMessage(`Đã xóa bài học "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await loadInitial();
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể xóa bài học.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Quản lý Bài học
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Soạn thảo nội dung Markdown kèm xem trước trực tiếp và cấu hình trực quan hóa thuật toán
          </p>
        </div>

        {form.id && (
          <Button type="button" variant="outline" onClick={handleResetForm}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Tạo bài học mới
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
        title={form.id ? 'Chỉnh sửa bài học' : 'Soạn bài học mới'}
        icon={FileCode2}
        actions={
          form.id ? (
            <Button type="button" variant="outline" size="sm" onClick={handleResetForm}>
              Hủy sửa
            </Button>
          ) : null
        }
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="ls-chapter">Thuộc chương</FieldLabel>
                <Select
                  value={String(form.chapter_id || '')}
                  onValueChange={(val) => setForm({ ...form, chapter_id: val })}
                >
                  <SelectTrigger id="ls-chapter">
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
                <FieldLabel htmlFor="ls-title">Tiêu đề bài học</FieldLabel>
                <Input
                  id="ls-title"
                  name="title"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Nhập tiêu đề bài học…"
                  required
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="ls-order">Thứ tự bài học</FieldLabel>
                <Input
                  id="ls-order"
                  name="order_index"
                  type="number"
                  min={1}
                  value={form.order_index}
                  onChange={(e) => setForm({ ...form, order_index: e.target.value })}
                  required
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor="ls-markdown">
                Nội dung lý thuyết Markdown (chỉ lý thuyết — không đặt câu hỏi/đáp án tại đây)
              </FieldLabel>

              {/* Mobile Tabs */}
              <div className="md:hidden">
                <Tabs defaultValue="write">
                  <TabsList className="w-full">
                    <TabsTrigger value="write">Soạn Markdown</TabsTrigger>
                    <TabsTrigger value="preview">Xem trước</TabsTrigger>
                  </TabsList>
                  <TabsContent value="write">
                    <Textarea
                      id="ls-markdown-mobile"
                      spellCheck={false}
                      className="min-h-80 font-mono text-xs leading-6"
                      value={form.content_md}
                      onChange={(e) => setForm({ ...form, content_md: e.target.value })}
                      required
                    />
                  </TabsContent>
                  <TabsContent value="preview">
                    <div className="min-h-80 max-h-[540px] overflow-y-auto rounded-lg border border-border bg-muted p-4">
                      <MarkdownRenderer content={form.content_md} />
                    </div>
                  </TabsContent>
                </Tabs>
              </div>

              {/* Desktop Split Editor */}
              <div className="hidden grid-cols-2 gap-4 md:grid">
                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-xs text-muted-foreground">
                    Soạn thảo Markdown
                  </span>
                  <Textarea
                    id="ls-markdown"
                    spellCheck={false}
                    className="min-h-[340px] max-h-[540px] font-mono text-xs leading-6"
                    value={form.content_md}
                    onChange={(e) => setForm({ ...form, content_md: e.target.value })}
                    required
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="font-mono text-xs text-accent-teal">
                    Xem trước trực tiếp (Tô màu cú pháp C++)
                  </span>
                  <div className="min-h-[340px] max-h-[540px] overflow-y-auto rounded-xl border border-border bg-surface-chassis p-4">
                    <MarkdownRenderer content={form.content_md} />
                  </div>
                </div>
              </div>
            </Field>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ls-viz-type">Loại trực quan hóa (tùy chọn)</FieldLabel>
                <Select
                  value={form.visualization_type || NONE_SENTINEL}
                  onValueChange={(val) =>
                    setForm({
                      ...form,
                      visualization_type: val === NONE_SENTINEL ? '' : val,
                    })
                  }
                >
                  <SelectTrigger id="ls-viz-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {VIZ_TYPES.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>

                {form.visualization_type && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setForm({ ...form, visualization_json: SAMPLE_VIZ_JSON })}
                    >
                      <Code2 data-icon="inline-start" aria-hidden="true" />
                      Chèn khung JSON mẫu
                    </Button>
                  </div>
                )}
              </Field>

              {form.visualization_type && (
                <Field>
                  <FieldLabel htmlFor="ls-viz-json">
                    Dữ liệu JSON kịch bản từng bước (<code>steps[]</code>)
                  </FieldLabel>
                  <Textarea
                    id="ls-viz-json"
                    spellCheck={false}
                    className="min-h-40 font-mono text-xs leading-5"
                    value={form.visualization_json}
                    onChange={(e) =>
                      setForm({ ...form, visualization_json: e.target.value })
                    }
                    placeholder='{"title": "…", "code": "…", "steps": […] }'
                  />
                </Field>
              )}
            </div>

            {/* Checkpoint Questions Editor */}
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-recessed p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col gap-0.5">
                  <span className="font-display text-sm font-bold text-foreground">
                    Câu hỏi kiểm tra cuối bài (Checkpoint)
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Học viên phải trả lời đúng tất cả câu hỏi này để được đánh dấu hoàn thành bài học.
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddCheckpointQuestion}
                >
                  <Plus data-icon="inline-start" aria-hidden="true" />
                  Thêm câu hỏi
                </Button>
              </div>

              {form.checkpoint_questions.length === 0 ? (
                <p className="font-mono text-xs text-muted-foreground">
                  Chưa có câu hỏi kiểm tra nào cho bài học này.
                </p>
              ) : (
                <div className="flex flex-col gap-4">
                  {form.checkpoint_questions.map((q, idx) => (
                    <div
                      key={idx}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="teal" className="font-mono">
                          Câu checkpoint #{idx + 1}
                        </Badge>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => handleRemoveCheckpointQuestion(idx)}
                        >
                          <Trash2 data-icon="inline-start" aria-hidden="true" />
                          Xóa câu
                        </Button>
                      </div>

                      <Field>
                        <FieldLabel htmlFor={`cp-text-${idx}`}>Đề bài (hỗ trợ Markdown)</FieldLabel>
                        <Textarea
                          id={`cp-text-${idx}`}
                          value={q.question_text}
                          onChange={(e) =>
                            handleUpdateCheckpointQuestion(idx, 'question_text', e.target.value)
                          }
                          placeholder="Nhập nội dung câu hỏi kiểm tra…"
                          required
                        />
                      </Field>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <Field>
                          <FieldLabel htmlFor={`cp-a-${idx}`}>Đáp án A</FieldLabel>
                          <Input
                            id={`cp-a-${idx}`}
                            value={q.option_a}
                            onChange={(e) =>
                              handleUpdateCheckpointQuestion(idx, 'option_a', e.target.value)
                            }
                            required
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={`cp-b-${idx}`}>Đáp án B</FieldLabel>
                          <Input
                            id={`cp-b-${idx}`}
                            value={q.option_b}
                            onChange={(e) =>
                              handleUpdateCheckpointQuestion(idx, 'option_b', e.target.value)
                            }
                            required
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={`cp-c-${idx}`}>Đáp án C</FieldLabel>
                          <Input
                            id={`cp-c-${idx}`}
                            value={q.option_c}
                            onChange={(e) =>
                              handleUpdateCheckpointQuestion(idx, 'option_c', e.target.value)
                            }
                            required
                          />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={`cp-d-${idx}`}>Đáp án D</FieldLabel>
                          <Input
                            id={`cp-d-${idx}`}
                            value={q.option_d}
                            onChange={(e) =>
                              handleUpdateCheckpointQuestion(idx, 'option_d', e.target.value)
                            }
                            required
                          />
                        </Field>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-[160px_minmax(0,1fr)]">
                        <Field>
                          <FieldLabel htmlFor={`cp-ans-${idx}`}>Đáp án đúng</FieldLabel>
                          <Select
                            value={q.correct_option || 'A'}
                            onValueChange={(val) =>
                              handleUpdateCheckpointQuestion(idx, 'correct_option', val)
                            }
                          >
                            <SelectTrigger id={`cp-ans-${idx}`}>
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
                          <FieldLabel htmlFor={`cp-exp-${idx}`}>Lời giải chi tiết</FieldLabel>
                          <Input
                            id={`cp-exp-${idx}`}
                            value={q.explanation}
                            onChange={(e) =>
                              handleUpdateCheckpointQuestion(idx, 'explanation', e.target.value)
                            }
                            placeholder="Giải thích vì sao đáp án đúng…"
                          />
                        </Field>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </FieldGroup>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="submit" disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                  Đang lưu bài học…
                </>
              ) : form.id ? (
                'Lưu thay đổi bài học'
              ) : (
                'Xuất bản bài học'
              )}
            </Button>
            {form.id && (
              <Button type="button" variant="outline" onClick={handleResetForm}>
                Hủy sửa
              </Button>
            )}
          </div>
        </form>
      </TerminalPane>

      <TerminalPane
        moduleCode="BÀI HỌC"
        title="Danh sách bài học"
        icon={FileCode2}
        accent="teal"
        bodyClassName="p-0"
        status={
          <Badge variant="teal" className="tabular-nums">
            {lessons.length} bài học
          </Badge>
        }
        actions={
          <Select
            value={filterChapterId || ALL_SENTINEL}
            onValueChange={(val) => setFilterChapterId(val === ALL_SENTINEL ? '' : val)}
          >
            <SelectTrigger className="w-56 min-h-9 text-xs" aria-label="Lọc bài học theo chương">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value={ALL_SENTINEL}>Tất cả các chương</SelectItem>
                {chapters.map((ch) => (
                  <SelectItem key={ch.id} value={String(ch.id)}>
                    {ch.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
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
                  <th className="px-4 py-3 font-medium">Chương</th>
                  <th className="px-4 py-3 font-medium">STT</th>
                  <th className="px-4 py-3 font-medium">Tiêu đề bài học</th>
                  <th className="px-4 py-3 font-medium">Checkpoint</th>
                  <th className="px-4 py-3 font-medium">Trực quan hóa</th>
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lessons.map((ls) => (
                  <tr key={ls.id} className="transition-colors hover:bg-accent/40">
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {ls.chapter_title}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-primary tabular-nums">
                      {ls.order_index}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">{ls.title}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={ls.checkpoint_count > 0 ? 'success' : 'outline'}
                        className="font-mono tabular-nums"
                      >
                        {ls.checkpoint_count ?? 0} câu
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {ls.visualization_type ? (
                        <Badge variant="teal" className="font-mono">
                          {ls.visualization_type}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Không</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleSelectLesson(ls)}
                        >
                          <Pencil data-icon="inline-start" aria-hidden="true" />
                          Sửa
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeleteTarget(ls)}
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
            <DialogTitle>Xác nhận xóa bài học</DialogTitle>
            <DialogDescription>
              Bạn có chắc muốn xóa bài học <strong className="text-foreground">&ldquo;{deleteTarget?.title}&rdquo;</strong>? Dữ liệu tiến độ học liên quan đến bài học này cũng sẽ bị xóa.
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
                'Xóa bài học'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
