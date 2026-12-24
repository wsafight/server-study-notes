import { useState } from 'react';
import { Choice, LabFrame, Metric, Range } from './LabFrame';

const protocols = ['HTTP/1.1', 'HTTP/2', 'HTTP/3'];

function Experiment() {
  const [protocol, setProtocol] = useState('HTTP/2');
  const [rtt, setRtt] = useState(40);
  const [loss, setLoss] = useState(1);
  const [reuse, setReuse] = useState(false);
  const [streams, setStreams] = useState(6);
  const quic = protocol === 'HTTP/3';
  const multiplexed = protocol !== 'HTTP/1.1';
  const handshake = reuse ? 0 : quic ? 1 : 2;
  const batches = multiplexed ? 1 : Math.ceil(streams / 6);
  const affected = protocol === 'HTTP/2' ? streams : 1;
  const risk = 1 - (1 - loss / 100) ** streams;

  return (
    <>
      <div className="ssn-segmented">
        {protocols.map((name) => <Choice key={name} active={protocol === name} onClick={() => setProtocol(name)}>{name}</Choice>)}
        <Choice active={reuse} onClick={() => setReuse(!reuse)}>复用已有连接</Choice>
      </div>
      <div className="ssn-lab-controls">
        <Range label="网络往返时间" min={5} max={200} step={5} value={rtt} display={`${rtt} ms`} onChange={setRtt} />
        <Range label="单包丢失概率" min={0} max={8} value={loss} display={`${loss}%`} onChange={setLoss} />
        <Range label="并发请求数" min={1} max={16} value={streams} display={`${streams} 个`} onChange={setStreams} />
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="建连开销" value={`${handshake * rtt} ms`} />
        <Metric label="无丢包整批耗时" value={`${(handshake + batches) * rtt} ms`} />
        <Metric label="至少丢一包的概率" value={`${(risk * 100).toFixed(1)}%`} />
        <Metric label="丢一包时直接受阻的在途请求上限" value={`${affected} 个`} />
      </div>
      <div className="ssn-callout">
        {quic ? 'QUIC 按流交付，本例中其他流不需要等缺失的字节。实际一个包也可能包含多个流，且各流共享拥塞控制。'
          : multiplexed ? '同一 TCP 连接上的字节按序交付。若早期数据包丢失，后续即使属于其他流也可能一起等待重传。'
          : '本例每条连接一次只处理一个请求。不同连接可独立传输，同一连接后续排队的请求仍可能被推迟。'}
      </div>
    </>
  );
}

export default function NetworkHandshakeLab() {
  return (
    <LabFrame name="network-handshake" title="HTTP 建连与队头阻塞"
      model="假设 TLS 1.3 完整握手，无 DNS 和服务端耗时；HTTP/1.1 使用最多六条并行连接，其他协议各用一条。每个请求往返 1 RTT，各响应只占一个独立数据包。丢包概率只针对响应包，不预测重传时间。用浏览器网络面板核对协议、建连和等待时间。">
      <Experiment />
    </LabFrame>
  );
}
