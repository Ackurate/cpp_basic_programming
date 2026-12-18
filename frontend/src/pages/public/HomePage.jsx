import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  Layers,
  LogIn,
  Route as RouteIcon,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserPlus,
} from 'lucide-react';
import api from '@/services/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { SiliconMemoryCanvas } from '@/components/terminal/SiliconMemoryCanvas.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { cn } from '@/lib/utils';

const FALLBACK_STATS = {
  chapterCount: 7,
  lessonCount: 52,
  questionCount: 210,
  visualizationCount: 5,
};

const CORE_FEATURES = [
  {
    code: 'MODULE 01',
    title: 'Giáo trình C++17 bài bản',
    description:
      '7 chương học đi từ khái niệm lập trình, rẽ nhánh, vòng lặp, mảng, chuỗi, con trỏ - đệ quy đến struct và tập tin.',
    icon: BookOpen,
    accent: 'primary',
  },
  {
    code: 'MODULE 02',
    title: '5 mô phỏng trực quan từng bước',
    description:
      'Quan sát con trỏ bộ nhớ RAM, ngăn xếp đệ quy, vòng lặp, thuật toán sắp xếp và đồ thị chạy theo từng nhịp lệnh.',
    icon: Cpu,
    accent: 'teal',
  },
  {
    code: 'MODULE 03',
    title: 'Trắc nghiệm & theo dõi tiến độ',
    description:
      'Ngân hàng câu hỏi kiểm tra cuối mỗi chương có giải thích chi tiết từng đáp án, lưu lịch sử và biểu đồ hoàn thành.',
    icon: ClipboardCheck,
    accent: 'copper',
  },
  {
    code: 'MODULE 04',
    title: 'Gia sư AI 1-kèm-1 chuyên biệt',
    description:
      'Không gian học riêng với Gia sư AI: hỏi đáp đa lượt, debug code C++, giao bài tập theo trình độ và chấm bài chi tiết.',
    icon: Bot,
    accent: 'teal',
  },
];

const AI_TUTOR_CAPABILITIES = [
  {
    badge: 'HỎI ĐÁP & DEBUG',
    title: 'Nhớ ngữ cảnh hội thoại nhiều lượt',
    detail:
      'Gắn trực tiếp chương hoặc bài học đang học làm ngữ cảnh, dán đoạn code C++ bị lỗi để Gia sư phân tích từng dòng và trace biến.',
    icon: Sparkles,
  },
  {
    badge: 'GIAO & CHẤM BÀI',
    title: 'Bài tập luyện tập kèm gợi ý mở dần',
    detail:
      'Chọn chương, độ khó và dạng bài (viết code, tìm lỗi sai, đoán output). Mở tối đa 3 gợi ý từng bước rồi nộp code để AI chấm 0–10.',
    icon: Code2,
  },
  {
    badge: 'LỘ TRÌNH CÁ NHÂN',
    title: 'Đề xuất ôn tập từ điểm quiz thật',
    detail:
      'Gia sư tổng hợp tiến độ hoàn thành bài học và điểm kiểm tra từng chương của bạn để chỉ ra lỗ hổng cần ưu tiên ôn ngay.',
    icon: RouteIcon,
  },
];

const LEARNING_STEPS = [
  {
    step: '01',
    title: 'Nắm chắc lý thuyết & mô phỏng',
    description:
      'Đọc bài học Markdown cô đọng, kết hợp điều khiển mô phỏng trực quan và hỏi nhanh trợ lý AI ngay bên cạnh bài.',
  },
  {
    step: '02',
    title: 'Thực hành với Gia sư AI',
    description:
      'Chuyển sang trang Gia sư AI để xin bài tập đúng chương đang học, tự viết code C++ và nhận chấm điểm, sửa lỗi logic.',
  },
  {
    step: '03',
    title: 'Kiểm tra & lấp lỗ hổng',
    description:
      'Hoàn thành bài kiểm tra trắc nghiệm cuối chương và để Gia sư AI phân tích điểm yếu, đề xuất lộ trình ôn tập tiếp theo.',
  },
];

