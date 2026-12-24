import { useState } from 'react';
import { recordAnswer } from '../../lib/progress';

export interface QuizOption {
  label: string;
  text: string;
}

export interface PredictQuizProps {
  id: string;
  badge?: string;
  subtitle?: string;
  question: string;
  options: QuizOption[];
  correctIndex: number;
  explanation: string;
}

export default function PredictQuiz({
  id,
  badge = '先猜再看',
  subtitle = '检验生产排查直觉',
  question,
  options,
  correctIndex,
  explanation,
}: PredictQuizProps) {
  const [first, setFirst] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const revealed = selected !== null;
  const isCorrect = selected === correctIndex;

  const handleSelect = (idx: number) => {
    if (revealed) return;
    setSelected(idx);
    setFirst(recordAnswer(id, idx === correctIndex));
  };

  return (
    <div id="quiz" tabIndex={-1} className="ssn-card ssn-quiz not-content">
      <div className="ssn-card-header">
        <div className="ssn-card-title-group">
          <span className="ssn-badge ssn-badge-accent">{badge}</span>
          <span className="ssn-subtitle">{subtitle}</span>
        </div>
        {revealed && (
          <button
            type="button"
            className="ssn-ghost-btn"
            onClick={() => setSelected(null)}
          >
            重新作答
          </button>
        )}
      </div>

      <p className="ssn-quiz-question">{question}</p>

      <div className="ssn-quiz-options">
        {options.map((opt, idx) => {
          const isUserChoice = selected === idx;
          const isRight = idx === correctIndex;
          let stateClass = '';
          if (revealed) {
            if (isRight) stateClass = 'is-correct';
            else if (isUserChoice) stateClass = 'is-wrong';
            else stateClass = 'is-dimmed';
          }

          return (
            <button
              key={opt.label}
              type="button"
              disabled={revealed}
              aria-pressed={isUserChoice}
              onClick={() => handleSelect(idx)}
              className={`ssn-quiz-option ${stateClass}`}
            >
              <span className="ssn-quiz-label">{opt.label}</span>
              <span className="ssn-quiz-text">{opt.text}</span>
              {revealed && isRight && <span className="ssn-quiz-mark is-right">✓</span>}
              {revealed && isUserChoice && !isRight && (
                <span className="ssn-quiz-mark is-wrong">✗</span>
              )}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div role="status" className={`ssn-quiz-result ${isCorrect ? 'is-correct' : 'is-hint'}`}>
          <div className="ssn-quiz-result-title">
            {first ? '首次作答' : '复习'} · {isCorrect ? '回答正确' : `正确答案是 ${options[correctIndex].label}`}
          </div>
          <p>{explanation}</p>
        </div>
      )}
    </div>
  );
}
