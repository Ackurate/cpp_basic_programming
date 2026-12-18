import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Code2,
  Loader2,
  Route as RouteIcon,
  Sparkles,
} from 'lucide-react';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Progress } from '@/components/ui/progress.jsx';

export default function TutorStudyPlanView({
  messages = [],
  studyPlanData = null,
  generating = false,
  onGeneratePlan,
  onPracticeWeakChapter,
}) {
  const latestPlanMessage = [...messages]
    .reverse()
    .find((m) => m.message_type === 'study_plan');

  const progressSummary =
    studyPlanData?.progressSummary || latestPlanMessage?.metadata?.progressSummary || null;
  const chapterBreakdown =
    studyPlanData?.chapterBreakdown || latestPlanMessage?.metadata?.chapterBreakdown || [];
  const planMd = studyPlanData?.plan_md || latestPlanMessage?.content || '';

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-recessed p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <RouteIcon className="size-4 text-accent-teal" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-foreground">
              Phân tích tiến độ &amp; Đề xuất lộ trình cá nhân
            </h3>
          </div>
          <p className="text-xs text-muted-foreground">
            Gia sư AI đọc trực tiếp tiến độ hoàn thành bài học và điểm quiz từng chương của bạn để đề xuất phần cần ôn tập ngay.
          </p>
        </div>

        <Button type="button" variant="teal" disabled={generating} onClick={onGeneratePlan}>
          {generating ? (
            <>
              <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
              Đang phân tích…
            </>
          ) : (
            <>
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              {planMd ? 'Cập nhật lộ trình mới' : 'Phân tích & Lập lộ trình'}
            </>
          )}
        </Button>
      </div>

      {progressSummary && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-recessed p-3.5">
            <div className="font-mono text-[10px] text-muted-foreground">BÀI HỌC ĐÃ XONG</div>
            <div className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {progressSummary.completedLessons}/{progressSummary.totalLessons}
            </div>
            <Progress value={progressSummary.completionRate} className="mt-2 h-1.5" />
          </div>

          <div className="rounded-xl border border-border bg-surface-recessed p-3.5">
            <div className="font-mono text-[10px] text-muted-foreground">CHƯƠNG ĐÃ LÀM QUIZ</div>
            <div className="mt-1 font-display text-2xl font-bold text-foreground tabular-nums">
              {progressSummary.attemptedChapters}/{progressSummary.totalChapters}
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              Tỷ lệ hoàn thành: {progressSummary.completionRate}%
            </span>
          </div>

          <div className="rounded-xl border border-border bg-surface-recessed p-3.5">
            <div className="font-mono text-[10px] text-muted-foreground">ĐIỂM QUIZ TRUNG BÌNH</div>
            <div className="mt-1 font-display text-2xl font-bold text-accent-teal tabular-nums">
              {progressSummary.averageBestScore !== null
                ? `${progressSummary.averageBestScore}/10`
                : 'Chưa có'}
            </div>
            <span className="font-mono text-[11px] text-muted-foreground">
              Tính theo điểm cao nhất mỗi chương
            </span>
          </div>
        </div>
      )}

      {chapterBreakdown.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 2xl:grid-cols-2">
          {chapterBreakdown.map((ch) => {
            const pct =
              ch.total_lessons > 0
                ? Math.round((ch.completed_lessons / ch.total_lessons) * 100)
                : 0;
            const isWeak = ch.best_quiz_score !== null && ch.best_quiz_score < 7;
            return (
              <div
                key={ch.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-surface-recessed p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-display text-xs font-bold text-foreground">
                      Ch.{ch.order_index}: {ch.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      Bài học: {ch.completed_lessons}/{ch.total_lessons} ({pct}%)
                    </div>
                  </div>
                  <Badge
                    variant={
                      ch.best_quiz_score === null
                        ? 'outline'
                        : isWeak
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {ch.best_quiz_score !== null ? `${ch.best_quiz_score}/10` : 'Chưa quiz'}
                  </Badge>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Link
                    to="/chapters"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium text-muted-foreground hover:text-foreground"
                  >
                    <BookOpen className="size-3" aria-hidden="true" />
                    Xem giáo trình
                  </Link>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-7 whitespace-nowrap px-2.5 text-[11px]"
                    onClick={() => onPracticeWeakChapter(ch.id)}
                  >
                    <Code2 data-icon="inline-start" aria-hidden="true" />
                    Luyện bài tập chương này
                    <ArrowRight data-icon="inline-end" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {planMd ? (
        <div className="rounded-xl border border-accent-teal/35 bg-surface-recessed p-4">
          <div className="mb-2.5 flex items-center gap-2 border-b border-border pb-2">
            <Badge variant="teal">ĐỀ XUẤT TỪ GIA SƯ AI</Badge>
          </div>
          <div className="text-sm">
            <MarkdownRenderer content={planMd} />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border-bright bg-surface-recessed px-5 py-8 text-center text-xs text-muted-foreground">
          Nhấn <strong>Phân tích &amp; Lập lộ trình</strong> ở trên để Gia sư AI đọc dữ liệu học tập hiện tại và gợi ý kế hoạch ôn tập phù hợp nhất với bạn.
        </div>
      )}
    </div>
  );
}
