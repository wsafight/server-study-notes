import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

interface RowVersion {
  trxId: number;
  value: string;
  note: string;
}

const VERSIONS: RowVersion[] = [
  { trxId: 105, value: 'balance = 700', note: '事务 105 已提交（在 RR 快照之后开启）' },
  { trxId: 103, value: 'balance = 800', note: '事务 103 正在执行中（未提交）' },
  { trxId: 102, value: 'balance = 900', note: '事务 102 已提交（在快照生成前完成）' },
  { trxId: 100, value: 'balance = 1000', note: '初始已提交版本' },
];

export default function MvccReadViewLab() {
  const [isolation, setIsolation] = useState<'RR' | 'RC'>('RR');
  const [step, setStep] = useState<1 | 2>(1);
  const [tx103Committed, setTx103Committed] = useState(false);

  const view = useMemo(() => {
    const creatorTrxId = 101;
    const reuseSnapshot = isolation === 'RR' && step === 2;
    const activeIds = reuseSnapshot
      ? [101, 103]
      : tx103Committed
        ? [101]
        : [101, 103];
    const upLimitId = Math.min(...activeIds);
    const lowLimitId = reuseSnapshot ? 105 : step === 1 ? 105 : 106;

    const evaluated = VERSIONS.map((ver) => {
      let visible = false;
      let reason = '';
      if (ver.trxId === creatorTrxId) {
        visible = true;
        reason = '本事务自己修改的版本，直接可见';
      } else if (ver.trxId < upLimitId) {
        visible = true;
        reason = `trx_id(${ver.trxId}) < min_trx_id(${upLimitId})，快照前已提交，可见`;
      } else if (ver.trxId >= lowLimitId) {
        visible = false;
        reason = `trx_id(${ver.trxId}) >= max_trx_id(${lowLimitId})，快照后才开启，不可见`;
      } else if (activeIds.includes(ver.trxId)) {
        visible = false;
        reason = `trx_id(${ver.trxId}) 在活跃数组 [${activeIds.join(', ')}] 中，未提交，不可见`;
      } else {
        visible = true;
        reason = `trx_id(${ver.trxId}) 处于区间内且不在活跃数组中，已提交，可见`;
      }
      return { ...ver, visible, reason };
    });

    const winner = evaluated.find((item) => item.visible) ?? evaluated[evaluated.length - 1];
    return { creatorTrxId, activeIds, upLimitId, lowLimitId, evaluated, winner };
  }, [isolation, step, tx103Committed]);

  const touch = () => markLabExplored('mysql-mvcc');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">InnoDB MVCC ReadView 可见性推演</span>
        </div>
        <span className="ssn-subtitle">对比 RC 与 RR 在同一条 Undo 版本链上的读取结果</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-segmented">
          <button
            type="button"
            className={`ssn-seg-btn ${isolation === 'RR' ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setIsolation('RR');
            }}
          >
            REPEATABLE READ (RR)
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${isolation === 'RC' ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setIsolation('RC');
            }}
          >
            READ COMMITTED (RC)
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${step === 1 ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setStep(1);
            }}
          >
            第 1 次 SELECT
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${step === 2 ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setStep(2);
            }}
          >
            第 2 次 SELECT（105 已提交）
          </button>
          <button
            type="button"
            className={`ssn-seg-btn ${tx103Committed ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setTx103Committed((prev) => !prev);
            }}
          >
            {tx103Committed ? '✓ 事务 103 已提交' : '○ 模拟事务 103 提交'}
          </button>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">当前事务 trx_id</div>
            <div className="ssn-kpi-value">{view.creatorTrxId}</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">活跃列表 m_ids</div>
            <div className="ssn-kpi-value">[{view.activeIds.join(', ')}]</div>
          </div>
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">上/下界 [min, max)</div>
            <div className="ssn-kpi-value">
              [{view.upLimitId}, {view.lowLimitId})
            </div>
          </div>
          <div className="ssn-kpi is-ok">
            <div className="ssn-kpi-label">最终读取结果</div>
            <div className="ssn-kpi-value">{view.winner.value}</div>
          </div>
        </div>

        <table className="ssn-lab-table">
          <thead>
            <tr>
              <th>Undo 版本</th>
              <th>trx_id</th>
              <th>可见性</th>
              <th>判断依据</th>
            </tr>
          </thead>
          <tbody>
            {view.evaluated.map((item) => (
              <tr key={item.trxId}>
                <td>
                  <code>{item.value}</code>
                </td>
                <td>{item.trxId}</td>
                <td>{item.visible ? '✓ 可见' : '✗ 跳过'}</td>
                <td>{item.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ssn-callout is-ok">
          {isolation === 'RR' ? (
            <span>
              <strong>RR 机制：</strong>事务 101 在首次快照读时生成 ReadView 并全程复用，因此即使后续事务 103 或 105 提交，第 2 次普通 SELECT 仍沿着 Undo 链读到{' '}
              <code>{view.winner.value}</code>。
            </span>
          ) : (
            <span>
              <strong>RC 机制：</strong>每条 SELECT 都会重新生成 ReadView，所以只要事务 103 或 105 在语句执行前已提交，新版本立即变为可见（当前读到{' '}
              <code>{view.winner.value}</code>）。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
