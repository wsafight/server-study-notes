import { useState } from 'react';
import { Choice, LabFrame, Metric } from './LabFrame';

const timings = ['首次读之前', '两次读之间', '第二次读之后'];
const versions = [
  { id: 103, value: 800 },
  { id: 102, value: 900 },
];

function Experiment() {
  const [repeatable, setRepeatable] = useState(true);
  const [commit, setCommit] = useState(1);
  const [second, setSecond] = useState(false);
  const snapshots = [commit === 0, repeatable ? commit === 0 : commit <= 1];
  const visible = snapshots[second ? 1 : 0];
  const balance = (committed: boolean) => committed ? versions[0].value : versions[1].value;

  return (
    <>
      <div className="ssn-segmented" role="group" aria-label="隔离级别">
        <Choice active={repeatable} onClick={() => setRepeatable(true)}>REPEATABLE READ (RR)</Choice>
        <Choice active={!repeatable} onClick={() => setRepeatable(false)}>READ COMMITTED (RC)</Choice>
      </div>
      <div>事务 103 将余额从 900 改成 800。选择提交时机：</div>
      <div className="ssn-segmented" role="group" aria-label="事务 103 提交时机">
        {timings.map((label, index) => <Choice key={label} active={commit === index} onClick={() => setCommit(index)}>{label}</Choice>)}
      </div>
      <div className="ssn-kpi-grid" aria-live="polite">
        <Metric label="第 1 次 SELECT" value={balance(snapshots[0])} />
        <Metric label="第 2 次 SELECT" value={balance(snapshots[1])} />
      </div>
      <div className="ssn-segmented" role="group" aria-label="查看版本链">
        <Choice active={!second} onClick={() => setSecond(false)}>第 1 次 SELECT</Choice>
        <Choice active={second} onClick={() => setSecond(true)}>第 2 次 SELECT</Choice>
      </div>
      <div className="ssn-table-scroll" role="region" tabIndex={0} aria-label="Undo 版本链">
        <table className="ssn-lab-table">
          <thead><tr><th>事务</th><th>余额</th><th>读取过程</th></tr></thead>
          <tbody>{versions.map((version, index) => (
            <tr key={version.id}>
              <td>{version.id}</td><td>{version.value}</td>
              <td>{index === 0 ? (visible ? '快照前已提交，读取此版本' : '快照建立时仍活跃，沿 undo 回溯') : (visible ? '已找到新版本，无需回溯' : '已提交，读取此版本')}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="ssn-callout is-ok" aria-live="polite">
        {second && repeatable ? 'RR 复用第一次一致性读的快照' : '本次 SELECT 建立新快照'}，
        {visible ? '包含' : '不包含'}事务 103 的修改，读取 balance = {balance(visible)}。
      </div>
    </>
  );
}

export default function MvccReadViewLab() {
  return (
    <LabFrame name="mysql-mvcc" title="InnoDB 一致性读与版本链"
      model="事务 102 已提交。事务 103 在首次读取前更新该行，按所选时机提交。另一个事务只做两次普通 SELECT，没有自身写入、锁定读或预先创建的快照。切换提交时机将重算整个时间线，可用下方双会话实验核对。">
      <Experiment />
    </LabFrame>
  );
}
