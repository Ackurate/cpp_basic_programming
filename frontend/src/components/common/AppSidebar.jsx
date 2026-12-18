import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  FileCode2,
  FolderKanban,
  HelpCircle,
  LayoutDashboard,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import api from '@/services/api.js';
import { useAuth } from '@/context/AuthContext.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet.jsx';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip.jsx';
import { cn } from '@/lib/utils';

export const PROGRESS_UPDATED_EVENT = 'cpp-progress-updated';

function getRegisterBusPath(pathname) {
  if (pathname === '/') return 'Trang chủ';
  if (pathname === '/login') return 'Đăng nhập';
  if (pathname === '/register') return 'Đăng ký';
  if (pathname === '/dashboard') return 'Bảng điều khiển';
  if (pathname === '/chapters') return 'Giáo trình';
  if (pathname === '/ai-tutor') return 'Gia sư AI';
  if (pathname.startsWith('/lessons/')) {
    return `Bài học #${pathname.split('/')[2] || ''}`;
  }
  if (pathname.startsWith('/quiz/results/')) {
    return `Kết quả #${pathname.split('/')[3] || ''}`;
  }
  if (pathname.startsWith('/quiz/')) {
    return `Kiểm tra Chương ${pathname.split('/')[2] || ''}`;
  }
  if (pathname === '/admin') return 'Quản trị / Tổng quan';
  if (pathname.startsWith('/admin/chapters')) return 'Quản trị / Chương học';
  if (pathname.startsWith('/admin/lessons')) return 'Quản trị / Bài học';
  if (pathname.startsWith('/admin/questions')) return 'Quản trị / Câu hỏi';
  if (pathname.startsWith('/admin/audit-logs')) return 'Quản trị / Nhật ký hoạt động';
  return 'C++ Silicon Lab';
}

export function SiliconDieLogo() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M10 2V6M16 2V6M22 2V6M10 26V30M16 26V30M22 26V30M2 10H6M2 16H6M2 22H6M26 10H30M26 16H30M26 22H30"
        stroke="#FF4D00"
        strokeWidth="1.8"
        strokeLinecap="square"
      />
      <polygon
        points="6,6 22,6 26,10 26,26 6,26"
        fill="#111318"
        stroke="#384050"
        strokeWidth="1.5"
      />
      <rect
        x="10.5"
        y="10.5"
        width="11"
        height="11"
        fill="#07080A"
        stroke="#00E5A0"
        strokeWidth="1.3"
      />
      <rect x="13.5" y="13.5" width="5" height="5" fill="#FF4D00" />
    </svg>
  );
}

function getNavGroups(user) {
  if (!user) return [];

  if (user.role === 'admin') {
    return [
      {
        label: 'QUẢN TRỊ',
        items: [
          { to: '/admin', label: 'Tổng quan', icon: ShieldCheck, end: true },
          { to: '/admin/chapters', label: 'Chương học', icon: FolderKanban },
          { to: '/admin/lessons', label: 'Bài học', icon: FileCode2 },
          { to: '/admin/questions', label: 'Câu hỏi', icon: HelpCircle },
          { to: '/admin/audit-logs', label: 'Nhật ký hoạt động', icon: ScrollText },
        ],
      },
    ];
  }

  return [
    {
      label: 'HỌC TẬP',
      items: [
        { to: '/dashboard', label: 'Bảng điều khiển', icon: LayoutDashboard },
        {
          to: '/chapters',
          label: 'Giáo trình C++',
          icon: BookOpen,
          matchPaths: ['/chapters', '/lessons', '/quiz'],
        },
        { to: '/ai-tutor', label: 'Gia sư AI', icon: Bot },
      ],
    },
  ];
}

/**
 * Minimal header for public HomePage (guests) and Auth pages (/login, /register).
 * Never renders a sidebar toggle or duplicate auth controls on login/register.
 */
