import { useMemo } from 'react';
import { generateBoard, type MapType } from '@catanible/shared';
import { Causeways } from './Causeways';
import { Coastline } from './Coastline';
import { HarborPiece } from './HarborPiece';
import { HexTile } from './HexTile';

interface IslandPreviewProps {
  mapType?: MapType;
  variant?: 'hero' | 'thumbnail';
}

export function IslandPreview({ mapType = 'classic4p', variant = 'hero' }: IslandPreviewProps) {
  const island = useMemo(() => generateBoard(mapType, 'classic'), [mapType]);
  const miniature = variant === 'thumbnail';
  const { minX, minY, maxX, maxY } = island.bounds;
  const inset = 72;
  const viewBox = `${minX + inset} ${minY + inset} ${maxX - minX - inset * 2} ${maxY - minY - inset * 2}`;

  return (
    <svg className={miniature ? 'map-thumbnail' : 'island-preview'}
      viewBox={miniature ? viewBox : '-530 -505 1060 1010'} aria-hidden="true">
      {!miniature && (
        <g fill="none" stroke="#b8ebdc" strokeWidth="2" opacity=".18">
          <circle r="487" />
          <circle r="468" strokeDasharray="3 10" />
          <path d="M0-500v1000M-500 0h1000" />
        </g>
      )}
      <Coastline board={island} />
      <Causeways edges={island.edges} />
      {miniature && island.harbors.map((harbor) => <HarborPiece key={harbor.id} harbor={harbor} vertices={island.vertices} miniature />)}
      {island.hexOrder.map((id) => <HexTile key={id} hex={island.hexes[id]} miniature={miniature} />)}
    </svg>
  );
}
