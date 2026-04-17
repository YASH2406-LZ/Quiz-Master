import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlineCheckCircle, 
  HiOutlineXCircle, 
  HiOutlineArrowLeft,
  HiOutlineStar,
  HiOutlineClipboardCheck
} from 'react-icons/hi';

export default function ResultPage() {
  const { resultId } = useParams();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchResult();
  }, [resultId]);

  async function fetchResult() {
    try {
      setLoading(true);
      const resultDoc = await getDoc(doc(db, 'results', resultId));
      if (resultDoc.exists()) {
        setResult({ id: resultDoc.id, ...resultDoc.data() });
      }
    } catch (error) {
      console.error('Error fetching result:', error);
    }
    setLoading(false);
  }

  function getScorePercentage() {
    if (!result) return 0;
    return Math.round((result.score / result.total) * 100);
  }

  function getScoreClass() {
    const pct = getScorePercentage();
    if (pct >= 80) return 'score-excellent';
    if (pct >= 60) return 'score-good';
    if (pct >= 40) return 'score-average';
    return 'score-poor';
  }

  function getScoreMessage() {
    const pct = getScorePercentage();
    if (pct === 100) return 'Perfect Score! 🎉';
    if (pct >= 80) return 'Excellent Work! 🌟';
    if (pct >= 60) return 'Good Job! 👍';
    if (pct >= 40) return 'Keep Practicing! 💪';
    return 'Need Improvement 📚';
  }

  if (loading) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading results...</p>
          </div>
        </main>
      </div>
    );
  }

  if (!result) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="container">
            <div className="empty-state">
              <h3>Result Not Found</h3>
              <button className="btn btn-primary" onClick={() => navigate('/student')}>
                Back to Dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="main-content">
        <div className="container">
          <button className="btn btn-ghost btn-back" onClick={() => navigate('/student')}>
            <HiOutlineArrowLeft /> Back to Dashboard
          </button>

          {/* Score Hero */}
          <div className={`result-hero ${getScoreClass()}`}>
            <div className="result-hero-icon">
              <HiOutlineStar />
            </div>
            <h1 className="result-quiz-title">{result.quizTitle}</h1>
            <div className="result-score-circle">
              <div className="score-number">{getScorePercentage()}%</div>
              <div className="score-fraction">{result.score} / {result.total}</div>
            </div>
            <p className="result-message">{getScoreMessage()}</p>
          </div>

          {/* Answer Review */}
          <div className="result-review">
            <h2 className="result-review-title">
              <HiOutlineClipboardCheck /> Answer Review
            </h2>
            
            <div className="result-answers">
              {result.answers && result.answers.map((answer, index) => (
                <div key={index} className={`result-answer-card ${answer.isCorrect ? 'result-correct' : 'result-incorrect'}`}>
                  <div className="result-answer-header">
                    <span className="result-question-num">Q{index + 1}</span>
                    <span className={`result-status ${answer.isCorrect ? 'status-correct' : 'status-incorrect'}`}>
                      {answer.isCorrect ? (
                        <><HiOutlineCheckCircle /> Correct</>
                      ) : (
                        <><HiOutlineXCircle /> Incorrect</>
                      )}
                    </span>
                  </div>
                  <p className="result-question-text">{answer.questionText}</p>
                  
                  <div className="result-options">
                    {answer.options.map((option, oIndex) => {
                      let optClass = 'result-option';
                      if (option === answer.correctAnswer) optClass += ' result-option-correct';
                      if (option === answer.studentAnswer && !answer.isCorrect) optClass += ' result-option-wrong';
                      if (option === answer.studentAnswer && answer.isCorrect) optClass += ' result-option-correct';

                      return (
                        <div key={oIndex} className={optClass}>
                          <span className="result-option-letter">{String.fromCharCode(65 + oIndex)}</span>
                          <span>{option}</span>
                          {option === answer.correctAnswer && (
                            <HiOutlineCheckCircle className="result-option-icon correct" />
                          )}
                          {option === answer.studentAnswer && option !== answer.correctAnswer && (
                            <HiOutlineXCircle className="result-option-icon wrong" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!answer.isCorrect && (
                    <div className="result-correction">
                      <strong>Your answer:</strong> {answer.studentAnswer || 'Not answered'} | 
                      <strong> Correct answer:</strong> {answer.correctAnswer}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
