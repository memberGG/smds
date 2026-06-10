import React, { useState, useEffect, useCallback } from 'react';
import { apiService } from '../../services/api';
import { useWebSocket } from '../../services/websocket';
import type { AiEvent, PredictionResponse, AiEventSeverity } from '../../types';
import './AIPanel.css';

// ─────────────────────── Mini Bar Chart ───────────────────────
const MiniBarChart: React.FC<{ data: PredictionResponse['chart_data'] }> = ({ data }) => {
  if (!data || data.length === 0) return null;
  const maxVal = Math.max(...data.map(d => d.count), 1);
  const BAR_W = 8;
  const BAR_GAP = 3;
  const H = 56;
  const totalW = data.length * (BAR_W + BAR_GAP) - BAR_GAP;

  return (
    <svg
      width={totalW}
      height={H + 20}
      className="mini-chart-svg"
      viewBox={`0 0 ${totalW} ${H + 20}`}
    >
      {data.map((pt, i) => {
        const barH = Math.max(3, (pt.count / maxVal) * H);
        const x = i * (BAR_W + BAR_GAP);
        const y = H - barH;
        const isPred = pt.predicted;
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={BAR_W}
              height={barH}
              rx={2}
              className={isPred ? 'bar-predicted' : 'bar-real'}
            />
            {/* Show value on last real + predicted bar */}
            {(i === data.length - 1 || (i === data.length - 2 && !pt.predicted)) && (
              <text
                x={x + BAR_W / 2}
                y={y - 3}
                textAnchor="middle"
                className="bar-label"
              >
                {pt.count}
              </text>
            )}
          </g>
        );
      })}
      {/* X-axis labels: first, middle, last */}
      {[0, Math.floor(data.length / 2), data.length - 1].map(i => (
        <text
          key={i}
          x={i * (BAR_W + BAR_GAP) + BAR_W / 2}
          y={H + 14}
          textAnchor="middle"
          className="bar-time-label"
        >
          {data[i]?.time}
        </text>
      ))}
    </svg>
  );
};

// ─────────────────────── Severity badge ───────────────────────
const severityConfig: Record<AiEventSeverity, { label: string; className: string }> = {
  low:      { label: 'Normal',   className: 'sev-low' },
  medium:   { label: 'Low',      className: 'sev-medium' },
  high:     { label: 'High',     className: 'sev-high' },
  critical: { label: 'Critical', className: 'sev-critical' },
};

