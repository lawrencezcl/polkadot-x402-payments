import React, { useMemo } from 'react';
import { formatTime, formatNumber } from '../utils';

interface HistoryDataPoint {
  timestamp: number;
  metrics: {
    tps: number;
    transactionsPerBlock: number;
    blockTime: number;
    networkLatency: number;
    memoryUsage: number;
    cpuUsage: number;
    bandwidthIn: number;
    bandwidthOut: number;
  };
  blockHeight: number;
}

interface MetricsChartProps {
  title: string;
  data: HistoryDataPoint[];
  metrics: string[];
  colors: string[];
  yAxes: Array<{
    label: string;
    position: 'left' | 'right';
  }>;
}

const MetricsChart: React.FC<MetricsChartProps> = ({ 
  title, 
  data, 
  metrics, 
  colors, 
  yAxes 
}) => {
  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;

    const maxDataPoints = 50; // 限制显示的数据点数量
    const step = Math.ceil(data.length / maxDataPoints);
    const filteredData = data.filter((_, index) => index % step === 0);

    return {
      labels: filteredData.map(point => formatTime(point.timestamp)),
      datasets: metrics.map((metric, index) => ({
        label: metric,
        data: filteredData.map(point => point.metrics[metric as keyof typeof point.metrics]),
        borderColor: colors[index] || '#3B82F6',
        backgroundColor: (colors[index] || '#3B82F6') + '20',
        tension: 0.4,
        fill: false,
        yAxisID: yAxes[index]?.position || 'left'
      }))
    };
  }, [data, metrics, colors, yAxes]);

  if (!chartData || data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          <div className="text-center">
            <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <p>暂无数据</p>
          </div>
        </div>
      </div>
    );
  }

  // 计算Y轴范围
  const allValues = chartData.datasets.flatMap(dataset => dataset.data);
  const minValue = Math.min(...allValues);
  const maxValue = Math.max(...allValues);
  const padding = (maxValue - minValue) * 0.1;
  const yMin = minValue - padding;
  const yMax = maxValue + padding;

  // 简单的SVG图表实现
  const width = 600;
  const height = 300;
  const paddingX = 50;
  const paddingY = 30;
  const chartWidth = width - paddingX * 2;
  const chartHeight = height - paddingY * 2;

  const getX = (index: number) => paddingX + (index / (chartData.labels.length - 1)) * chartWidth;
  const getY = (value: number) => paddingY + chartHeight - ((value - yMin) / (yMax - yMin)) * chartHeight;

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">{title}</h3>
      
      {/* 图例 */}
      <div className="flex flex-wrap gap-4 mb-4">
        {chartData.datasets.map((dataset, index) => (
          <div key={dataset.label} className="flex items-center space-x-2">
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: dataset.borderColor }}
            ></div>
            <span className="text-sm text-gray-600">{dataset.label}</span>
          </div>
        ))}
      </div>

      {/* 图表 */}
      <div className="relative">
        <svg width={width} height={height} className="border border-gray-200 rounded">
          {/* Y轴网格线 */}
          {Array.from({ length: 5 }, (_, i) => {
            const y = paddingY + (i / 4) * chartHeight;
            const value = yMax - (i / 4) * (yMax - yMin);
            return (
              <g key={i}>
                <line
                  x1={paddingX}
                  y1={y}
                  x2={width - paddingX}
                  y2={y}
                  stroke="#f3f4f6"
                  strokeWidth="1"
                />
                <text
                  x={paddingX - 5}
                  y={y + 4}
                  textAnchor="end"
                  className="text-xs fill-gray-500"
                >
                  {formatNumber(value)}
                </text>
              </g>
            );
          })}

          {/* X轴标签 */}
          {chartData.labels.map((label, index) => {
            if (index % Math.ceil(chartData.labels.length / 5) !== 0) return null;
            return (
              <text
                key={index}
                x={getX(index)}
                y={height - 5}
                textAnchor="middle"
                className="text-xs fill-gray-500"
              >
                {label.split(' ')[1] || label}
              </text>
            );
          })}

          {/* 数据线 */}
          {chartData.datasets.map((dataset, datasetIndex) => (
            <path
              key={dataset.label}
              d={dataset.data.map((value, index) => 
                `${index === 0 ? 'M' : 'L'} ${getX(index)} ${getY(value)}`
              ).join(' ')}
              fill="none"
              stroke={dataset.borderColor}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}

          {/* 数据点 */}
          {chartData.datasets.map((dataset, datasetIndex) =>
            dataset.data.map((value, index) => (
              <circle
                key={`${dataset.label}-${index}`}
                cx={getX(index)}
                cy={getY(value)}
                r="3"
                fill={dataset.borderColor}
                className="opacity-75 hover:opacity-100 cursor-pointer"
              >
                <title>
                  {`${dataset.label}: ${formatNumber(value)}`}
                </title>
              </circle>
            ))
          )}
        </svg>

        {/* Y轴标签 */}
        <div className="absolute left-0 top-0 h-full flex flex-col justify-between py-2">
          {yAxes.map((axis, index) => (
            <div key={index} className="text-xs text-gray-500" style={{ color: colors[index] }}>
              {axis.label}
            </div>
          ))}
        </div>
      </div>

      {/* 统计信息 */}
      <div className="mt-4 grid grid-cols-2 gap-4">
        {chartData.datasets.map((dataset, index) => {
          const values = dataset.data;
          const min = Math.min(...values);
          const max = Math.max(...values);
          const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
          
          return (
            <div key={dataset.label} className="bg-gray-50 p-3 rounded">
              <div className="flex items-center space-x-2 mb-1">
                <div 
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: dataset.borderColor }}
                ></div>
                <span className="text-sm font-medium text-gray-700">{dataset.label}</span>
              </div>
              <div className="text-xs text-gray-600 space-y-1">
                <div>最小值: {formatNumber(min)}</div>
                <div>最大值: {formatNumber(max)}</div>
                <div>平均值: {formatNumber(avg)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MetricsChart;