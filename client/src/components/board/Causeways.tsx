import type { BoardState } from '@catanible/shared';

export function Causeways({ edges }: { edges: BoardState['edges'] }) {
  return (
    <g pointerEvents="none" aria-hidden="true">
      {Object.values(edges).filter((edge) => edge.isCauseway).map(({ id, x1, x2, y1, y2 }) => (
        <g key={id} data-causeway={id} strokeLinecap="round">
          <line {...{ x1, y1, x2, y2 }} stroke="#154358" strokeWidth="24" />
          <line {...{ x1, y1, x2, y2 }} stroke="#c2ac7d" strokeWidth="17" />
          <line {...{ x1, y1, x2, y2 }} stroke="#755c40" strokeWidth="3" strokeDasharray="4 9" />
        </g>
      ))}
    </g>
  );
}
