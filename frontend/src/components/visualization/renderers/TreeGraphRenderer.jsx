export default function TreeGraphRenderer({ visualState = {} }) {
  const {
    nodes = [],
    edges = [],
    visitedIds = [],
    activeId = null,
    queueOrStack = [],
  } = visualState;

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div className="flex flex-col gap-3">
      <svg
        viewBox="0 0 360 225"
        className="w-full max-h-56 rounded-lg border border-border bg-[#060709]"
        role="img"
        aria-label="Sơ đồ mạch duyệt cây hoặc đồ thị"
      >
        {edges.map(([fromId, toId], idx) => {
          const from = nodeMap.get(fromId);
          const to = nodeMap.get(toId);
          if (!from || !to) return null;
          const bothTouched =
            (visitedIds.includes(fromId) || fromId === activeId) &&
            (visitedIds.includes(toId) || toId === activeId);
          return (
            <line
              key={idx}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={bothTouched ? '#00E5A0' : '#2D3443'}
              strokeWidth={bothTouched ? '2.2' : '1.8'}
            />
          );
        })}

        {nodes.map((node) => {
          const isActive = node.id === activeId;
          const isVisited = visitedIds.includes(node.id);
          const fill = isActive ? '#FF4D00' : isVisited ? '#0B241C' : '#151821';
          const textFill = isActive ? '#0B0C0E' : isVisited ? '#00E5A0' : '#F2EFE9';
          const stroke = isActive ? '#FF854D' : isVisited ? '#00E5A0' : '#3A4252';
          return (
            <g
              key={node.id}
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                transform: isActive ? 'scale(1.12)' : 'scale(1)',
                transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {isActive && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="24"
                  fill="none"
                  stroke="rgba(255, 77, 0, 0.38)"
                  strokeWidth="1.5"
                />
              )}
              <circle
                cx={node.x}
                cy={node.y}
                r="18.5"
                fill={fill}
                stroke={stroke}
                strokeWidth="2.2"
              />
              <text
                x={node.x}
                y={node.y + 5}
                textAnchor="middle"
                fontSize="13.5"
                fontWeight="700"
                fontFamily="JetBrains Mono, monospace"
                fill={textFill}
              >
                {node.label}
              </text>
            </g>
          );
        })}
      </svg>

      {queueOrStack.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-muted-foreground">NGĂN XẾP / HÀNG ĐỢI:</span>
          <div className="flex flex-wrap items-center gap-1.5 font-mono">
            {queueOrStack.map((item, idx) => (
              <span
                key={`${item}-${idx}`}
                className="rounded border border-accent-teal/40 bg-[#0a1d17] px-2 py-0.5 font-semibold text-accent-teal"
              >
                {item}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
