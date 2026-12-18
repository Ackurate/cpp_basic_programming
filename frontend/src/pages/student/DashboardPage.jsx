import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bot,
  ClipboardCheck,
  Cpu,
  Sparkles,
} from 'lucide-react';
import api from '@/services/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { formatDateTimeVi } from '@/lib/utils';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { CircuitCurriculumMap } from '@/components/terminal/CircuitCurriculumMap.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Empty } from '@/components/ui/empty.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';

function OscilloscopeArcGauge({ percentage = 0 }) {
  const clamped = Math.round(Math.max(0, Math.min(100, Number(percentage) || 0)));
  const radius = 64;
  const arcLength = Math.PI * radius;
  const dashOffset = arcLength - (clamped / 100) * arcLength;

  return (
    <div className="relative flex flex-col items-center justify-center pt-1">
      <svg
        viewBox="0 0 168 100"
        className="w-44 h-26 overflow-visible"
        role="img"
        aria-label={`Đồng hồ tiến độ hoàn thành ${clamped}%`}
      >
        {/* Calibration Ticks */}
        {Array.from({ length: 11 }).map((_, idx) => {
          const angle = Math.PI + (idx / 10) * Math.PI;
          const x1 = 84 + Math.cos(angle) * 74;
          const y1 = 86 + Math.sin(angle) * 74;
          const x2 = 84 + Math.cos(angle) * 80;
          const y2 = 86 + Math.sin(angle) * 80;
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={idx <= clamped / 10 ? '#FF4D00' : '#384050'}
              strokeWidth="1.6"
            />
          );
        })}

        {/* Recessed Track Arc */}
        <path
          d="M 20 86 A 64 64 0 0 1 148 86"
          fill="none"
          stroke="#1E232E"
          strokeWidth="10"
          strokeLinecap="butt"
        />

        {/* Active Signal Arc */}
        <path
          d="M 20 86 A 64 64 0 0 1 148 86"
          fill="none"
          stroke={clamped >= 100 ? '#00E5A0' : '#FF4D00'}
          strokeWidth="10"
          strokeLinecap="butt"
          strokeDasharray={arcLength}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>

      <div className="-mt-7 text-center">
        <div className="font-display text-3xl font-bold text-foreground tabular-nums">
          {clamped}%
        </div>
        <div className="font-mono text-[11px] text-muted-foreground">
          TIẾN ĐỘ HOÀN THÀNH
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/dashboard'),
      api.get('/chapters').catch(() => ({ data: { chapters: [] } })),
    ])
      .then(([dashRes, chapRes]) => {
        if (!cancelled) {
          setData(dashRes.data);
          setChapters(chapRes.data?.chapters || []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Không thể tải dữ liệu Bảng điều khiển.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <TerminalPane moduleCode="LỘ TRÌNH" title="Tiến độ 7 chương học" icon={Cpu}>
            <Skeleton className="h-56 w-full" />
          </TerminalPane>
          <TerminalPane moduleCode="TIẾN ĐỘ" title="Tổng quan học tập" icon={Activity}>
            <Skeleton className="h-56 w-full" />
          </TerminalPane>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  const { progress, quizStats, recentQuizzes } = data;
  const completedChaptersCount = chapters.filter(
    (ch) => Array.isArray(ch.lessons) && ch.lessons.length > 0 && ch.lessons.every((l) => l.is_completed)
  ).length;
  const totalChaptersCount = chapters.length || quizStats.totalChapters;

  return (
    <div className="flex flex-col gap-6">
      {/* Command Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Bảng điều khiển — {user?.full_name}
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Theo dõi tiến độ học 7 chương C++ căn bản, bài mô phỏng và kết quả kiểm tra
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button asChild variant="teal">
            <Link to="/ai-tutor">
              <Bot data-icon="inline-start" aria-hidden="true" />
              Mở Gia sư AI
            </Link>
          </Button>
          <Button asChild>
            <Link to="/chapters">
              <BookOpen data-icon="inline-start" aria-hidden="true" />
              Mở giáo trình
              <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Asymmetric Command Deck: Left PCB Circuit Map + Right Oscilloscope Telemetry */}
      <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1.38fr)_minmax(290px,1fr)]">
        <TerminalPane
          moduleCode="LỘ TRÌNH"
          title="7 chương lý thuyết C++"
          icon={Cpu}
          accent="teal"
          status={
            <Badge variant="teal" className="tabular-nums">
              {progress.completedLessons}/{progress.totalLessons} bài
            </Badge>
          }
        >
          {chapters.length > 0 ? (
            <CircuitCurriculumMap chapters={chapters} />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="text-sm text-muted-foreground">
                Đã hoàn thành {progress.completedLessons} / {progress.totalLessons} bài học.
              </div>
              <Progress
                value={progress.completionRate}
                label="Tiến độ hoàn thành bài học"
              />
            </div>
          )}
        </TerminalPane>

        {/* Precision Dual-Channel Telemetry Unit */}
        <TerminalPane
          moduleCode="TIẾN ĐỘ"
          title="Tổng quan học tập"
          icon={Activity}
          bodyClassName="p-0"
        >
          <div className="flex flex-col divide-y divide-border">
            <div className="scope-well flex flex-col items-center justify-between gap-3 p-5">
              <OscilloscopeArcGauge percentage={progress.completionRate} />
              <div className="flex w-full items-center justify-between font-mono text-xs text-muted-foreground tabular-nums">
                <span>ĐÃ HỌC: {progress.completedLessons} BÀI</span>
                <span>TỔNG: {progress.totalLessons} BÀI</span>
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-border">
              <div className="flex flex-col gap-1 p-4">
                <span className="font-mono text-[11px] text-muted-foreground">
                  ĐIỂM QUIZ TRUNG BÌNH
                </span>
                <div className="font-display text-2xl font-bold text-primary tabular-nums sm:text-3xl">
                  {quizStats.averageBestScore !== null
                    ? `${quizStats.averageBestScore}/10`
                    : '—'}
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {quizStats.attemptedChapters}/{quizStats.totalChapters} chương đã làm bài
                </span>
              </div>

              <div className="flex flex-col gap-1 p-4">
                <span className="font-mono text-[11px] text-muted-foreground">
                  CHƯƠNG HOÀN THÀNH
                </span>
                <div className="font-display text-2xl font-bold text-accent-teal tabular-nums sm:text-3xl">
                  {completedChaptersCount}/{totalChaptersCount}
                </div>
                <span className="text-xs text-muted-foreground">
                  {completedChaptersCount === totalChaptersCount && totalChaptersCount > 0
                    ? 'Đã xong toàn bộ giáo trình'
                    : `Còn ${Math.max(0, totalChaptersCount - completedChaptersCount)} chương đang học`}
                </span>
              </div>
            </div>
          </div>
        </TerminalPane>
      </div>

      {/* Quiz Telemetry Log */}
      <TerminalPane
        moduleCode="LỊCH SỬ"
        title="Lịch sử làm bài kiểm tra"
        icon={ClipboardCheck}
        bodyClassName={recentQuizzes.length === 0 ? 'p-5' : 'p-0'}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/chapters">Làm bài kiểm tra</Link>
          </Button>
        }
      >
        {recentQuizzes.length === 0 ? (
          <Empty
            icon={ClipboardCheck}
            title="Chưa có lịch sử làm bài kiểm tra"
            description="Hãy chọn một chương ở trên hoặc mở giáo trình để làm bài kiểm tra đầu tiên."
            action={
              <Button asChild size="sm">
                <Link to="/chapters">Mở giáo trình</Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-recessed text-left font-mono text-xs text-muted-foreground">
                    <th className="px-4 py-3 font-medium">CHƯƠNG HỌC</th>
                    <th className="px-4 py-3 font-medium">ĐIỂM SỐ (THANG 10)</th>
                    <th className="px-4 py-3 font-medium">SỐ CÂU ĐÚNG</th>
                    <th className="px-4 py-3 font-medium">THỜI GIAN NỘP</th>
                    <th className="px-4 py-3 text-right font-medium">THAO TÁC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {recentQuizzes.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-accent/45"
                    >
                      <td className="px-4 py-3 font-medium text-foreground">
                        {item.chapter_title}
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <Badge variant={item.score >= 7 ? 'success' : 'warning'}>
                          {Number(item.score).toFixed(2)} / 10
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                        {item.correct_count} / {item.total_questions} đúng
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground tabular-nums">
                        {formatDateTimeVi(item.submitted_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/quiz/results/${item.id}`}>
                            <Sparkles data-icon="inline-start" aria-hidden="true" />
                            Xem lại &amp; Hỏi AI
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-border md:hidden">
              {recentQuizzes.map((item) => (
                <li key={item.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 font-medium text-foreground">
                      {item.chapter_title}
                    </div>
                    <Badge
                      variant={item.score >= 7 ? 'success' : 'warning'}
                      className="tabular-nums"
                    >
                      {Number(item.score).toFixed(2)} đ
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground tabular-nums">
                    <span>
                      Đúng {item.correct_count}/{item.total_questions}
                    </span>
                    <span>{formatDateTimeVi(item.submitted_at)}</span>
                  </div>
                  <Button asChild variant="outline" size="sm" className="w-full">
                    <Link to={`/quiz/results/${item.id}`}>
                      <Sparkles data-icon="inline-start" aria-hidden="true" />
                      Xem lại &amp; Hỏi AI
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
          </>
        )}
      </TerminalPane>
    </div>
  );
}
