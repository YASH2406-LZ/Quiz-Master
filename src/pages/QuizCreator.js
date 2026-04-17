import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db } from '../firebase';
import { 
  collection, addDoc, doc, getDoc, getDocs, updateDoc, deleteDoc
} from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlinePlus, 
  HiOutlineTrash, 
  HiOutlineCheck,
  HiOutlineArrowLeft,
  HiOutlineSave
} from 'react-icons/hi';

export default function QuizCreator() {
  const { quizId } = useParams();
  const isEditing = Boolean(quizId);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [duration, setDuration] = useState(10);
  const [questions, setQuestions] = useState([
    { questionText: '', options: ['', '', '', ''], correctAnswer: '' }
  ]);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(isEditing);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isEditing) {
      fetchQuiz();
    }
  }, [quizId]);

  async function fetchQuiz() {
    try {
      setFetchLoading(true);
      const quizDoc = await getDoc(doc(db, 'quizzes', quizId));
      if (quizDoc.exists()) {
        const data = quizDoc.data();
        setTitle(data.title);
        setDuration(data.duration);

        const questionsSnap = await getDocs(collection(db, 'quizzes', quizId, 'questions'));
        const questionList = questionsSnap.docs.map(d => ({
          id: d.id,
          ...d.data()
        }));
        if (questionList.length > 0) {
          setQuestions(questionList);
        }
      }
    } catch (error) {
      console.error('Error fetching quiz:', error);
      setError('Failed to load quiz data');
    }
    setFetchLoading(false);
  }

  function addQuestion() {
    setQuestions([...questions, { questionText: '', options: ['', '', '', ''], correctAnswer: '' }]);
  }

  function removeQuestion(index) {
    if (questions.length <= 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  }

  function updateQuestion(index, field, value) {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  }

  function updateOption(questionIndex, optionIndex, value) {
    const updated = [...questions];
    updated[questionIndex].options[optionIndex] = value;
    setQuestions(updated);
  }

  function setCorrectAnswer(questionIndex, optionValue) {
    const updated = [...questions];
    updated[questionIndex].correctAnswer = optionValue;
    setQuestions(updated);
  }

  function validate() {
    if (!title.trim()) return 'Please enter a quiz title';
    if (duration < 1) return 'Duration must be at least 1 minute';
    
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.questionText.trim()) return `Question ${i + 1} text is empty`;
      for (let j = 0; j < q.options.length; j++) {
        if (!q.options[j].trim()) return `Question ${i + 1}, Option ${j + 1} is empty`;
      }
      if (!q.correctAnswer.trim()) return `Please select a correct answer for Question ${i + 1}`;
    }
    return '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setError('');
      setLoading(true);

      if (isEditing) {
        // Update quiz
        await updateDoc(doc(db, 'quizzes', quizId), {
          title,
          duration: Number(duration),
          updatedAt: new Date().toISOString()
        });

        // Delete old questions
        const oldQuestions = await getDocs(collection(db, 'quizzes', quizId, 'questions'));
        for (const qDoc of oldQuestions.docs) {
          await deleteDoc(doc(db, 'quizzes', quizId, 'questions', qDoc.id));
        }

        // Add updated questions
        for (const q of questions) {
          await addDoc(collection(db, 'quizzes', quizId, 'questions'), {
            questionText: q.questionText,
            options: q.options,
            correctAnswer: q.correctAnswer
          });
        }

        setSuccess('Quiz updated successfully!');
      } else {
        // Create new quiz
        const quizRef = await addDoc(collection(db, 'quizzes'), {
          title,
          duration: Number(duration),
          createdAt: new Date().toISOString()
        });

        // Add questions
        for (const q of questions) {
          await addDoc(collection(db, 'quizzes', quizRef.id, 'questions'), {
            questionText: q.questionText,
            options: q.options,
            correctAnswer: q.correctAnswer
          });
        }

        setSuccess('Quiz created successfully!');
      }

      setTimeout(() => navigate('/admin'), 1500);
    } catch (error) {
      console.error('Error saving quiz:', error);
      setError('Failed to save quiz. Please try again.');
    }
    setLoading(false);
  }

  if (fetchLoading) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading quiz data...</p>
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
          <div className="page-header">
            <div>
              <button className="btn btn-ghost btn-back" onClick={() => navigate('/admin')}>
                <HiOutlineArrowLeft /> Back to Dashboard
              </button>
              <h1 className="page-title">{isEditing ? 'Edit Quiz' : 'Create New Quiz'}</h1>
              <p className="page-subtitle">
                {isEditing ? 'Modify your quiz details and questions' : 'Set up a new quiz with questions and answers'}
              </p>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <form onSubmit={handleSubmit} className="quiz-form">
            <div className="form-card">
              <h2 className="form-card-title">Quiz Details</h2>
              <div className="form-row">
                <div className="form-group flex-grow">
                  <label htmlFor="quizTitle">Quiz Title</label>
                  <input
                    id="quizTitle"
                    type="text"
                    placeholder="Enter quiz title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="form-input"
                  />
                </div>
                <div className="form-group" style={{ minWidth: '160px' }}>
                  <label htmlFor="duration">Duration (minutes)</label>
                  <input
                    id="duration"
                    type="number"
                    min="1"
                    max="180"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>
            </div>

            <div className="questions-section">
              <div className="questions-header">
                <h2>Questions ({questions.length})</h2>
                <button type="button" className="btn btn-secondary" onClick={addQuestion}>
                  <HiOutlinePlus /> Add Question
                </button>
              </div>

              {questions.map((q, qIndex) => (
                <div key={qIndex} className="question-card">
                  <div className="question-card-header">
                    <span className="question-number">Question {qIndex + 1}</span>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn icon-btn-delete"
                        onClick={() => removeQuestion(qIndex)}
                        title="Remove question"
                      >
                        <HiOutlineTrash />
                      </button>
                    )}
                  </div>

                  <div className="form-group">
                    <label>Question Text</label>
                    <textarea
                      placeholder="Enter your question"
                      value={q.questionText}
                      onChange={(e) => updateQuestion(qIndex, 'questionText', e.target.value)}
                      className="form-textarea"
                      rows="2"
                    />
                  </div>

                  <div className="options-grid">
                    {q.options.map((option, oIndex) => (
                      <div key={oIndex} className="option-item">
                        <div 
                          className={`option-radio ${q.correctAnswer === option && option ? 'option-radio-selected' : ''}`}
                          onClick={() => option && setCorrectAnswer(qIndex, option)}
                          title="Mark as correct answer"
                        >
                          {q.correctAnswer === option && option ? <HiOutlineCheck /> : <span className="option-letter">{String.fromCharCode(65 + oIndex)}</span>}
                        </div>
                        <input
                          type="text"
                          placeholder={`Option ${String.fromCharCode(65 + oIndex)}`}
                          value={option}
                          onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                          className="form-input option-input"
                        />
                      </div>
                    ))}
                  </div>
                  {q.correctAnswer && (
                    <div className="correct-answer-badge">
                      <HiOutlineCheck /> Correct: {q.correctAnswer}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-ghost" onClick={() => navigate('/admin')}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                {loading ? (
                  <span className="btn-loading">
                    <span className="spinner-small"></span>
                    {isEditing ? 'Updating...' : 'Creating...'}
                  </span>
                ) : (
                  <>
                    <HiOutlineSave />
                    {isEditing ? 'Update Quiz' : 'Create Quiz'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
