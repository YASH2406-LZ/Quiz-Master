import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { doc, getDoc, getDocs, collection, addDoc, query, where } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlineClock, 
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineCheck,
  HiOutlineExclamation
} from 'react-icons/hi';

export default function QuizAttempt() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [alreadyAttempted, setAlreadyAttempted] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const hasSubmitted = useRef(false);

  useEffect(() => {
    checkAndLoadQuiz();
  }, [quizId]);

  async function checkAndLoadQuiz() {
    try {
      setLoading(true);

      // Check if already attempted
      const resultsSnap = await getDocs(
        query(
          collection(db, 'results'),
          where('studentId', '==', currentUser.uid),
          where('quizId', '==', quizId)
        )
      );

      if (!resultsSnap.empty) {
        setAlreadyAttempted(true);
        setLoading(false);
        return;
      }

      // Load quiz
      const quizDoc = await getDoc(doc(db, 'quizzes', quizId));
      if (!quizDoc.exists()) {
        navigate('/student');
        return;
      }

      const quizData = { id: quizDoc.id, ...quizDoc.data() };
      setQuiz(quizData);
      setTimeLeft(quizData.duration * 60); // Convert minutes to seconds

      // Load questions
      const questionsSnap = await getDocs(collection(db, 'quizzes', quizId, 'questions'));
      const questionList = questionsSnap.docs.map(d => ({
        id: d.id,
        ...d.data()
      }));
      setQuestions(questionList);
    } catch (error) {
      console.error('Error loading quiz:', error);
    }
    setLoading(false);
  }

  const submitQuiz = useCallback(async (finalAnswers) => {
    if (hasSubmitted.current) return;
    hasSubmitted.current = true;

    try {
      setSubmitting(true);
      const answersToUse = finalAnswers || answers;

      // Calculate score
      let score = 0;
      const answeredQuestions = [];

      questions.forEach((q) => {
        const studentAnswer = answersToUse[q.id] || '';
        const isCorrect = studentAnswer === q.correctAnswer;
        if (isCorrect) score++;
        answeredQuestions.push({
          questionId: q.id,
          questionText: q.questionText,
          options: q.options,
          correctAnswer: q.correctAnswer,
          studentAnswer,
          isCorrect
        });
      });

      // Store result
      const resultRef = await addDoc(collection(db, 'results'), {
        studentId: currentUser.uid,
        studentEmail: currentUser.email,
        studentName: currentUser.displayName || 'Unknown',
        quizId,
        quizTitle: quiz.title,
        score,
        total: questions.length,
        answers: answeredQuestions,
        submittedAt: new Date().toISOString()
      });

      navigate(`/student/result/${resultRef.id}`);
    } catch (error) {
      console.error('Error submitting quiz:', error);
      hasSubmitted.current = false;
      setSubmitting(false);
    }
  }, [answers, questions, quiz, currentUser, quizId, navigate]);

  // Timer
  useEffect(() => {
    if (loading || alreadyAttempted || !quiz || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Auto-submit when time runs out
          submitQuiz(answers);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, alreadyAttempted, quiz, submitQuiz]);

  function selectAnswer(questionId, answer) {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  }

  function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  function getTimerClass() {
    if (timeLeft <= 60) return 'timer-critical';
    if (timeLeft <= 300) return 'timer-warning';
    return 'timer-normal';
  }

  if (loading) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading quiz...</p>
          </div>
        </main>
      </div>
    );
  }

  if (alreadyAttempted) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="container">
            <div className="empty-state">
              <div className="empty-state-icon warning">
                <HiOutlineExclamation />
              </div>
              <h3>Already Attempted</h3>
              <p>You have already attempted this quiz. You cannot retake it.</p>
              <button className="btn btn-primary" onClick={() => navigate('/student')}>
                Back to Dashboard
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (submitting) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Submitting your answers...</p>
          </div>
        </main>
      </div>
    );
  }

  const currentQ = questions[currentQuestion];
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="main-content">
        <div className="container quiz-attempt-container">
          {/* Quiz Header Bar */}
          <div className="quiz-attempt-header">
            <div className="quiz-attempt-title">
              <h2>{quiz?.title}</h2>
              <span className="quiz-progress-text">
                {answeredCount} of {questions.length} answered
              </span>
            </div>
            <div className={`quiz-timer ${getTimerClass()}`}>
              <HiOutlineClock />
              <span>{formatTime(timeLeft)}</span>
            </div>
          </div>

          {/* Question Navigation Dots */}
          <div className="question-nav-dots">
            {questions.map((q, index) => (
              <button
                key={q.id}
                className={`nav-dot ${index === currentQuestion ? 'nav-dot-active' : ''} ${answers[q.id] ? 'nav-dot-answered' : ''}`}
                onClick={() => setCurrentQuestion(index)}
              >
                {index + 1}
              </button>
            ))}
          </div>

          {/* Current Question */}
          {currentQ && (
            <div className="question-display">
              <div className="question-header">
                <span className="question-label">Question {currentQuestion + 1} of {questions.length}</span>
              </div>
              <h3 className="question-text">{currentQ.questionText}</h3>

              <div className="answer-options">
                {currentQ.options.map((option, index) => (
                  <button
                    key={index}
                    className={`answer-option ${answers[currentQ.id] === option ? 'answer-option-selected' : ''}`}
                    onClick={() => selectAnswer(currentQ.id, option)}
                  >
                    <span className="answer-letter">{String.fromCharCode(65 + index)}</span>
                    <span className="answer-text">{option}</span>
                    {answers[currentQ.id] === option && (
                      <HiOutlineCheck className="answer-check" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Navigation */}
          <div className="quiz-attempt-footer">
            <button
              className="btn btn-ghost"
              disabled={currentQuestion === 0}
              onClick={() => setCurrentQuestion(currentQuestion - 1)}
            >
              <HiOutlineChevronLeft /> Previous
            </button>

            {currentQuestion === questions.length - 1 ? (
              <button
                className="btn btn-primary btn-lg"
                onClick={() => setShowConfirmSubmit(true)}
              >
                <HiOutlineCheck /> Submit Quiz
              </button>
            ) : (
              <button
                className="btn btn-primary"
                onClick={() => setCurrentQuestion(currentQuestion + 1)}
              >
                Next <HiOutlineChevronRight />
              </button>
            )}
          </div>

          {/* Submit Confirmation Modal */}
          {showConfirmSubmit && (
            <div className="modal-overlay" onClick={() => setShowConfirmSubmit(false)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h3>Submit Quiz?</h3>
                <p>
                  You have answered <strong>{answeredCount}</strong> out of <strong>{questions.length}</strong> questions.
                  {answeredCount < questions.length && (
                    <span className="modal-warning"> Some questions are unanswered!</span>
                  )}
                </p>
                <div className="modal-actions">
                  <button className="btn btn-ghost" onClick={() => setShowConfirmSubmit(false)}>
                    Review Answers
                  </button>
                  <button className="btn btn-primary" onClick={() => submitQuiz(answers)}>
                    Confirm Submit
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
