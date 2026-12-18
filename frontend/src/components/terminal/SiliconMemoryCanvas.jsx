import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, Cpu, Layers, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

const RAM_CELLS = [
  { idx: 0, addr: '0x7FF0', val: 12 },
  { idx: 1, addr: '0x7FF4', val: 28 },
  { idx: 2, addr: '0x7FF8', val: 42 },
  { idx: 3, addr: '0x7FFC', val: 64 },
  { idx: 4, addr: '0x8000', val: 19 },
  { idx: 5, addr: '0x8004', val: 85 },
  { idx: 6, addr: '0x8008', val: 37 },
  { idx: 7, addr: '0x800C', val: 96 },
];

const STACK_FRAMES = [
  { depth: 1, addr: '0xBFF0', fn: 'main()', arg: 'n = 4', ret: 'wait fact(4)' },
  { depth: 2, addr: '0xBFEC', fn: 'fact(4)', arg: '4 * fact(3)', ret: 'return 24' },
  { depth: 3, addr: '0xBFE8', fn: 'fact(3)', arg: '3 * fact(2)', ret: 'return 6' },
  { depth: 4, addr: '0xBFE4', fn: 'fact(2)', arg: '2 * fact(1)', ret: 'return 2' },
  { depth: 5, addr: '0xBFE0', fn: 'fact(1)', arg: 'base case', ret: 'return 1' },
];

const INITIAL_SORT = [48, 22, 76, 15, 91, 34, 63, 84];

const MODES = [
  { id: 'pointers', label: 'Con trỏ', icon: Cpu },
  { id: 'stack', label: 'Ngăn xếp đệ quy', icon: Layers },
  { id: 'sort', label: 'Sắp xếp', icon: Activity },
];

