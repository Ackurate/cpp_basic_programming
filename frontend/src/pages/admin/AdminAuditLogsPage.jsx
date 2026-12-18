import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  RefreshCw,
  RotateCcw,
  ScrollText,
  Search,
  ShieldAlert,
  Users,
} from 'lucide-react';
import api from '@/services/api.js';
import { formatDateTimeVi } from '@/lib/utils';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx';
import { Empty } from '@/components/ui/empty.jsx';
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

const ALL_SENTINEL = '__all__';

const CATEGORY_META = {
  auth: { label: 'Xác thực', variant: 'default' },
  learning: { label: 'Học tập', variant: 'teal' },
  quiz: { label: 'Kiểm tra', variant: 'warning' },
  ai: { label: 'Gia sư AI', variant: 'success' },
  admin: { label: 'Quản trị', variant: 'destructive' },
  system: { label: 'Hệ thống', variant: 'secondary' },
};

const ROLE_META = {
  admin: { label: 'Quản trị', variant: 'default' },
  student: { label: 'Học viên', variant: 'teal' },
  guest: { label: 'Khách', variant: 'outline' },
  system: { label: 'Hệ thống', variant: 'secondary' },
};

const INITIAL_FILTERS = {
  search: '',
  category: '',
  actorRole: '',
  action: '',
  dateFrom: '',
  dateTo: '',
  limit: 25,
};