export function PublicTopBar({ isAuthPage = false }) {
  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-[#0b0c0e]/95 px-3 backdrop-blur-md sm:px-6">
      <Tooltip>
        <TooltipTrigger asChild>
          <Link
            to="/"
            aria-label="C++ Silicon Lab — Về trang chủ"
            className="flex shrink-0 items-center gap-2.5 rounded-lg px-1.5 py-1 text-foreground whitespace-nowrap transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SiliconDieLogo />
            <span
              className="font-display text-sm font-bold tracking-tight sm:text-[15px]"
              translate="no"
            >
              C++ SILICON LAB
            </span>
          </Link>
        </TooltipTrigger>
        <TooltipContent side="bottom">Về trang chủ</TooltipContent>
      </Tooltip>

      {!isAuthPage && (
        <div className="flex shrink-0 items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">
              <LogIn data-icon="inline-start" aria-hidden="true" />
              <span>Đăng nhập</span>
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/register">
              <UserPlus data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng ký</span>
            </Link>
          </Button>
        </div>
      )}
    </header>
  );
}

/**
 * Slim top bar inside the main column for authenticated sidebar shell.
 * When desktop sidebar is collapsed, displays ONLY the icon-only logo + expand button.
 * Never duplicates user profile or Logout (those live strictly in the sidebar footer).
 */
export function AppTopBar({ desktopOpen, onToggleDesktop, onToggleMobile }) {
  const { pathname } = useLocation();
  const routeBusLabel = getRegisterBusPath(pathname);

  return (
    <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-border bg-[#0b0c0e]/95 px-3 backdrop-blur-md sm:px-5">
      <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
        {/* Desktop collapsed state: icon-only Logo + expand toggle */}
        {!desktopOpen && (
          <div className="hidden items-center gap-1.5 md:flex">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/"
                  aria-label="C++ Silicon Lab — Về trang chủ"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <SiliconDieLogo />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">Về trang chủ</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onToggleDesktop}
                  aria-expanded={false}
                  aria-controls="app-sidebar"
                  aria-label="Mở rộng thanh bên"
                  className="size-9 shrink-0"
                >
                  <PanelLeftOpen aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Mở rộng thanh bên (Ctrl+B)</TooltipContent>
            </Tooltip>

            <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          </div>
        )}

        {/* Mobile: icon-only Logo + drawer trigger */}
        <div className="flex items-center gap-1.5 md:hidden">
          <Link
            to="/"
            aria-label="C++ Silicon Lab — Về trang chủ"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SiliconDieLogo />
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleMobile}
            aria-label="Mở menu điều hướng"
            className="size-9 shrink-0"
          >
            <PanelLeftOpen aria-hidden="true" />
          </Button>
          <span className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />
        </div>

        <span
          className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-border bg-surface-recessed px-2.5 py-1 font-mono text-[11px] text-muted-foreground"
          translate="no"
        >
          <span className="size-1.5 shrink-0 rounded-full bg-accent-teal" aria-hidden="true" />
          <span className="truncate">{routeBusLabel}</span>
        </span>
      </div>
    </header>
  );
}

function SidebarBody({ user, progress, onNavigate, onLogout }) {
  const { pathname } = useLocation();
  const groups = getNavGroups(user);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4 overflow-y-auto px-3 py-4">
      <nav aria-label="Điều hướng chính" className="flex flex-col gap-5">
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-1.5">
            <div className="px-2.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground">
              {group.label}
            </div>
            <ul className="flex flex-col gap-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.matchPaths
                  ? item.matchPaths.some((prefix) => pathname.startsWith(prefix))
                  : item.end
                    ? pathname === item.to
                    : pathname.startsWith(item.to);

                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.end}
                      onClick={onNavigate}
                      className={cn(
                        'group relative flex min-h-10 items-center gap-2.5 rounded-lg border px-3 py-2 font-display text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        isActive
                          ? 'border-primary/50 bg-card text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                          : 'border-transparent text-muted-foreground hover:border-border hover:bg-card/60 hover:text-foreground'
                      )}
                    >
                      <span
                        className={cn(
                          'size-1.5 shrink-0 rounded-[1.5px] transition-colors',
                          isActive
                            ? 'bg-primary'
                            : 'bg-border-bright group-hover:bg-muted-foreground'
                        )}
                        aria-hidden="true"
                      />
                      <Icon
                        className={cn(
                          'size-4 shrink-0 transition-colors',
                          isActive
                            ? 'text-primary'
                            : 'text-muted-foreground group-hover:text-foreground'
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          {user.role === 'student' && progress && (
            <div className="rounded-xl border border-border bg-surface-recessed p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-muted-foreground">
                <span>TIẾN ĐỘ LÝ THUYẾT</span>
                <span className="font-semibold text-accent-teal tabular-nums">
                  {Math.round(progress.completionRate)}%
                </span>
              </div>
              <Progress
                value={progress.completionRate}
                segments={16}
                className="h-2.5"
                label="Tiến độ hoàn thành bài học"
              />
              <div className="mt-1.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                {progress.completedLessons} / {progress.totalLessons} bài hoàn thành
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">
                {user.full_name}
              </div>
              <div className="truncate font-mono text-[10px] text-muted-foreground">
                {user.email}
              </div>
            </div>
            <Badge variant={user.role === 'admin' ? 'default' : 'teal'}>
              {user.role === 'admin' ? 'Admin' : 'SV'}
            </Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onLogout}
            className="w-full"
          >
            <LogOut data-icon="inline-start" aria-hidden="true" />
            Đăng xuất
          </Button>
        </div>
      )}
    </div>
  );
}

