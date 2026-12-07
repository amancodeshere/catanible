import { RESOURCE_META, type HarborData, type VertexData } from '@catanible/shared';
import { ResourceIcon } from '../icons/ResourceIcons';

interface HarborPieceProps {
  harbor: HarborData;
  vertices: Record<string, VertexData>;
  miniature?: boolean;
}

function Pier({ x, y, vertex }: { x: number; y: number; vertex: VertexData }) {
  const coordinates = { x1: x, y1: y, x2: vertex.x, y2: vertex.y };
  return (
    <g strokeLinecap="round">
      <line {...coordinates} stroke="#614432" strokeWidth="11" />
      <line {...coordinates} stroke="#ba8b57" strokeWidth="7" />
      <line {...coordinates} stroke="#e1ae72" strokeWidth="2" strokeDasharray="4 5" />
    </g>
  );
}

export function HarborPiece({ harbor, vertices, miniature = false }: HarborPieceProps) {
  const { type } = harbor;
  const generic = type === '3:1';
  const color = generic ? '#386a88' : RESOURCE_META[type].color;
  return (
    <g pointerEvents="none" data-harbor={harbor.id}>
      {harbor.vertexIds.map((id) => <Pier key={id} x={harbor.x} y={harbor.y} vertex={vertices[id]} />)}
      <g transform={`translate(${harbor.x},${harbor.y}) scale(${miniature ? 1.1 : 1.48})`}>
        <ellipse cy="17" rx="25" ry="9" fill="#13495b" opacity=".5" />
        <path d="M-24 9h48q-3 12-12 14h-24q-9-2-12-14Z" fill="#ba8b57" stroke="#5e4434" strokeWidth="2" />
        <path d="M-16 17h32M-8 21h16" stroke="#e1b880" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M-17-20h34l4 5v24l-4 4h-34l-4-4v-24Z" fill="#fff1d2" stroke="#364b49" strokeWidth="2" />
        <path d="M-17-19h34l3 4V-1h-40v-14Z" fill={color} />
        {generic ? (
          <text x="0" y="-4" textAnchor="middle" fontSize="17" fontWeight="700" fill="#fff6e3">?</text>
        ) : (
          <svg x="-10" y="-20" width="20" height="20"><ResourceIcon type={type} size={20} /></svg>
        )}
        <text x="0" y="10" textAnchor="middle" fontSize="15" fontWeight="700" fill="#293a36">
          {generic ? '3:1' : '2:1'}
        </text>
      </g>
    </g>
  );
}
