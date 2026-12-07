import type { BoardState } from '@catanible/shared';

export function Coastline({ board }: { board: BoardState }) {
  const outline = Object.values(board.edges)
    .filter((edge) => edge.hexIds.length === 1)
    .map(({ vertexIds: [start, end] }) => {
      const a = board.vertices[start];
      const b = board.vertices[end];
      return `M${a.x} ${a.y}L${b.x} ${b.y}`;
    })
    .join(' ');

  return (
    <g fill="none" strokeLinecap="round" aria-hidden="true" pointerEvents="none">
      <path d={outline} stroke="#5eacc1" strokeWidth="38" opacity=".66" />
      <path d={outline} stroke="#a4d6d5" strokeWidth="27" />
      <path d={outline} stroke="#eed39c" strokeWidth="16" />
    </g>
  );
}