export function AppSidebar({
  desktopOpen,
  onToggleDesktop,
  mobileOpen,
  onMobileOpenChange,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [progress, setProgress] = useState(null);

  useEffect(() => {
    if (!user || user.role !== 'student') {
      setProgress(null);
      return undefined;
    }

    let cancelled = false;
    const fetchProgress = () => {
      api
        .get('/dashboard')
        .then((res) => {
          if (!cancelled && res.data?.progress) {
            setProgress(res.data.progress);
          }
        })
        .catch(() => {
          // Non-blocking sidebar telemetry
        });
    };

    fetchProgress();

    const handleProgressUpdated = (evt) => {
      if (evt?.detail && typeof evt.detail.completionRate === 'number') {
        setProgress(evt.detail);
      } else {
        fetchProgress();
      }
    };

    window.addEventListener(PROGRESS_UPDATED_EVENT, handleProgressUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PROGRESS_UPDATED_EVENT, handleProgressUpdated);
    };
  }, [user, pathname]);

  const handleLogout = async () => {
    onMobileOpenChange(false);
    await logout();
    navigate('/login');
  };

  return (
    <>
      {/* Full-height Desktop Integrated Collapsible Sidebar */}
      <aside
        id="app-sidebar"
        aria-label="Thanh điều hướng bên trái"
        data-state={desktopOpen ? 'open' : 'closed'}
        className={cn(
          'hidden shrink-0 border-border bg-[#0d0f14] transition-[width,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none md:sticky md:top-0 md:flex md:h-dvh md:flex-col',
          desktopOpen
            ? 'w-64 border-r opacity-100'
            : 'pointer-events-none w-0 overflow-hidden border-r-0 opacity-0'
        )}
      >
        <div className="flex h-full w-64 flex-col">
          {/* Integrated Brand Header + Collapse Control */}
          <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/"
                  aria-label="C++ Silicon Lab — Về trang chủ"
                  className="flex min-w-0 items-center gap-2.5 rounded-lg px-1 py-1 text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <SiliconDieLogo />
                  <span
                    className="truncate font-display text-sm font-bold tracking-tight"
                    translate="no"
                  >
                    C++ SILICON LAB
                  </span>
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">Về trang chủ</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={onToggleDesktop}
                  aria-expanded={desktopOpen}
                  aria-controls="app-sidebar"
                  aria-label="Thu gọn thanh bên"
                  className="size-8 shrink-0"
                >
                  <PanelLeftClose aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Thu gọn thanh bên (Ctrl+B)</TooltipContent>
            </Tooltip>
          </div>

          <SidebarBody
            user={user}
            progress={progress}
            onNavigate={() => {}}
            onLogout={handleLogout}
          />
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <Sheet open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <SheetContent side="left" className="w-[min(86vw,290px)] bg-[#0d0f14] p-0">
          <SheetHeader className="px-4 py-3">
            <SheetTitle>
              <Link
                to="/"
                onClick={() => onMobileOpenChange(false)}
                className="inline-flex items-center gap-2 font-display text-sm font-bold text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
              >
                <SiliconDieLogo />
                <span translate="no">C++ SILICON LAB</span>
              </Link>
            </SheetTitle>
            <SheetDescription className="sr-only">
              Menu điều hướng hệ thống học tập
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <SidebarBody
              user={user}
              progress={progress}
              onNavigate={() => onMobileOpenChange(false)}
              onLogout={handleLogout}
            />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
