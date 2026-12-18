import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import api from '@/services/api.js';
import { cn } from '@/lib/utils';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/admin/ai-stats')
      .then((res) => {
        if (!cancelled) setStats(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Không thể tải thống kê Quản trị viên.');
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
      <div className="flex flex-col gap-5">
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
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

  const overview = stats.overview || {};
  const hasRatings = stats.totalRated > 0 && stats.accuracyRate !== null;
  const targetThreshold = Number(stats.targetThreshold || 80);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1 border-b border-border pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Tổng quan Quản trị &amp; KPI Độ chính xác AI
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          Quản lý 7 chương học C++, ngân hàng câu hỏi và theo dõi độ chính xác của Trợ lý AI
        </p>
      </div>

      <TerminalPane
        moduleCode="HỆ THỐNG"
        title="Thống kê tài nguyên"
        icon={ShieldCheck}
        bodyClassName="p-0"
      >
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col gap-1 border-r border-border p-5 sm:border-r-0">
            <div className="font-mono text-xs text-muted-foreground">CHƯƠNG HỌC</div>
            <div className="font-display text-3xl font-bold text-foreground tabular-nums">
              {overview.chapterCount ?? 0}
            </div>
          </div>
          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">BÀI HỌC MARKDOWN</div>
            <div className="font-display text-3xl font-bold text-foreground tabular-nums">
              {overview.lessonCount ?? 0}
            </div>
          </div>
          <div className="flex flex-col gap-1 border-r border-border p-5 sm:border-r-0">
            <div className="font-mono text-xs text-muted-foreground">NGÂN HÀNG CÂU HỎI</div>
            <div className="font-display text-3xl font-bold text-primary tabular-nums">
              {overview.questionCount ?? 0}
            </div>
          </div>
          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">TÀI KHOẢN HỌC VIÊN</div>
            <div className="font-display text-3xl font-bold text-accent-teal tabular-nums">
              {overview.studentCount ?? 0}
            </div>
          </div>
          <div className="col-span-2 flex flex-col gap-1 p-5 sm:col-span-1">
            <div className="font-mono text-xs text-muted-foreground">BẢN GHI AUDIT LOG</div>
            <Link
              to="/admin/audit-logs"
              className="font-display text-3xl font-bold text-foreground tabular-nums transition-colors hover:text-primary"
            >
              {overview.auditLogCount ?? 0}
            </Link>
          </div>
        </div>
      </TerminalPane>

      <TerminalPane
        moduleCode="KPI AI"
        title="Độ chính xác Trợ lý AI"
        icon={Activity}
        accent={hasRatings && stats.meetsKpi ? 'teal' : 'primary'}
        bodyClassName="p-0"
        status={
          hasRatings ? (
            <Badge variant={stats.meetsKpi ? 'success' : 'destructive'} className="tabular-nums">
              {stats.meetsKpi
                ? `Đạt KPI (≥ ${targetThreshold}%)`
                : `Chưa đạt KPI (< ${targetThreshold}%)`}
            </Badge>
          ) : (
            <Badge variant="outline">Chưa có lượt đánh giá</Badge>
          )
        }
      >
        <div className="scope-well flex flex-col gap-3.5 border-b border-border px-5 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-foreground sm:text-lg">
                Tỷ lệ phản hồi AI được đánh giá &ldquo;Hữu ích&rdquo;
              </h2>
              <p className="text-xs text-muted-foreground">
                Công thức: (Số lượt đánh giá &ldquo;Hữu ích&rdquo; / Tổng lượt đã đánh giá) × 100%
              </p>
            </div>
            <span className="rounded border border-border-bright bg-card px-2 py-1 font-mono text-xs font-semibold text-foreground tabular-nums">
              Mục tiêu: ≥ {targetThreshold}%
            </span>
          </div>

          <Progress
            value={hasRatings ? stats.accuracyRate : 0}
            segments={28}
            threshold={targetThreshold}
            label="Độ chính xác Trợ lý AI"
            indicatorClassName={
              !hasRatings ? 'bg-muted-foreground' : stats.meetsKpi ? 'bg-success' : 'bg-destructive'
            }
          />
        </div>

        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">ĐỘ CHÍNH XÁC AI</div>
            <div
              className={cn(
                'font-display text-3xl font-bold tabular-nums',
                !hasRatings
                  ? 'text-muted-foreground'
                  : stats.meetsKpi
                    ? 'text-success'
                    : 'text-destructive'
              )}
            >
              {hasRatings ? `${stats.accuracyRate}%` : 'N/A'}
            </div>
          </div>

          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">TỔNG LƯỢT HỎI-ĐÁP</div>
            <div className="font-display text-3xl font-bold text-foreground tabular-nums">
              {stats.totalInteractions}
            </div>
          </div>

          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">ĐÁNH GIÁ HỮU ÍCH</div>
            <div className="font-display text-3xl font-bold text-success tabular-nums">
              {stats.helpfulCount} / {stats.totalRated}
            </div>
          </div>

          <div className="flex flex-col gap-1 p-5">
            <div className="font-mono text-xs text-muted-foreground">CHƯA CHÍNH XÁC</div>
            <div className="font-display text-3xl font-bold text-destructive tabular-nums">
              {stats.inaccurateCount}
            </div>
          </div>
        </div>
      </TerminalPane>
    </div>
  );
}
