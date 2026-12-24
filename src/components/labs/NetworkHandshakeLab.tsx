import { useMemo, useState } from 'react';
import { markLabExplored } from '../../lib/progress';

type Proto = 'http11' | 'http2' | 'http3';

export default function NetworkHandshakeLab() {
  const [proto, setProto] = useState<Proto>('http2');
  const [rttMs, setRttMs] = useState(40);
  const [lossPct, setLossPct] = useState(1);
  const [keepAlive, setKeepAlive] = useState(false);
  const [streams, setStreams] = useState(6);

  const metrics = useMemo(() => {
    const setupRtts = keepAlive
      ? 0
      : proto === 'http3'
        ? 1
        : 2; // TCP 1 RTT + TLS 1.3 1 RTT
    const setupMs = setupRtts * rttMs;
    const lossRate = lossPct / 100;
    // Simplified tail latency model highlighting HOL blocking differences
    const holFactor =
      proto === 'http11'
        ? 1 + Math.max(0, streams - 6) * 0.25 + lossRate * 14
        : proto === 'http2'
          ? 1 + lossRate * (10 + streams * 1.4)
          : 1 + lossRate * 4.5;
    const transferMs = Math.round(rttMs * holFactor);
    const totalMs = setupMs + transferMs;
    const status: 'ok' | 'warn' | 'danger' =
      totalMs > rttMs * 4 ? 'danger' : totalMs > rttMs * 2.4 ? 'warn' : 'ok';

    return { setupRtts, setupMs, transferMs, totalMs, status };
  }, [proto, rttMs, lossPct, keepAlive, streams]);

  const touch = () => markLabExplored('network-handshake');

  return (
    <div className="ssn-card not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-emerald">交互沙盒</span>
          <span className="ssn-card-title">HTTP/1.1 · HTTP/2 · HTTP/3 建连与丢包队头阻塞对比</span>
        </div>
        <span className="ssn-subtitle">切换协议、连接复用与丢包率，观察首包与多路复用延迟</span>
      </div>

      <div className="ssn-lab-body">
        <div className="ssn-segmented">
          {([
            ['http11', 'HTTP/1.1 + TLS 1.3'],
            ['http2', 'HTTP/2 + TLS 1.3'],
            ['http3', 'HTTP/3 (QUIC)'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`ssn-seg-btn ${proto === key ? 'is-active' : ''}`}
              onClick={() => {
                touch();
                setProto(key);
              }}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={`ssn-seg-btn ${keepAlive ? 'is-active' : ''}`}
            onClick={() => {
              touch();
              setKeepAlive((prev) => !prev);
            }}
          >
            {keepAlive ? '✓ 复用长连接 (0 RTT 建连)' : '○ 冷建连 (首次请求)'}
          </button>
        </div>

        <div className="ssn-lab-controls">
          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>网络往返延迟 (RTT)</span>
              <span className="ssn-control-val">{rttMs} ms</span>
            </div>
            <input
              type="range"
              min={5}
              max={200}
              step={5}
              value={rttMs}
              onChange={(e) => {
                touch();
                setRttMs(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>链路丢包率</span>
              <span className="ssn-control-val">{lossPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={1}
              value={lossPct}
              onChange={(e) => {
                touch();
                setLossPct(Number(e.target.value));
              }}
            />
          </label>

          <label className="ssn-control">
            <div className="ssn-control-top">
              <span>同连接并发请求数</span>
              <span className="ssn-control-val">{streams} 个</span>
            </div>
            <input
              type="range"
              min={1}
              max={16}
              step={1}
              value={streams}
              onChange={(e) => {
                touch();
                setStreams(Number(e.target.value));
              }}
            />
          </label>
        </div>

        <div className="ssn-kpi-grid">
          <div className="ssn-kpi">
            <div className="ssn-kpi-label">建连开销</div>
            <div className="ssn-kpi-value">
              {metrics.setupMs} ms ({metrics.setupRtts} RTT)
            </div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">估算传输尾延迟</div>
            <div className="ssn-kpi-value">{metrics.transferMs} ms</div>
          </div>
          <div className={`ssn-kpi is-${metrics.status}`}>
            <div className="ssn-kpi-label">总请求耗时估算</div>
            <div className="ssn-kpi-value">{metrics.totalMs} ms</div>
          </div>
        </div>

        <div className={`ssn-callout is-${metrics.status}`}>
          {proto === 'http2' && lossPct >= 2 ? (
            <span>
              <strong>TCP 层队头阻塞：</strong>HTTP/2 把 {streams} 个并发流复用到同一条 TCP 连接上。一旦链路丢包达到{' '}
              {lossPct}%，内核按序交付机制会连带阻塞同一连接上的所有其他流，高丢包弱网下尾延迟反而可能劣于 HTTP/3。
            </span>
          ) : proto === 'http3' ? (
            <span>
              <strong>QUIC 独立流：</strong>HTTP/3 将握手压缩到 1 RTT，且单个 UDP 丢包只影响对应流，不会拖累同连接上的其他请求；但需确认防火墙/UDP 限速与服务端 CPU 开销。
            </span>
          ) : !keepAlive ? (
            <span>
              <strong>冷建连代价：</strong>未复用连接时，TCP 握手 + TLS 1.3 握手先吃掉 {metrics.setupMs} ms。服务端调用下游务必开启连接池并合理配置 idle timeout 与健康检查。
            </span>
          ) : (
            <span>
              <strong>长连接复用生效：</strong>省去了 TCP/TLS 建连 RTT；注意在后端缩容或代理超时边界避免向已半关闭连接发写请求。
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