export default function HomePage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [activeChapterId, setActiveChapterId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/public/overview')
      .then((res) => {
        if (!cancelled && res.data) {
          setOverview(res.data);
          const first = res.data.chapters?.[0]?.id ?? null;
          setActiveChapterId(first);
        }
      })
      .catch(() => {
        // Fallback stats are used silently when API is unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = overview?.stats || FALLBACK_STATS;
  const chapters = overview?.chapters || [];
  const selectedChapter =
    chapters.find((ch) => ch.id === activeChapterId) || chapters[0] || null;

  const telemetryItems = [
    { label: 'CHƯƠNG HỌC', value: `${stats.chapterCount}`, unit: 'Chuyên đề C++' },
    { label: 'BÀI LÝ THUYẾT', value: `${stats.lessonCount}`, unit: 'Markdown chuẩn hóa' },
    { label: 'MÔ PHỎNG', value: `${stats.visualizationCount}`, unit: 'Tương tác từng bước' },
    { label: 'CÂU HỎI QUIZ', value: `${stats.questionCount}`, unit: 'Kèm lời giải chi tiết' },
  ];

  return (
    <div className="flex flex-col gap-10 pb-6">
      {/* 1. Hero Workbench Section */}
      <section className="grid grid-cols-1 items-center gap-7 pt-2 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:gap-10 lg:pt-4">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">C++17 SILICON LAB</Badge>
            <Badge variant="teal">GIA SƯ AI CHUYÊN BIỆT</Badge>
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="font-display text-3xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-4xl lg:text-[2.85rem]">
              Học Lập trình C++ Căn bản Trực quan cùng Gia sư AI
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Nền tảng học lý thuyết C++17 dành cho sinh viên và người mới bắt đầu: quan sát từng ô nhớ RAM, ngăn xếp đệ quy chạy từng bước, kiểm tra kiến thức theo chương và luyện code 1-kèm-1 với Gia sư AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {user ? (
              <>
                <Button asChild size="lg">
                  <Link to={user.role === 'admin' ? '/admin' : '/dashboard'}>
                    {user.role === 'admin' ? (
                      <>
                        <ShieldCheck data-icon="inline-start" aria-hidden="true" />
                        Vào Trang quản trị
                      </>
                    ) : (
                      <>
                        <Terminal data-icon="inline-start" aria-hidden="true" />
                        Vào Bảng điều khiển
                      </>
                    )}
                    <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Link>
                </Button>
                {user.role === 'admin' ? (
                  <Button asChild variant="outline" size="lg">
                    <Link to="/admin/audit-logs">
                      <ScrollText data-icon="inline-start" aria-hidden="true" />
                      Nhật ký hoạt động
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="teal" size="lg">
                    <Link to="/ai-tutor">
                      <Bot data-icon="inline-start" aria-hidden="true" />
                      Mở Gia sư AI
                    </Link>
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button asChild size="lg">
                  <Link to="/register">
                    <UserPlus data-icon="inline-start" aria-hidden="true" />
                    Bắt đầu học miễn phí
                    <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" size="lg">
                  <Link to="/login">
                    <LogIn data-icon="inline-start" aria-hidden="true" />
                    Đăng nhập
                  </Link>
                </Button>
              </>
            )}

            <a
              href="#curriculum"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 font-display text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Layers className="size-3.5 text-primary" aria-hidden="true" />
              Xem lộ trình {stats.chapterCount} chương
            </a>
          </div>
        </div>

        <SiliconMemoryCanvas />
      </section>

      {/* 2. Hardware Telemetry Strip */}
      <section aria-label="Thống kê nền tảng">
        <div className="grid grid-cols-2 divide-y divide-border rounded-xl border border-border bg-surface-chassis sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {telemetryItems.map((item) => (
            <div key={item.label} className="flex flex-col gap-1 px-4 py-3.5 sm:px-5">
              <span className="font-mono text-[10px] font-semibold tracking-wider text-muted-foreground">
                {item.label}
              </span>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-foreground tabular-nums sm:text-3xl">
                  {item.value}
                </span>
                <span className="text-xs text-accent-teal">{item.unit}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Core Platform Features */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="font-mono text-xs font-semibold text-primary">KIẾN TRÚC HỌC TẬP</span>
          <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.65rem]">
            Mọi công cụ cần thiết để làm chủ C++ căn bản
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {CORE_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <TerminalPane
                key={feat.code}
                moduleCode={feat.code}
                title={feat.title}
                icon={Icon}
                accent={feat.accent}
                scanOnMount={false}
              >
                <p className="text-sm leading-relaxed text-muted-foreground">{feat.description}</p>
              </TerminalPane>
            );
          })}
        </div>
      </section>

      {/* 4. Dedicated AI Tutor Spotlight */}
      <section>
        <TerminalPane
          moduleCode="GIA SƯ AI"
          title="Không gian luyện tập & giải đáp 1-kèm-1"
          icon={Bot}
          accent="teal"
          actions={
            <Button asChild size="sm" variant="teal">
              <Link to={user ? '/ai-tutor' : '/register'}>
                {user ? 'Truy cập Gia sư AI' : 'Đăng ký để trải nghiệm'}
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Link>
            </Button>
          }
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="flex flex-col gap-3.5">
              <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                Không chỉ là hộp chat kế bên bài học
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Trang <span className="font-semibold text-foreground">Gia sư AI</span> lưu nhiều phiên làm việc riêng theo chủ đề, ghi nhớ lịch sử hội thoại, trực tiếp giao bài tập lập trình C++, mở gợi ý từng bước và chấm code bạn viết ngay trên web.
              </p>

              <div className="flex flex-col gap-2.5 pt-1">
                {AI_TUTOR_CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.badge}
                      className="flex items-start gap-3 rounded-xl border border-border bg-surface-recessed p-3.5"
                    >
                      <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-accent-teal/35 bg-accent-teal/10 text-accent-teal">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-accent-teal">
                            {cap.badge}
                          </span>
                          <span className="font-display text-sm font-bold text-foreground">
                            {cap.title}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {cap.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Interactive-looking Terminal Preview */}
            <div className="flex flex-col justify-between rounded-xl border border-border-bright bg-surface-recessed p-4">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-border pb-2.5">
                  <span className="font-mono text-[11px] font-semibold text-accent-teal">
                    PHIÊN MẪU • CHƯƠNG 3: MẢNG MỘT CHIỀU
                  </span>
                  <Badge variant="teal">Đạt 9.0/10</Badge>
                </div>

                <div className="rounded-lg border border-border bg-card p-3 text-xs leading-relaxed">
                  <div className="font-mono text-[10px] font-bold text-primary">ĐỀ BÀI GIA SƯ GIAO</div>
                  <p className="mt-1 text-foreground">
                    Viết hàm đếm số phần tử lớn hơn giá trị trung bình cộng của mảng nguyên <code>a[]</code> gồm <code>n</code> phần tử.
                  </p>
                </div>

                <pre className="overflow-x-auto rounded-lg border border-border bg-[#07080a] p-3 font-mono text-[11px] leading-relaxed text-foreground">
{`int demLonHonTB(int a[], int n) {
  if (n <= 0) return 0;
  double sum = 0;
  for (int i = 0; i < n; i++) sum += a[i];
  double avg = sum / n;
  int cnt = 0;
  for (int i = 0; i < n; i++)
    if (a[i] > avg) cnt++;
  return cnt;
}`}
                </pre>

                <div className="rounded-lg border border-accent-teal/35 bg-accent-teal/10 p-3 text-xs leading-relaxed text-foreground">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-accent-teal">
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    NHẬN XÉT TỪ GIA SƯ AI
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Xử lý tốt trường hợp biên <code>n &lt;= 0</code> và dùng <code>double</code> tránh chia nguyên bị mất phần thập phân.
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-border flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">
                  3 gợi ý từng bước • Lưu lịch sử phiên
                </span>
                <Link
                  to={user ? '/ai-tutor?mode=exercise' : '/register'}
                  className="inline-flex items-center gap-1 font-display text-xs font-semibold text-accent-teal hover:underline"
                >
                  Thử làm bài ngay
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </TerminalPane>
      </section>

      {/* 5. 7-Chapter Curriculum Explorer */}
      <section id="curriculum" className="scroll-mt-20 flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-xs font-semibold text-primary">GIÁO TRÌNH CỐT LÕI</span>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-[1.65rem]">
              Lộ trình {stats.chapterCount} chương C++ căn bản
            </h2>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={user ? '/chapters' : '/login'}>
              <BookOpen data-icon="inline-start" aria-hidden="true" />
              {user ? 'Mở toàn bộ giáo trình' : 'Đăng nhập để học'}
            </Link>
          </Button>
        </div>

        {chapters.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <div className="flex flex-col gap-2">
              {chapters.map((chapter) => {
                const isSelected = selectedChapter?.id === chapter.id;
                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => setActiveChapterId(chapter.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isSelected
                        ? 'border-primary/60 bg-card text-foreground'
                        : 'border-border bg-surface-chassis text-muted-foreground hover:border-border-bright hover:text-foreground'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'inline-flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold',
                          isSelected
                            ? 'border-primary/50 bg-primary/15 text-primary'
                            : 'border-border-bright bg-surface-recessed text-muted-foreground'
                        )}
                      >
                        {String(chapter.order_index).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-display text-sm font-bold text-foreground">
                          {chapter.title}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {chapter.lesson_count} bài học • {chapter.question_count} câu hỏi
                        </div>
                      </div>
                    </div>
                    <ArrowRight
                      className={cn(
                        'size-4 shrink-0 transition-transform',
                        isSelected ? 'text-primary translate-x-0.5' : 'text-muted-foreground'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            {selectedChapter && (
              <TerminalPane
                moduleCode={`CHƯƠNG ${selectedChapter.order_index}`}
                title={selectedChapter.title}
                icon={BookOpen}
                scanOnMount={false}
              >
                <div className="flex flex-col gap-4">
                  {selectedChapter.description && (
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {selectedChapter.description}
                    </p>
                  )}

                  <div className="flex flex-col gap-2">
                    <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                      BÀI HỌC TIÊU BIỂU TRONG CHƯƠNG
                    </span>
                    <ul className="flex flex-col gap-2">
                      {(selectedChapter.sample_lessons || []).map((lesson) => (
                        <li key={lesson.id}>
                          <Link
                            to={user ? `/lessons/${lesson.id}` : '/login'}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface-recessed px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/50"
                          >
                            <span className="truncate">{lesson.title}</span>
                            <div className="flex items-center gap-2 shrink-0">
                              {lesson.has_visualization && (
                                <Badge variant="teal">Mô phỏng</Badge>
                              )}
                              <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <span className="font-mono text-xs text-muted-foreground">
                      Tổng cộng {selectedChapter.lesson_count} bài học • {selectedChapter.question_count} câu trắc nghiệm
                    </span>
                    <Button asChild size="sm">
                      <Link to={user ? '/chapters' : '/register'}>
                        {user ? 'Học chương này' : 'Đăng ký học ngay'}
                        <ArrowRight data-icon="inline-end" aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </TerminalPane>
            )}
          </div>
        ) : (
          <TerminalPane moduleCode="LỘ TRÌNH" title="7 Chương C++ căn bản" icon={BookOpen} scanOnMount={false}>
            <p className="text-sm text-muted-foreground">
              Giáo trình gồm 7 chương từ Khái niệm lập trình, Cấu trúc điều khiển, Mảng, Chuỗi ký tự, Con trỏ & Đệ quy, Kiểu cấu trúc đến Tập tin. Đăng nhập để xem và học toàn bộ nội dung chi tiết.
            </p>
          </TerminalPane>
        )}
      </section>

      {/* 6. 3-Step Workflow + Final CTA */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {LEARNING_STEPS.map((item) => (
          <div
            key={item.step}
            className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface-chassis p-5"
          >
            <span className="font-mono text-xs font-bold text-primary">BƯỚC {item.step}</span>
            <h3 className="font-display text-base font-bold text-foreground">{item.title}</h3>
            <p className="text-xs leading-relaxed text-muted-foreground">{item.description}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