export function SiliconMemoryCanvas() {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState('pointers');
  const [activeCell, setActiveCell] = useState(2);
  const [isHoveringRam, setIsHoveringRam] = useState(false);
  const [stackDepth, setStackDepth] = useState(4);
  const [sortState, setSortState] = useState({
    arr: INITIAL_SORT,
    i: 0,
    j: 0,
    sortedFrom: INITIAL_SORT.length,
  });

  // Pointer auto-probe clock when idle
  useEffect(() => {
    if (prefersReducedMotion || mode !== 'pointers' || isHoveringRam) return undefined;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setActiveCell((prev) => (prev + 1) % RAM_CELLS.length);
    }, 2300);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, mode, isHoveringRam]);

  // Stack depth breathing clock
  useEffect(() => {
    if (prefersReducedMotion || mode !== 'stack') return undefined;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setStackDepth((prev) => (prev >= 5 ? 2 : prev + 1));
    }, 2000);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, mode]);

  // Bubble-step live signal sorter
  useEffect(() => {
    if (prefersReducedMotion || mode !== 'sort') return undefined;
    const timer = setInterval(() => {
      if (document.hidden) return;
      setSortState((prev) => {
        const nextArr = [...prev.arr];
        let { i, j, sortedFrom } = prev;

        if (sortedFrom <= 1) {
          return {
            arr: INITIAL_SORT,
            i: 0,
            j: 0,
            sortedFrom: INITIAL_SORT.length,
          };
        }

        if (nextArr[j] > nextArr[j + 1]) {
          const tmp = nextArr[j];
          nextArr[j] = nextArr[j + 1];
          nextArr[j + 1] = tmp;
        }

        const nextJ = j + 1;
        if (nextJ >= sortedFrom - 1) {
          return {
            arr: nextArr,
            i: i + 1,
            j: 0,
            sortedFrom: sortedFrom - 1,
          };
        }
        return {
          arr: nextArr,
          i,
          j: nextJ,
          sortedFrom,
        };
      });
    }, 750);
    return () => clearInterval(timer);
  }, [prefersReducedMotion, mode]);

  const handleShuffleSort = () => {
    const shuffled = [...INITIAL_SORT].sort(() => Math.random() - 0.5);
    setSortState({
      arr: shuffled,
      i: 0,
      j: 0,
      sortedFrom: shuffled.length,
    });
  };

  const targetRam = RAM_CELLS[activeCell] || RAM_CELLS[0];
  // Calculate SVG coordinate for pointer arc into 4-col x 2-row grid
  const col = activeCell % 4;
  const row = Math.floor(activeCell / 4);
  const targetX = 52 + col * 92;
  const targetY = row === 0 ? 74 : 138;

  return (
    <div className="p-px bg-border-bright chamfer-shell">
      <div className="flex flex-col bg-card chamfer-inner overflow-hidden">
        {/* Hardware Oscilloscope Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#0d1016] px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span
              className="size-2 rounded-[2px] bg-accent-teal shadow-[0_1px_6px_rgba(0,229,160,0.65)]"
              aria-hidden="true"
            />
            <span className="rounded-[3px] border border-border-bright bg-surface-recessed px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
              MÔ PHỎNG
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              MINH HỌA BỘ NHỚ C++ TƯƠNG TÁC
            </span>
          </div>

          {/* 3-Way Tactile Mode Switch */}
          <div
            role="tablist"
            aria-label="Chế độ minh họa bộ nhớ C++"
            className="flex items-center gap-1 rounded-md border border-border bg-surface-recessed p-0.5"
          >
            {MODES.map((m) => {
              const Icon = m.icon;
              const isSelected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setMode(m.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className="size-3" aria-hidden="true" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Calibrated Oscilloscope Viewport */}
        <div className="scope-well relative p-4 sm:p-5">
          {mode === 'pointers' && (
            <div
              className="flex flex-col gap-3.5"
              onMouseEnter={() => setIsHoveringRam(true)}
              onMouseLeave={() => setIsHoveringRam(false)}
            >
              {/* SVG Pointer Signal Bus */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="inline-flex items-center gap-2 rounded-md border border-primary/50 bg-[#15100d] px-2.5 py-1 font-mono">
                  <span className="text-muted-foreground">int*</span>
                  <span className="font-bold text-primary">ptr</span>
                  <span className="text-muted-foreground">=</span>
                  <span className="font-semibold text-accent-teal">{targetRam.addr}</span>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  Chạm vào ô nhớ bất kỳ để gán địa chỉ con trỏ
                </span>
              </div>

              <div className="relative">
                <svg
                  viewBox="0 0 380 42"
                  className="hidden sm:block w-full h-10 overflow-visible"
                  aria-hidden="true"
                >
                  <path
                    d={`M 48 4 C 48 26, ${targetX} 12, ${targetX} 38`}
                    fill="none"
                    stroke="rgba(255, 77, 0, 0.24)"
                    strokeWidth="3"
                  />
                  <path
                    d={`M 48 4 C 48 26, ${targetX} 12, ${targetX} 38`}
                    fill="none"
                    stroke="#FF4D00"
                    strokeWidth="1.75"
                    strokeDasharray="6 8"
                    className="animate-signal-flow"
                  />
                  <circle cx="48" cy="4" r="3.5" fill="#FF4D00" />
                  <circle cx={targetX} cy="38" r="4" fill="#00E5A0" />
                </svg>

                {/* 8 Contiguous C++ int RAM Cells (4 bytes each) */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {RAM_CELLS.map((cell) => {
                    const isTargeted = cell.idx === activeCell;
                    return (
                      <button
                        key={cell.addr}
                        type="button"
                        onClick={() => setActiveCell(cell.idx)}
                        onMouseEnter={() => setActiveCell(cell.idx)}
                        className={cn(
                          'group relative flex flex-col items-start justify-between rounded-lg border p-2.5 text-left font-mono transition-[border-color,background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                          isTargeted
                            ? 'border-primary bg-[#1c1410] -translate-y-0.5'
                            : 'border-border bg-[#0d1016]/90 hover:border-border-bright'
                        )}
                      >
                        <div className="flex w-full items-center justify-between text-[10px]">
                          <span
                            className={cn(
                              isTargeted ? 'text-accent-teal font-semibold' : 'text-muted-foreground'
                            )}
                          >
                            {cell.addr}
                          </span>
                          <span
                            className={cn(
                              'size-1.5 rounded-[1.5px]',
                              isTargeted ? 'bg-primary' : 'bg-border-bright'
                            )}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="mt-1.5 flex w-full items-baseline justify-between">
                          <span className="text-[11px] text-muted-foreground">
                            arr[{cell.idx}]
                          </span>
                          <span
                            className={cn(
                              'text-base font-bold tabular-nums',
                              isTargeted ? 'text-foreground' : 'text-foreground/80'
                            )}
                          >
                            {cell.val}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {mode === 'stack' && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono text-muted-foreground">
                   Đệ quy <strong className="text-foreground">fact(n)</strong> — Chọn số tầng ngăn xếp:
                </span>
                <div className="flex items-center gap-1 font-mono">
                  {[2, 3, 4, 5].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setStackDepth(d)}
                      className={cn(
                        'rounded px-2 py-0.5 text-[11px] font-semibold border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        stackDepth === d
                          ? 'border-primary bg-primary/20 text-foreground'
                          : 'border-border bg-card text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {d} tầng
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col-reverse gap-1.5">
                {STACK_FRAMES.slice(0, stackDepth).map((frame, i, visible) => {
                  const isTop = i === visible.length - 1;
                  return (
                    <motion.div
                      key={frame.addr}
                      layout
                      initial={prefersReducedMotion ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.18 }}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono text-xs',
                        isTop
                          ? 'border-accent-teal bg-[#0b1c18] text-foreground'
                          : 'border-border bg-[#0d1016] text-muted-foreground'
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] text-muted-foreground">{frame.addr}</span>
                        <span className={cn('font-bold', isTop ? 'text-accent-teal' : 'text-foreground')}>
                          {frame.fn}
                        </span>
                        <span className="hidden sm:inline text-[11px] text-muted-foreground">
                          ({frame.arg})
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {isTop && (
                          <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                            ĐỈNH
                          </span>
                        )}
                        <span className="text-[11px] text-accent-copper">{frame.ret}</span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'sort' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 font-mono text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-primary">
                    <span className="size-2 rounded-[2px] bg-primary" aria-hidden="true" />
                    SO SÁNH [{sortState.j}, {sortState.j + 1}]
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-accent-teal">
                    <span className="size-2 rounded-[2px] bg-accent-teal" aria-hidden="true" />
                    CỐ ĐỊNH
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleShuffleSort}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border-bright bg-card px-2.5 py-1 font-mono text-[11px] font-medium text-foreground hover:border-primary/60 cursor-pointer keycap-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <RefreshCw className="size-3 text-primary" aria-hidden="true" />
                  Trộn mảng
                </button>
              </div>

              <div className="grid grid-cols-8 items-end gap-2 h-32 pt-3 px-1">
                {sortState.arr.map((val, idx) => {
                  const isSorted = idx >= sortState.sortedFrom;
                  const isComparing =
                    !isSorted && (idx === sortState.j || idx === sortState.j + 1);
                  const heightPct = Math.max(20, Math.round((val / 96) * 100));

                  return (
                    <motion.div
                      key={idx}
                      layout
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      className="flex h-full flex-col items-center justify-end gap-1.5"
                    >
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={cn(
                          'w-full rounded-t-[4px] border transition-colors duration-150',
                          isSorted
                            ? 'border-accent-teal bg-accent-teal/30'
                            : isComparing
                              ? 'border-primary bg-primary/45'
                              : 'border-border-bright bg-[#1b202b]'
                        )}
                      />
                      <span
                        className={cn(
                          'font-mono text-xs font-bold tabular-nums',
                          isComparing
                            ? 'text-primary'
                            : isSorted
                              ? 'text-accent-teal'
                              : 'text-foreground'
                        )}
                      >
                        {val}
                      </span>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Synchronized Live C++17 Register Strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[#0a0c10] px-4 py-2.5 font-mono text-xs"
          translate="no"
        >
          {mode === 'pointers' && (
            <code className="text-foreground">
              <span className="text-primary">int*</span> ptr = &amp;arr[{targetRam.idx}];{' '}
              <span className="text-muted-foreground">// *ptr == </span>
              <span className="font-bold text-accent-teal">{targetRam.val}</span>
              <span className="text-muted-foreground"> tại {targetRam.addr}</span>
            </code>
          )}
          {mode === 'stack' && (
            <code className="text-foreground">
              <span className="text-primary">if</span> (n &lt;= 1){' '}
              <span className="text-accent-teal">return 1</span>;{' '}
              <span className="text-muted-foreground">
                // SP = {STACK_FRAMES[stackDepth - 1]?.addr}
              </span>
            </code>
          )}
          {mode === 'sort' && (
            <code className="text-foreground">
              <span className="text-primary">if</span> (a[{sortState.j}] &gt; a[
              {sortState.j + 1}]) <span className="text-accent-teal">std::swap</span>(a[
              {sortState.j}], a[{sortState.j + 1}]);
            </code>
          )}
          <span className="text-[10px] font-semibold text-muted-foreground">STD::C++17</span>
        </div>
      </div>
    </div>
  );
}
