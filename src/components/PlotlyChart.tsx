import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import PlotlyLib from 'plotly.js-dist-min';
import type * as PlotlyTypes from 'plotly.js';

export interface PlotlyChartHandle {
  exportImage: (format: 'png' | 'svg', filename?: string) => Promise<void>;
}

interface PlotlyChartProps {
  data: PlotlyTypes.Data[];
  layout?: Partial<PlotlyTypes.Layout>;
  config?: Partial<PlotlyTypes.Config>;
  className?: string;
  onHoverPoint?: (point: { x: number; y: number; name?: string } | null) => void;
  onRelayout?: (eventData: Record<string, unknown>) => void;
}

export const PlotlyChart = forwardRef<PlotlyChartHandle, PlotlyChartProps>(
  ({ data, layout, config, className = 'w-full h-full min-h-[380px]', onHoverPoint, onRelayout }, ref) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useImperativeHandle(ref, () => ({
      async exportImage(format, filename = 'mathsphere-plot') {
        if (!containerRef.current) return;
        await PlotlyLib.downloadImage(containerRef.current, {
          format,
          filename,
          width: 1200,
          height: 800,
          scale: 2,
        });
      },
    }));

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const mergedLayout: Partial<PlotlyTypes.Layout> = {
        autosize: true,
        paper_bgcolor: '#FFFFFF',
        plot_bgcolor: '#FAF8FF',
        font: {
          family: 'DM Sans, system-ui, sans-serif',
          color: '#1E293B',
          size: 12,
        },
        margin: { l: 50, r: 24, t: 28, b: 44 },
        ...layout,
      };

      const mergedConfig: Partial<PlotlyTypes.Config> = {
        responsive: true,
        displaylogo: false,
        modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
        ...config,
      };

      void PlotlyLib.react(el, data, mergedLayout, mergedConfig);

      const handleHover = (ev: PlotlyTypes.PlotHoverEvent) => {
        if (!onHoverPoint) return;
        const pt = ev.points?.[0];
        if (pt && typeof pt.x === 'number' && typeof pt.y === 'number') {
          onHoverPoint({ x: pt.x, y: pt.y, name: pt.data?.name });
        }
      };
      const handleUnhover = () => {
        onHoverPoint?.(null);
      };
      const handleRelayout = (ev: Record<string, unknown>) => {
        onRelayout?.(ev);
      };

      const plotlyEl = el as unknown as {
        on: (event: string, cb: (data: never) => void) => void;
        removeAllListeners?: (event: string) => void;
      };

      plotlyEl.on?.('plotly_hover', handleHover as (data: never) => void);
      plotlyEl.on?.('plotly_unhover', handleUnhover as (data: never) => void);
      plotlyEl.on?.('plotly_relayout', handleRelayout as (data: never) => void);

      return () => {
        plotlyEl.removeAllListeners?.('plotly_hover');
        plotlyEl.removeAllListeners?.('plotly_unhover');
        plotlyEl.removeAllListeners?.('plotly_relayout');
      };
    }, [data, layout, config, onHoverPoint, onRelayout]);

    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const observer = new ResizeObserver(() => {
        PlotlyLib.Plots.resize(el);
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    return <div ref={containerRef} className={className} />;
  }
);

PlotlyChart.displayName = 'PlotlyChart';