function formatRelativeTime(isoStr: string): string {
  const diff = Date.now() - new Date(isoStr).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const trendConfig = {
  increasing: { icon: '↑', label: 'Rising',   className: 'trend-up' },
  decreasing: { icon: '↓', label: 'Falling',  className: 'trend-down' },
  stable:     { icon: '→', label: 'Stable',   className: 'trend-stable' },
};

// ─────────────────────── Main Component ───────────────────────
const AIPanel: React.FC = () => {
  const [events, setEvents] = useState<AiEvent[]>([]);
  const [prediction, setPrediction] = useState<PredictionResponse | null>(null);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadingPred, setLoadingPred] = useState(true);
  const [tab, setTab] = useState<'prediction' | 'events'>('prediction');
  const { on, off } = useWebSocket();

  const fetchEvents = useCallback(async () => {
    try {
      const res = await apiService.getAiEvents(10);
      setEvents(res.events);
    } catch (e) {
      console.error('AI events fetch error', e);
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const fetchPrediction = useCallback(async () => {
    try {
      const res = await apiService.getCrowdPrediction(30);
      setPrediction(res);
    } catch (e) {
      console.error('Prediction fetch error', e);
    } finally {
      setLoadingPred(false);
    }
  }, []);

  useEffect(() => {
    fetchEvents();
    fetchPrediction();

    // Refresh prediction every 30s, events every 20s
    const predInterval = setInterval(fetchPrediction, 30_000);
    const evtInterval  = setInterval(fetchEvents,    20_000);
    return () => {
      clearInterval(predInterval);
      clearInterval(evtInterval);
    };
  }, [fetchEvents, fetchPrediction]);

  // Real-time: refresh on new detection / task
  useEffect(() => {
    const onDetection = () => { fetchPrediction(); fetchEvents(); };
    const onTask = () => fetchEvents();
    on('detection_update', onDetection);
    on('task_dispatched',  onTask);
    on('task_updated',     onTask);
    return () => {
      off('detection_update', onDetection);
      off('task_dispatched',  onTask);
      off('task_updated',     onTask);
    };
  }, [on, off, fetchPrediction, fetchEvents]);

  const trend = prediction ? trendConfig[prediction.trend] : null;

  return (
    <div className="ai-panel">
      {/* Header */}
      <div className="ai-panel-header">
        <div className="ai-panel-title">
          <span className="ai-badge">AI</span>
          <span>AI Analytics</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="ai-tabs">
        <button
          className={`ai-tab ${tab === 'prediction' ? 'active' : ''}`}
          onClick={() => setTab('prediction')}
        >
          Crowd Prediction
        </button>
        <button
          className={`ai-tab ${tab === 'events' ? 'active' : ''}`}
          onClick={() => setTab('events')}
        >
          Event Descriptions
          {events.filter(e => e.severity === 'critical' || e.severity === 'high').length > 0 && (
            <span className="tab-alert-dot" />
          )}
        </button>
      </div>

      {/* ── Tab 1: Prediction ── */}
      {tab === 'prediction' && (
        <div className="ai-tab-content">
          {loadingPred ? (
            <div className="ai-loading">Loading...</div>
          ) : prediction ? (
            <>
              {/* Current + Predicted counts */}
              <div className="pred-count-row">
                <div className="pred-count-box">
                  <div className="pred-count-val">{prediction.current_count}</div>
                  <div className="pred-count-label">Current Count</div>
                </div>
                <div className={`pred-trend-arrow ${trend?.className}`}>
                  {trend?.icon}
                </div>
                <div className="pred-count-box predicted">
                  <div className="pred-count-val">{prediction.predicted_next}</div>
                  <div className="pred-count-label">Next Prediction</div>
                </div>
              </div>

              {/* Trend label + model info */}
              <div className="pred-meta-row">
                <span className={`pred-trend-label ${trend?.className}`}>
                  Trend: {trend?.label}
                </span>
                {prediction.has_data && (
                  <span className="pred-model-info">
                    Linear Regression · R²={prediction.r2} · {prediction.data_points} pts
                  </span>
                )}
              </div>

              {/* Mini bar chart */}
              <div className="mini-chart-container">
                <MiniBarChart data={prediction.chart_data} />
                <div className="chart-legend">
                  <span className="legend-real">■ Actual</span>
                  <span className="legend-pred">■ Predicted</span>
                </div>
              </div>

              {/* AI description */}
              <div className="pred-description">
                <p>{prediction.ai_description}</p>
              </div>
            </>
          ) : (
            <div className="ai-empty">Unable to load prediction data</div>
          )}
        </div>
      )}

      {/* ── Tab 2: Event Descriptions ── */}
      {tab === 'events' && (
        <div className="ai-tab-content">
          <div className="events-toolbar">
            <span className="events-toolbar-label">
              {`${events.length} event${events.length !== 1 ? 's' : ''}`}
            </span>
          </div>

          {(() => {
            if (loadingEvents) return <div className="ai-loading">Generating event descriptions...</div>;
            if (events.length === 0) return (
              <div className="ai-empty">
                <p>No events recorded</p>
                <p className="ai-empty-hint">AI will auto-generate descriptions when congestion or tasks are detected</p>
              </div>
            );
            return (
              <div className="event-list">
                {events.map(evt => {
                  const sev = severityConfig[evt.severity] ?? severityConfig.low;
                  const typeLabel = evt.type === 'detection' ? 'Detection' : 'Task';
                  return (
                    <div key={evt.id} className={`event-item ${sev.className}`}>
                      <div className="event-item-header">
                        <span className="event-type-label">{typeLabel}</span>
                        <span className={`event-severity-badge ${sev.className}`}>{sev.label}</span>
                        <span className="event-time">{formatRelativeTime(evt.timestamp)}</span>
                      </div>
                      <p className="event-description">{evt.description}</p>
                      {evt.congestion_level !== undefined && (
                        <div className="event-congestion-bar">
                          <div
                            className="event-congestion-fill"
                            style={{
                              width: `${evt.congestion_level}%`,
                              background: evt.congestion_level >= 80 ? '#ef4444'
                                        : evt.congestion_level >= 50 ? '#f97316'
                                        : evt.congestion_level >= 20 ? '#eab308'
                                        : '#22c55e'
                            }}
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};

export default AIPanel;
