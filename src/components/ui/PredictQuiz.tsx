import { useId, useState } from 'react';
import { markQuizSolved } from '../../lib/progress';

export interface QuizOption {
  label: string;
  text: string;
}

export interface PredictQuizProps {
  id?: string;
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
  const fallbackId = useId();
  const quizId = id ?? fallbackId;
  const [selected, setSelected] = useState<number | null>(null);
  const revealed = selected !== null;
  const isCorrect = selected === correctIndex;

  const handleSelect = (idx: number) => {
    setSelected(idx);
    if (idx === correctIndex) {
      markQuizSolved(quizId);
    }
  };

  return (
    <div className="ssn-card ssn-quiz not-content">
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
        <div className={`ssn-quiz-result ${isCorrect ? 'is-correct' : 'is-hint'}`}>
          <div className="ssn-quiz-result-title">
            {isCorrect ? '判断准确' : '再核对一下真实机制'}
          </div>
          <p>{explanation}</p>
        </div>
      )}
    </div>
  );
}
