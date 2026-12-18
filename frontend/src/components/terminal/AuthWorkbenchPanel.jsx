import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Cpu, Lock, Sparkles } from 'lucide-react';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { SiliconMemoryCanvas } from '@/components/terminal/SiliconMemoryCanvas.jsx';
import { cn } from '@/lib/utils';

const HARDWARE_SPECS = [
  {
    code: '7 CHƯƠNG',
    icon: BookOpen,
    label: 'Lý thuyết C++ căn bản mạch lạc, có tô màu cú pháp',
  },
  {
    code: '5 MÔ PHỎNG',
    icon: Cpu,
    label: 'Chạy từng bước vòng lặp, mảng, đệ quy, sắp xếp, đồ thị',
  },
  {
    code: 'TRỢ LÝ AI',
    icon: Sparkles,
    label: 'Giải thích thắc mắc bám sát bài học và câu trắc nghiệm',
  },
];

export function AuthWorkbenchPanel({ children, paneTitle, heading, subtitle }) {
  const { pathname } = useLocation();
  const isLogin = pathname === '/login';

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 py-1 md:grid-cols-[minmax(0,1.18fr)_370px] lg:grid-cols-[minmax(0,1.25fr)_410px] md:items-start lg:gap-8 lg:py-3">
      {/* Left Stage: Monumental Typography + Live Interactive Silicon Memory Oscilloscope */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          <h1 className="font-display text-3xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-4xl lg:text-[2.7rem]">
            Học Lý thuyết Lập trình C++ Căn bản
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Học lý thuyết C++ trực quan: quan sát từng ô nhớ RAM, con trỏ, ngăn xếp đệ quy chạy từng bước và hỏi đáp Trợ lý AI ngay trong từng bài học.
          </p>
        </div>

        <SiliconMemoryCanvas />

        {/* Integrated Hardware Specification Rail (not a generic card grid) */}
        <div className="grid grid-cols-1 divide-y divide-border rounded-xl border border-border bg-surface-chassis sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {HARDWARE_SPECS.map((spec) => {
            const Icon = spec.icon;
            return (
              <div key={spec.code} className="flex flex-col items-start gap-1.5 px-3.5 py-2.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-border-bright bg-surface-recessed px-2 py-1 font-mono text-[11px] font-bold text-primary shrink-0"
                  translate="no"
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {spec.code}
                </span>
                <span className="text-xs font-medium leading-snug text-foreground">
                  {spec.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Stage: Auth Module */}
      <TerminalPane
        moduleCode="TÀI KHOẢN"
        title={paneTitle}
        icon={Lock}
      >
        {/* Physical 2-Position Mode Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-recessed p-1">
          <Link
            to="/login"
            className={cn(
              'flex min-h-9 items-center justify-center rounded-md font-display text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isLogin
                ? 'border border-primary/50 bg-card text-foreground keycap-surface'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Đăng nhập
          </Link>
          <Link
            to="/register"
            className={cn(
              'flex min-h-9 items-center justify-center rounded-md font-display text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              !isLogin
                ? 'border border-primary/50 bg-card text-foreground keycap-surface'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Đăng ký
          </Link>
        </div>

        <div className="mb-5 flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
            {heading}
          </h2>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        {children}
      </TerminalPane>
    </div>
  );
}
