import type { TerrainType } from '@catanible/shared';

export const TERRAIN_PALETTES: Record<TerrainType, { rim: string; land: string; light: string; ink: string }> = {
  forest:    { rim: '#235844', land: '#287750', light: '#91c572', ink: '#204d3e' },
  hills:     { rim: '#963e21', land: '#dc703d', light: '#f6a96e', ink: '#823622' },
  pasture:   { rim: '#55762a', land: '#a8bb45', light: '#d2de80', ink: '#4d672c' },
  fields:    { rim: '#a46e24', land: '#efb943', light: '#ffdc77', ink: '#875a2b' },
  mountains: { rim: '#485d6c', land: '#92a3aa', light: '#bbd3d6', ink: '#465967' },
  desert:    { rim: '#9a754d', land: '#dac394', light: '#f7dba5', ink: '#735942' },
};

function Fir({ x, y, size = 1 }: { x: number; y: number; size?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      <path d="M-4 9H4V23H-4Z" fill="#9c7545" />
      <path d="M0-27 14-9H8l13 15h-8l12 10H-25l12-10h-8l13-15h-6Z" fill="#397950" />
      <path d="M0-27 14-9H8l13 15h-8l12 10H0Z" fill="#79ad61" stroke="none" />
      <path d="M0-27 14-9H8l13 15h-8l12 10H-25l12-10h-8l13-15h-6Z" fill="none" />
    </g>
  );
}

export function TerrainEmblem({ terrain }: { terrain: TerrainType }) {
  switch (terrain) {
    case 'forest':
      return <>
        <Fir x={-21} y={6} size={.68} />
        <Fir x={23} y={9} size={.62} />
        <Fir x={0} y={0} />
      </>;
    case 'hills':
      return <>
        <path d="M-43 18-29 5h12l8-12h21l9 10h10l12 15Z" fill="#bd5637" />
        <path d="M-24 17H2V7h-26ZM6 17h20V7H6ZM-15 3H8V-7h-23ZM12 3h16V-7H12ZM0-11h21v-10H0Z" fill="#f8c096" />
        <path d="M-39 22h22m37 0h14" fill="none" opacity=".6" />
      </>;
    case 'pasture':
      return <>
        <path d="M-39 20q16-6 32 0m25 0 8-6 2 6 7-7" fill="none" opacity=".7" />
        <path d="M-25 10v10m11-13v11m14-9v11m13-14v11" strokeWidth="4" />
        <path d="M-26-8q-5-13 8-15 8-7 14 0 9-4 15 4 11 0 10 8-1 16-21 21h-20q-15-5-13-13 1-6 7-5Z" fill="#fff4d9" />
        <path d="M13-10q4-13 16-8 8 4 6 12-3 10-11 9Q14 1 13-10Z" fill="#a4997c" />
        <circle cx="29" cy="-9" r="1.8" fill="#3b4130" stroke="none" />
      </>;
    case 'fields':
      return <>
        {[-18, 0, 18].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i === 1 ? -4 : 4}) rotate(${x * .9})`}>
            <path d="M0 22V-16" fill="none" />
            <path d="M0 8Q-13 7-9-3 0-3 0 8Zm0-7q12-2 10-11Q2-11 0 1Zm0-8q-11 0-8-10 8 0 8 10Zm0-7q8-7 2-14-7 5-2 14Z" fill="#ffe29d" />
          </g>
        ))}
      </>;
    case 'mountains':
      return <>
        <path d="M-46 18-19-24 0 7 14-15 43 18Z" fill="#607a86" />
        <path d="M-17 18 10-34 42 18Z" fill="#91a9ae" />
        <path d="M10-34 42 18H13Z" fill="#57717f" stroke="none" />
        <path d="M-19-24-29-9l8-3 5 4 6-2ZM10-34-1-13l8-4 5 10 6-9 7 6Z" fill="#edf2df" />
      </>;
    case 'desert':
      return <>
        <path d="M-55 26q18-13 49-10m14 7q28-16 43-7" fill="none" />
        <path d="M-5 24V-20q5-10 10 0v13h10v-9q4-5 8 0v12q-1 5-6 6H5v22Zm0-9h-11q-10 0-10-9v-7q4-5 8 0v6h13Z" fill="#7e9162" />
        <path d="M0-17v35m18-32v9m-38 5v6" stroke="#d5d89a" strokeWidth="1.6" />
      </>;
  }
}
