import { memo, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';

const palette = ['#bddfff', '#cdeee3', '#dbd5fb', '#f9d9df', '#d0e6fc', '#d1e3ff'];
type CellStyle = CSSProperties & { '--start': string };

// Each corner has four staggered paths. Coordinates count in from its side
// and down from the top grid line, keeping the middle clear for the portrait.
function cellStyles(width: number, height: number, size: number, top: number): CellStyle[] {
  const origin = Math.round((width - size) / 2);
  const edge = Math.max(3, Math.floor(width / (2 * size) - .13));
  const bottom = Math.max(6, Math.floor((height - top) / size + .4) - 1);
  const mid = Math.max(3, Math.round(bottom * .43));
  const inner = Math.min(edge - 1, Math.round(edge * .46));
  const near = Math.max(1, inner - 1);
  const bands = [
    { side: -1, shift: 1.47, colours: [0,1,4,2], paths: [
      [[0,1],[1,1],[1,0]], [[inner,0],[inner,1],[inner-1,1]],
      [[0,mid],[0,mid-1],[1,mid-1]], [[1,1],[0,1],[0,0]]
    ]},
    { side: 1, shift: 2.86, colours: [2,0,3,4], paths: [
      [[inner,0],[inner-1,0],[inner-1,1]], [[0,1],[0,2],[1,2]],
      [[1,mid],[1,mid-1],[0,mid-1]], [[1,1],[1,0],[0,0]]
    ]},
    { side: -1, shift: .81, colours: [1,2,3,5], paths: [
      [[near,mid+1],[near-1,mid+1],[near-1,mid+2]], [[0,bottom],[1,bottom],[1,bottom-1]],
      [[0,mid+2],[0,mid+1],[1,mid+1]], [[inner,bottom-1],[inner-1,bottom-1],[inner-1,bottom]]
    ]},
    { side: 1, shift: 2.14, colours: [3,4,0,1], paths: [
      [[0,bottom-1],[1,bottom-1],[1,bottom]], [[near,mid+2],[near,mid+1],[near-1,mid+1]],
      [[0,bottom],[0,bottom-1],[1,bottom-1]], [[0,mid+1],[1,mid+1],[1,mid+2]]
    ]}
  ];
  return bands.flatMap(({ side, shift, colours, paths }) =>
    paths.flatMap((path, group) => path.map(([distance, row], n) => {
      const [prevX, prevY] = path[n-1] ?? [distance, row + (group % 2 ? 1 : -1)];
      const dx = side * (prevX - distance);
      return {
        left: origin + size * (edge - distance) * side + 1,
        top: top + size * row + 1,
        backgroundColor: palette[colours[group]],
        transformOrigin: dx ? (dx > 0 ? 'left' : 'right') : (row > prevY ? 'top' : 'bottom'),
        '--start': dx ? 'scaleX(0)' : 'scaleY(0)',
        animationDelay: (4 * group + .83 * n - shift - 16) + 's'
      };
    }))
  );
}

type GridProps = { scene: RefObject<HTMLDivElement | null>; paused: boolean };

export const PastelGrid = memo(function PastelGrid({ scene, paused }: GridProps) {
  const layer = useRef<HTMLDivElement>(null);
  const [cells, setCells] = useState<CellStyle[]>([]);
  // Wait for the sibling portrait ref to be attached as well as our layer.
  useEffect(() => {
    const grid = layer.current;
    const portrait = scene.current;
    if (!grid || !portrait) return;
    // Match the existing CSS grid at every breakpoint and stop above the buttons.
    const resize = new ResizeObserver(() => {
      const css = getComputedStyle(grid);
      const size = parseFloat(css.getPropertyValue('--cell'));
      const top = parseFloat(css.getPropertyValue('--grid-y'));
      const height = portrait.getBoundingClientRect().bottom - grid.getBoundingClientRect().top;
      setCells(cellStyles(grid.clientWidth, height, size, top));
    });
    resize.observe(grid);
    resize.observe(portrait);
    return () => resize.disconnect();
  }, [scene]);
  return <div className="pastel-grid" aria-hidden="true" ref={layer} data-paused={paused}>
    {cells.map((style, i) => <span key={i} style={style} />)}
  </div>;
});
