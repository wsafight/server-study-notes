import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

export default function PgVacuumBloatLab() {
  const [liveRowsMillion, setLiveRowsMillion] = useState(20);
  const [updatesPerHourK, setUpdatesPerHourK] = useState(400);
  const [scaleFactor, setScaleFactor] = useState(20);
  const [longTxHours, setLongTxHours] = useState(0);

  const state = useMemo(() => {
    const liveRows = liveRowsMillion * 1_000_000;
    const threshold = Math.round(50 + liveRows * (scaleFactor / 100));
    const hourlyDead = updatesPerHourK * 1000;
    const hoursToTrigger = hourlyDead > 0 ? threshold / hourlyDead : 999;
    const blockedDead = longTxHours * hourlyDead;
    const effectiveDead = Math.max(threshold, blockedDead);
    const bloatPct = Math.round((effectiveDead / (liveRows + effectiveDead)) * 100);
    const status: 'ok' | 'warn' | 'danger' =
      longTxHours >= 4 || bloatPct >= 25 ? 'danger' : bloatPct >= 12 ? 'warn' : 'ok';

    return {
      threshold,
      hoursToTrigger,
      blockedDead,
      effectiveDead,
      bloatPct,
      status,
    };
  }, [liveRowsMillion, updatesPerHourK, scaleFactor, longTxHours]);

  const touch = () => markLabExplored('pg-vacuum');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">PostgreSQL Autovacuum 触发阈值与表膨胀模拟器</span>
        </div>
        <span className="ssn-subtitle">观察大表默认 20% scale_factor 与长事务 xmin 阻塞的影响</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>表活元组规模</span>
              <span className="ssn-control-val">{liveRowsMillion}00 万行</span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              step={1}
              value={liveRowsMillion}
              onChange={(e) => {
                touch();
                setLiveRowsMillion(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>每小时 UPDATE/DELETE 量</span>
              <span className="ssn-control-val">{updatesPerHourK}k 行/小时</span>
            </div>
            <input
              type="range"
              min={50}
              max={2000}
              step={50}
              value={updatesPerHourK}
              onChange={(e) => {
                touch();
                setUpdatesPerHourK(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>autovacuum_vacuum_scale_factor</span>
              <span className="ssn-control-val">{(scaleFactor / 100).toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={1}
              max={25}
              step={1}
              value={scaleFactor}
              onChange={(e) => {
                touch();
                setScaleFactor(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>阻塞回收的最长未提交事务</span>
              <span className="ssn-control-val">
                {longTxHours === 0 ? '无长事务' : `${longTxHours} 小时`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={longTxHours}
              onChange={(e) => {
                touch();
                setLongTxHours(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">触发 VACUUM 所需死元组</div>
            <div className="ssn-kpi-value">{(state.threshold / 10000).toFixed(1)} 万</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">预计触发间隔</div>
            <div className="ssn-kpi-value">{state.hoursToTrigger.toFixed(1)} 小时</div>
          </div>
          <div className={`ssn-kpi is-${state.status}`}>
            <div className="ssn-kpi-label">最坏堆积死元组</div>
            <div className="ssn-kpi-value">{(state.effectiveDead / 10000).toFixed(1)} 万</div>
          </div>
          <div className={`ssn-kpi is-${state.status}`}>
            <div className="ssn-kpi-label">估算表膨胀占比</div>
            <div className="ssn-kpi-value">{state.bloatPct}%</div>
          </div>
        </div>

        <div className={`ssn-callout is-${state.status}`}>
          {longTxHours > 0 ? (
            <span>
              <strong>长事务卡住 xmin：</strong>即便 autovacuum 被触发，过去 {longTxHours} 小时内产生的{' '}
              {(state.blockedDead / 10000).toFixed(1)} 万条死元组仍无法回收（因为老快照可能读取它们）。优先排查{' '}
              <code>pg_stat_activity</code> 中 <code>idle in transaction</code> 连接与长报表查询。
            </span>
          ) : scaleFactor >= 15 && liveRowsMillion >= 10 ? (
            <span>
              <strong>大表默认阈值偏高：</strong>当前需要攒够 {(state.threshold / 10000).toFixed(1)} 万条死元组才会触发清理。生产大表通常应将表级{' '}
              <code>autovacuum_vacuum_scale_factor</code> 下调到 <code>0.01～0.05</code> 或改用{' '}
              <code>autovacuum_vacuum_threshold</code> 固定阈值触发。
            </span>
          ) : (
            <span>
              <strong>回收节奏健康：</strong>当前触发阈值与膨胀占比处于可控范围（{state.bloatPct}%），同时仍需持续监控{' '}
              <code>n_dead_tup</code> 与事务年龄 <code>age(relfrozenxid)</code>。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
