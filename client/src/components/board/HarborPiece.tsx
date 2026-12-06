import React from 'react';
import type { HarborData, VertexData } from '@catanible/shared';
import { ResourceIcon } from '../icons/ResourceIcons';

export interface HarborPieceProps {
  harbor: HarborData;
  vertices: Record<string, VertexData>;
}

const DockPier: React.FC<{ x1: number; y1: number; x2: number; y2: number }> = ({
  x1,
  y1,
  x2,
  y2,
}) => (
  <g>
    {/* Outline */}
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="#5a3312"
      strokeWidth="10"
      strokeLinecap="round"
    />
    {/* Warm wood plank */}
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="#8d5524"
      strokeWidth="6.5"
      strokeLinecap="round"
    />
    {/* Subtle plank highlight */}
    <line
      x1={x1}
      y1={y1}
      x2={x2}
      y2={y2}
      stroke="#b0743d"
      strokeWidth="2"
      strokeDasharray="4 5"
      strokeLinecap="round"
    />
  </g>
);

export const HarborPiece: React.FC<HarborPieceProps> = ({ harbor, vertices }) => {
  const vA = vertices[harbor.vertexIds[0]];
  const vB = vertices[harbor.vertexIds[1]];

  return (
    <g style={{ pointerEvents: 'none' }}>
      {/* Wooden dock piers connecting harbor medallion to coastal vertices */}
      {vA && <DockPier x1={harbor.x} y1={harbor.y} x2={vA.x} y2={vA.y} />}
      {vB && <DockPier x1={harbor.x} y1={harbor.y} x2={vB.x} y2={vB.y} />}

      {/* Harbor medallion */}
      <g transform={`translate(${harbor.x}, ${harbor.y})`}>
        {/* Shadow */}
        <circle cx="0" cy="2.5" r="23" fill="#000000" fillOpacity="0.28" />
        {/* Wood outer rim */}
        <circle cx="0" cy="0" r="23" fill="#8d5524" stroke="#5a3312" strokeWidth="2.5" />
        {/* Parchment center */}
        <circle cx="0" cy="0" r="19" fill="#faf2dc" stroke="#c8ad7f" strokeWidth="1.2" />

        {harbor.type === '3:1' ? (
          <>
            <text
              x="0"
              y="-5"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="13"
              fontWeight="800"
              fill="#5a3312"
            >
              ?
            </text>
            <text
              x="0"
              y="9"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight="800"
              fill="#2b2118"
            >
              3:1
            </text>
          </>
        ) : (
          <>
            <svg x="-10" y="-15" width="20" height="20">
              <ResourceIcon type={harbor.type} size={20} />
            </svg>
            <text
              x="0"
              y="10.5"
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="10.5"
              fontWeight="800"
              fill="#2b2118"
            >
              2:1
            </text>
          </>
        )}
      </g>
    </g>
  );
};