export default function AdminAuditLogsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [searchDraft, setSearchDraft] = useState('');
  const [page, setPage] = useState(1);

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalLogs: 0,
    last24hCount: 0,
    activeUsers24h: 0,
    adminActionsCount: 0,
    failedAuthCount: 0,
  });
  const [availableActions, setAvailableActions] = useState([]);
  const [selectedLog, setSelectedLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        limit: filters.limit,
        ...(filters.search ? { search: filters.search } : {}),
        ...(filters.category ? { category: filters.category } : {}),
        ...(filters.actorRole ? { actorRole: filters.actorRole } : {}),
        ...(filters.action ? { action: filters.action } : {}),
        ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
        ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
      };
      const res = await api.get('/admin/audit-logs', { params });
      setLogs(res.data.logs || []);
      setPagination(res.data.pagination || { page: 1, limit: filters.limit, total: 0, totalPages: 1 });
      if (res.data.summary) setSummary(res.data.summary);
      setAvailableActions(res.data.availableActions || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể tải nhật ký hoạt động hệ thống.');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setFilters((prev) => ({ ...prev, search: searchDraft.trim() }));
  };

  const handleFilterChange = (key, value) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setSearchDraft('');
    setPage(1);
    setFilters(INITIAL_FILTERS);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Nhật ký hoạt động hệ thống (Audit Log)
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Ghi nhận bất biến toàn bộ hoạt động xác thực, học tập, kiểm tra, Gia sư AI và thao tác quản trị
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="destructive" className="min-h-9 font-mono">
            <Lock aria-hidden="true" />
            CHỈ XEM • KHÔNG THỂ XÓA
          </Badge>
          <Button type="button" variant="outline" size="sm" onClick={loadLogs} disabled={loading}>
            <RefreshCw
              data-icon="inline-start"
              className={loading ? 'animate-spin' : undefined}
              aria-hidden="true"
            />
            Làm mới
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Summary Telemetry */}
      <TerminalPane
        moduleCode="THỐNG KÊ"
        title="Tổng quan nhật ký kiểm toán"
        icon={Activity}
        accent="teal"
        bodyClassName="p-0"
      >
        <div className="grid grid-cols-2 divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="flex flex-col gap-1 border-r border-border p-4 sm:border-r-0 sm:p-5">
            <span className="font-mono text-[11px] text-muted-foreground">TỔNG BẢN GHI</span>
            <span className="font-display text-2xl font-bold text-foreground tabular-nums sm:text-3xl">
              {summary.totalLogs}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-4 sm:p-5">
            <span className="font-mono text-[11px] text-muted-foreground">HOẠT ĐỘNG 24H QUA</span>
            <span className="font-display text-2xl font-bold text-accent-teal tabular-nums sm:text-3xl">
              {summary.last24hCount}
            </span>
          </div>
          <div className="flex flex-col gap-1 border-r border-border p-4 sm:border-r-0 sm:p-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <Users className="size-3.5" aria-hidden="true" />
              TÀI KHOẢN 24H
            </span>
            <span className="font-display text-2xl font-bold text-primary tabular-nums sm:text-3xl">
              {summary.activeUsers24h}
            </span>
          </div>
          <div className="flex flex-col gap-1 p-4 sm:p-5">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <ShieldAlert className="size-3.5" aria-hidden="true" />
              QUẢN TRỊ / LỖI ĐĂNG NHẬP
            </span>
            <span className="font-display text-2xl font-bold text-foreground tabular-nums sm:text-3xl">
              {summary.adminActionsCount}{' '}
              <span className="text-base font-medium text-destructive">
                / {summary.failedAuthCount}
              </span>
            </span>
          </div>
        </div>
      </TerminalPane>

      {/* Filters */}
      <TerminalPane moduleCode="BỘ LỌC" title="Tìm kiếm & lọc nhật ký" icon={Search}>
        <form onSubmit={handleSearchSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field className="md:col-span-2">
                <FieldLabel htmlFor="audit-search">Từ khóa tìm kiếm</FieldLabel>
                <Input
                  id="audit-search"
                  value={searchDraft}
                  onChange={(e) => setSearchDraft(e.target.value)}
                  placeholder="Tên, email, mô tả, endpoint, IP, hành động…"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="audit-category">Phân loại</FieldLabel>
                <Select
                  value={filters.category || ALL_SENTINEL}
                  onValueChange={(val) =>
                    handleFilterChange('category', val === ALL_SENTINEL ? '' : val)
                  }
                >
                  <SelectTrigger id="audit-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_SENTINEL}>Tất cả phân loại</SelectItem>
                      <SelectItem value="auth">Xác thực (Auth)</SelectItem>
                      <SelectItem value="learning">Học tập (Learning)</SelectItem>
                      <SelectItem value="quiz">Kiểm tra (Quiz)</SelectItem>
                      <SelectItem value="ai">Gia sư AI (AI)</SelectItem>
                      <SelectItem value="admin">Quản trị (Admin)</SelectItem>
                      <SelectItem value="system">Hệ thống (System)</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="audit-role">Vai trò</FieldLabel>
                <Select
                  value={filters.actorRole || ALL_SENTINEL}
                  onValueChange={(val) =>
                    handleFilterChange('actorRole', val === ALL_SENTINEL ? '' : val)
                  }
                >
                  <SelectTrigger id="audit-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_SENTINEL}>Tất cả vai trò</SelectItem>
                      <SelectItem value="student">Học viên</SelectItem>
                      <SelectItem value="admin">Quản trị viên</SelectItem>
                      <SelectItem value="guest">Khách</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <Field>
                <FieldLabel htmlFor="audit-action">Loại hành động</FieldLabel>
                <Select
                  value={filters.action || ALL_SENTINEL}
                  onValueChange={(val) =>
                    handleFilterChange('action', val === ALL_SENTINEL ? '' : val)
                  }
                >
                  <SelectTrigger id="audit-action">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={ALL_SENTINEL}>Tất cả hành động</SelectItem>
                      {availableActions.map((act) => (
                        <SelectItem key={act} value={act}>
                          {act}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="audit-date-from">Từ ngày</FieldLabel>
                <Input
                  id="audit-date-from"
                  type="date"
                  value={filters.dateFrom}
                  onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="audit-date-to">Đến ngày</FieldLabel>
                <Input
                  id="audit-date-to"
                  type="date"
                  value={filters.dateTo}
                  onChange={(e) => handleFilterChange('dateTo', e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="audit-limit">Số dòng / trang</FieldLabel>
                <Select
                  value={String(filters.limit)}
                  onValueChange={(val) => handleFilterChange('limit', Number(val))}
                >
                  <SelectTrigger id="audit-limit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="25">25 dòng</SelectItem>
                      <SelectItem value="50">50 dòng</SelectItem>
                      <SelectItem value="100">100 dòng</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FieldGroup>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="submit" size="sm">
              <Search data-icon="inline-start" aria-hidden="true" />
              Tìm kiếm
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleResetFilters}>
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
              Đặt lại bộ lọc
            </Button>
          </div>
        </form>
      </TerminalPane>

      {/* Immutable Audit Log Table */}
      <TerminalPane
        moduleCode="AUDIT LOG"
        title="Danh sách bản ghi (Chỉ đọc)"
        icon={ScrollText}
        bodyClassName={logs.length === 0 && !loading ? 'p-5' : 'p-0'}
        status={
          <Badge variant="outline" className="tabular-nums">
            {pagination.total} bản ghi
          </Badge>
        }
      >
        {loading ? (
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : logs.length === 0 ? (
          <Empty
            icon={ScrollText}
            title="Chưa có bản ghi phù hợp"
            description="Thử thay đổi bộ lọc tìm kiếm hoặc thực hiện một thao tác trên hệ thống để tạo bản ghi mới."
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-recessed text-left font-mono text-xs text-muted-foreground">
                    <th className="px-3 py-2.5 font-medium">Thời gian</th>
                    <th className="px-3 py-2.5 font-medium">Người thực hiện</th>
                    <th className="px-3 py-2.5 font-medium">Phân loại</th>
                    <th className="px-3 py-2.5 font-medium">Hành động</th>
                    <th className="px-3 py-2.5 font-medium">Mô tả</th>
                    <th className="px-3 py-2.5 font-medium">HTTP</th>
                    <th className="px-3 py-2.5 text-right font-medium">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log) => {
                    const cat = CATEGORY_META[log.category] || {
                      label: log.category,
                      variant: 'outline',
                    };
                    const role = ROLE_META[log.actor_role] || {
                      label: log.actor_role,
                      variant: 'outline',
                    };
                    return (
                      <tr key={log.id} className="transition-colors hover:bg-accent/40">
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs text-muted-foreground tabular-nums">
                          {formatDateTimeVi(log.created_at)}
                        </td>
                        <td className="max-w-44 px-3 py-2.5">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-foreground">
                                {log.actor_name || log.actor_email || 'Khách'}
                              </span>
                              <Badge variant={role.variant}>{role.label}</Badge>
                            </div>
                            {log.actor_email && (
                              <span className="truncate font-mono text-[11px] text-muted-foreground">
                                {log.actor_email}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <Badge variant={cat.variant}>{cat.label}</Badge>
                        </td>
                        <td className="max-w-40 break-all px-3 py-2.5 font-mono text-[11px] text-foreground">
                          {log.action}
                        </td>
                        <td className="max-w-xs px-3 py-2.5 text-xs text-muted-foreground">
                          <div className="line-clamp-2">{log.summary}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">
                          {log.status_code ? (
                            <Badge
                              variant={
                                log.status_code >= 400
                                  ? 'destructive'
                                  : log.status_code >= 300
                                    ? 'warning'
                                    : 'outline'
                              }
                            >
                              {log.http_method || ''} {log.status_code}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedLog(log)}
                          >
                            <Eye data-icon="inline-start" aria-hidden="true" />
                            Xem
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="divide-y divide-border lg:hidden">
              {logs.map((log) => {
                const cat = CATEGORY_META[log.category] || {
                  label: log.category,
                  variant: 'outline',
                };
                const role = ROLE_META[log.actor_role] || {
                  label: log.actor_role,
                  variant: 'outline',
                };
                return (
                  <li key={log.id} className="flex flex-col gap-2.5 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={cat.variant}>{cat.label}</Badge>
                        <Badge variant={role.variant}>{role.label}</Badge>
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {formatDateTimeVi(log.created_at)}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-foreground">{log.summary}</div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
                      <span className="truncate">
                        {log.actor_name || log.actor_email || 'Khách'} • {log.action}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setSelectedLog(log)}
                      >
                        <Eye data-icon="inline-start" aria-hidden="true" />
                        Chi tiết
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Pagination Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-recessed px-4 py-3 font-mono text-xs">
              <span className="text-muted-foreground tabular-nums">
                Trang <strong className="text-foreground">{pagination.page}</strong> /{' '}
                {pagination.totalPages} • Tổng {pagination.total} bản ghi
              </span>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft data-icon="inline-start" aria-hidden="true" />
                  Trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                >
                  Sau
                  <ChevronRight data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </div>
          </>
        )}
      </TerminalPane>

      {/* Read-only Detail Dialog */}
      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="size-4 text-primary" aria-hidden="true" />
              Chi tiết bản ghi Audit Log #{selectedLog?.id}
            </DialogTitle>
            <DialogDescription>
              Dữ liệu chỉ đọc — được bảo vệ bất biến ở tầng API và MariaDB trigger.
            </DialogDescription>
          </DialogHeader>

          {selectedLog && (
            <div className="flex max-h-[68dvh] flex-col gap-4 overflow-y-auto pr-1 text-sm">
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-recessed p-4 sm:grid-cols-2">
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">THỜI GIAN</div>
                  <div className="font-mono text-xs text-foreground tabular-nums">
                    {formatDateTimeVi(selectedLog.created_at)}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">HÀNH ĐỘNG</div>
                  <div className="font-mono text-xs font-semibold text-primary">
                    {selectedLog.action}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">NGƯỜI THỰC HIỆN</div>
                  <div className="text-xs text-foreground">
                    {selectedLog.actor_name || 'Khách'} ({selectedLog.actor_email || '—'})
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">VAI TRÒ</div>
                  <div className="mt-0.5">
                    <Badge variant={(ROLE_META[selectedLog.actor_role] || ROLE_META.guest).variant}>
                      {(ROLE_META[selectedLog.actor_role] || ROLE_META.guest).label}
                    </Badge>
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">ENDPOINT</div>
                  <div className="font-mono text-xs text-foreground break-all">
                    {selectedLog.http_method || '—'} {selectedLog.endpoint || '—'} ({selectedLog.status_code || '—'})
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">ĐỊA CHỈ IP</div>
                  <div className="font-mono text-xs text-foreground">
                    {selectedLog.ip_address || '—'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground">ĐỐI TƯỢNG</div>
                  <div className="font-mono text-xs text-foreground">
                    {selectedLog.target_type || '—'} {selectedLog.target_id ? `#${selectedLog.target_id}` : ''}
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <div className="font-mono text-[10px] text-muted-foreground">USER AGENT</div>
                  <div className="font-mono text-[11px] text-muted-foreground break-all">
                    {selectedLog.user_agent || '—'}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="font-mono text-[10px] text-muted-foreground">MÔ TẢ</div>
                <p className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-foreground">
                  {selectedLog.summary}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="font-mono text-[10px] text-muted-foreground">
                  DỮ LIỆU CHI TIẾT (JSON)
                </div>
                <pre className="overflow-x-auto rounded-lg border border-border bg-surface-recessed p-3 font-mono text-[11px] leading-relaxed text-accent-teal">
                  {selectedLog.details
                    ? JSON.stringify(selectedLog.details, null, 2)
                    : '{}'}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
