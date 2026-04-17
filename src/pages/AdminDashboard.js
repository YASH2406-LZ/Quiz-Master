import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, getDocs, deleteDoc, doc, query, orderBy, addDoc, onSnapshot } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlinePlus, 
  HiOutlinePencil, 
  HiOutlineTrash, 
  HiOutlineClipboardList,
  HiOutlineClock,
  HiOutlineCollection,
  HiOutlineChartBar,
  HiOutlineUsers,
  HiOutlineAcademicCap,
  HiOutlineCheckCircle,
  HiOutlineTrendingUp,
  HiOutlineEye,
  HiOutlineCalendar,
  HiOutlineRefresh
} from 'react-icons/hi';

export default function AdminDashboard() {
  const [quizzes, setQuizzes] = useState([]);
  const [results, setResults] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [selectedQuiz, setSelectedQuiz] = useState(null);
  const [creatingDummy, setCreatingDummy] = useState(false);
  const navigate = useNavigate();

  async function fetchInitialData() {
    try {
      setLoading(true);

      // 1. Fetch quizzes
      const quizSnap = await getDocs(query(collection(db, 'quizzes'), orderBy('createdAt', 'desc')));
      const quizList = [];
      for (const docSnap of quizSnap.docs) {
        const questionsSnap = await getDocs(collection(db, 'quizzes', docSnap.id, 'questions'));
        quizList.push({ id: docSnap.id, ...docSnap.data(), questionCount: questionsSnap.size });
      }
      setQuizzes(quizList);

      // 2. Fetch results
      const resultsSnap = await getDocs(query(collection(db, 'results'), orderBy('submittedAt', 'desc')));
      setResults(resultsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // 3. Fetch users
      const usersSnap = await getDocs(collection(db, 'users'));
      setUsers(usersSnap.docs.map(d => ({ id: d.id, ...d.data() })));

    } catch (error) {
      console.error('Error fetching initial data:', error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;
    let unsubResults = () => {};
    let unsubUsers = () => {};

    fetchInitialData().then(() => {
      if (!isMounted) return;

      // After initial data is loaded and displayed, attach real-time listeners for updates
      unsubResults = onSnapshot(
        query(collection(db, 'results'), orderBy('submittedAt', 'desc')),
        (snapshot) => {
          if (isMounted) setResults(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        (err) => console.error('Results listener error:', err)
      );

      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snapshot) => {
          if (isMounted) setUsers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        (err) => console.error('Users listener error:', err)
      );
    });

    return () => {
      isMounted = false;
      unsubResults();
      unsubUsers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDelete(quizId) {
    try {
      const questionsSnap = await getDocs(collection(db, 'quizzes', quizId, 'questions'));
      for (const questionDoc of questionsSnap.docs) {
        await deleteDoc(doc(db, 'quizzes', quizId, 'questions', questionDoc.id));
      }
      await deleteDoc(doc(db, 'quizzes', quizId));
      setQuizzes(quizzes.filter(q => q.id !== quizId));
      setDeleteConfirm(null);
    } catch (error) {
      console.error('Error deleting quiz:', error);
    }
  }

  async function createDummyQuiz() {
    try {
      setCreatingDummy(true);
      
      // 1. Create the quiz document
      const quizRef = await addDoc(collection(db, 'quizzes'), {
        title: 'Sample React & JavaScript Quiz',
        duration: '10', // 10 minutes
        createdAt: new Date().toISOString()
      });

      // 2. Add sample questions
      const sampleQuestions = [
        {
          questionText: 'What is React?',
          options: ['A UI Library', 'A Database', 'A Server Framework', 'An Operating System'],
          correctAnswer: 'A UI Library'
        },
        {
          questionText: 'Which keyword is used to declare a constant in JavaScript?',
          options: ['let', 'var', 'const', 'function'],
          correctAnswer: 'const'
        },
        {
          questionText: 'What hook is used to manage state in functional components?',
          options: ['useEffect', 'useState', 'useContext', 'useReducer'],
          correctAnswer: 'useState'
        }
      ];

      for (const q of sampleQuestions) {
        await addDoc(collection(db, 'quizzes', quizRef.id, 'questions'), q);
      }

      // 3. Refresh data so the new quiz appears immediately
      await fetchInitialData();
      
    } catch (error) {
      console.error('Error creating dummy quiz:', error);
      alert('Failed to create dummy quiz');
    }
    setCreatingDummy(false);
  }

  // Stats
  const totalStudents = users.filter(u => u.role === 'student').length;
  const totalSubmissions = results.length;
  const avgScore = results.length > 0 
    ? Math.round(results.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / results.length) 
    : 0;
  const passRate = results.length > 0
    ? Math.round((results.filter(r => (r.score / r.total) >= 0.5).length / results.length) * 100)
    : 0;

  // Per-quiz stats
  function getQuizResults(quizId) {
    return results.filter(r => r.quizId === quizId);
  }

  function getQuizTopScorer(quizId) {
    const qResults = getQuizResults(quizId);
    if (qResults.length === 0) return null;
    return qResults.reduce((best, r) => (r.score / r.total) > (best.score / best.total) ? r : best);
  }

  function getQuizAvgScore(quizId) {
    const qResults = getQuizResults(quizId);
    if (qResults.length === 0) return 0;
    return Math.round(qResults.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / qResults.length);
  }

  // Recent submissions (last 10)
  const recentSubmissions = results.slice(0, 10);

  if (loading) {
    return (
      <div className="page-wrapper">
        <Navbar />
        <main className="main-content">
          <div className="loading-container">
            <div className="loading-spinner"></div>
            <p>Loading dashboard...</p>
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
          {/* Header */}
          <div className="page-header">
            <div>
              <h1 className="page-title">
                <HiOutlineChartBar className="page-title-icon" />
                Admin Dashboard
              </h1>
              <p className="page-subtitle">Manage quizzes and monitor student performance</p>
            </div>
            <div className="page-actions">
              <button 
                className="btn btn-secondary" 
                onClick={createDummyQuiz}
                disabled={creatingDummy}
              >
                {creatingDummy ? "Creating..." : "Create Dummy Quiz"}
              </button>
              <button className="btn btn-primary" onClick={() => navigate('/admin/create-quiz')}>
                <HiOutlinePlus /> Create Quiz
              </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="stats-grid">
            <div className="stat-card stat-card-purple">
              <div className="stat-card-icon"><HiOutlineClipboardList /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{quizzes.length}</span>
                <span className="stat-card-label">Total Quizzes</span>
              </div>
            </div>
            <div className="stat-card stat-card-blue">
              <div className="stat-card-icon"><HiOutlineUsers /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{totalStudents}</span>
                <span className="stat-card-label">Students</span>
              </div>
            </div>
            <div className="stat-card stat-card-green">
              <div className="stat-card-icon"><HiOutlineCheckCircle /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{totalSubmissions}</span>
                <span className="stat-card-label">Submissions</span>
              </div>
            </div>
            <div className="stat-card stat-card-amber">
              <div className="stat-card-icon"><HiOutlineTrendingUp /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{avgScore}%</span>
                <span className="stat-card-label">Avg Score</span>
              </div>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="dashboard-tabs">
            <button 
              className={`tab-btn ${activeTab === 'overview' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              <HiOutlineChartBar /> Overview
            </button>
            <button 
              className={`tab-btn ${activeTab === 'quizzes' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('quizzes')}
            >
              <HiOutlineClipboardList /> Quizzes
            </button>
            <button 
              className={`tab-btn ${activeTab === 'submissions' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('submissions')}
            >
              <HiOutlineCheckCircle /> All Submissions
            </button>
            <button 
              className={`tab-btn ${activeTab === 'students' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('students')}
            >
              <HiOutlineUsers /> Students
            </button>
          </div>

          {/* TAB: Overview */}
          {activeTab === 'overview' && (
            <div className="dashboard-overview">
              <div className="dashboard-grid-2">
                {/* Recent Submissions */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <h3><HiOutlineCalendar /> Recent Submissions</h3>
                    <button className="btn btn-sm btn-ghost" onClick={() => setActiveTab('submissions')}>
                      View All
                    </button>
                  </div>
                  {recentSubmissions.length === 0 ? (
                    <p className="dashboard-empty">No submissions yet</p>
                  ) : (
                    <div className="submission-feed">
                      {recentSubmissions.map((sub) => {
                        const pct = Math.round((sub.score / sub.total) * 100);
                        return (
                          <div key={sub.id} className="feed-item">
                            <div className="feed-avatar">
                              {(sub.studentName || 'U')[0].toUpperCase()}
                            </div>
                            <div className="feed-info">
                              <span className="feed-name">{sub.studentName || 'Unknown'}</span>
                              <span className="feed-detail">
                                completed <strong>{sub.quizTitle}</strong>
                              </span>
                              <span className="feed-time">
                                {new Date(sub.submittedAt).toLocaleDateString('en-US', {
                                  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                                })}
                              </span>
                            </div>
                            <div className={`feed-score ${pct >= 80 ? 'feed-score-high' : pct >= 50 ? 'feed-score-mid' : 'feed-score-low'}`}>
                              {pct}%
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Quiz Performance Overview */}
                <div className="dashboard-card">
                  <div className="dashboard-card-header">
                    <h3><HiOutlineTrendingUp /> Quiz Performance</h3>
                  </div>
                  {quizzes.length === 0 ? (
                    <p className="dashboard-empty">No quizzes created yet</p>
                  ) : (
                    <div className="quiz-performance-list">
                      {quizzes.map((quiz) => {
                        const qResults = getQuizResults(quiz.id);
                        const avg = getQuizAvgScore(quiz.id);
                        const topScorer = getQuizTopScorer(quiz.id);
                        return (
                          <div key={quiz.id} className="perf-item" onClick={() => { setSelectedQuiz(quiz.id); setActiveTab('submissions'); }}>
                            <div className="perf-info">
                              <span className="perf-title">{quiz.title}</span>
                              <span className="perf-meta">
                                {qResults.length} attempt{qResults.length !== 1 ? 's' : ''} 
                                {topScorer && ` · Top: ${topScorer.studentName || topScorer.studentEmail}`}
                              </span>
                            </div>
                            <div className="perf-bar-container">
                              <div className="perf-bar">
                                <div 
                                  className={`perf-bar-fill ${avg >= 80 ? 'bar-high' : avg >= 50 ? 'bar-mid' : 'bar-low'}`}
                                  style={{ width: `${avg}%` }}
                                ></div>
                              </div>
                              <span className="perf-avg">{avg}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Pass Rate & Score Distribution */}
              <div className="dashboard-grid-3">
                <div className="dashboard-card dashboard-card-compact">
                  <span className="compact-label">Pass Rate (≥50%)</span>
                  <span className="compact-value compact-value-green">{passRate}%</span>
                </div>
                <div className="dashboard-card dashboard-card-compact">
                  <span className="compact-label">Highest Score</span>
                  <span className="compact-value compact-value-purple">
                    {results.length > 0 ? Math.max(...results.map(r => Math.round((r.score / r.total) * 100))) : 0}%
                  </span>
                </div>
                <div className="dashboard-card dashboard-card-compact">
                  <span className="compact-label">Lowest Score</span>
                  <span className="compact-value compact-value-red">
                    {results.length > 0 ? Math.min(...results.map(r => Math.round((r.score / r.total) * 100))) : 0}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* TAB: Quizzes */}
          {activeTab === 'quizzes' && (
            <>
              {quizzes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon"><HiOutlineCollection /></div>
                  <h3>No Quizzes Yet</h3>
                  <p>Create your first quiz to get started</p>
                  <button className="btn btn-primary" onClick={() => navigate('/admin/create-quiz')}>
                    <HiOutlinePlus /> Create Your First Quiz
                  </button>
                </div>
              ) : (
                <div className="quiz-grid">
                  {quizzes.map((quiz) => {
                    const qResults = getQuizResults(quiz.id);
                    const avg = getQuizAvgScore(quiz.id);
                    const topScorer = getQuizTopScorer(quiz.id);
                    return (
                      <div key={quiz.id} className="quiz-card quiz-card-admin">
                        <div className="quiz-card-header">
                          <h3 className="quiz-card-title">{quiz.title}</h3>
                          <div className="quiz-card-actions">
                            <button className="icon-btn icon-btn-edit" onClick={() => navigate(`/admin/edit-quiz/${quiz.id}`)} title="Edit"><HiOutlinePencil /></button>
                            <button className="icon-btn icon-btn-delete" onClick={() => setDeleteConfirm(quiz.id)} title="Delete"><HiOutlineTrash /></button>
                          </div>
                        </div>
                        <div className="quiz-card-body">
                          <div className="quiz-card-stats">
                            <div className="quiz-stat"><HiOutlineClipboardList /><span>{quiz.questionCount} Questions</span></div>
                            <div className="quiz-stat"><HiOutlineClock /><span>{quiz.duration} Minutes</span></div>
                          </div>
                          
                          {/* Quiz Analytics Mini */}
                          <div className="quiz-mini-analytics">
                            <div className="mini-stat">
                              <span className="mini-stat-val">{qResults.length}</span>
                              <span className="mini-stat-label">Attempts</span>
                            </div>
                            <div className="mini-stat">
                              <span className="mini-stat-val">{avg}%</span>
                              <span className="mini-stat-label">Avg Score</span>
                            </div>
                            <div className="mini-stat">
                              <span className="mini-stat-val">
                                {qResults.length > 0 ? Math.round((qResults.filter(r => (r.score / r.total) >= 0.5).length / qResults.length) * 100) : 0}%
                              </span>
                              <span className="mini-stat-label">Pass Rate</span>
                            </div>
                          </div>

                          {topScorer && (
                            <div className="quiz-top-scorer">
                              <HiOutlineAcademicCap />
                              <span>Top: <strong>{topScorer.studentName || topScorer.studentEmail}</strong> ({Math.round((topScorer.score / topScorer.total) * 100)}%)</span>
                            </div>
                          )}

                          <button 
                            className="btn btn-secondary btn-full btn-sm"
                            onClick={() => { setSelectedQuiz(quiz.id); setActiveTab('submissions'); }}
                            style={{ marginTop: '12px' }}
                          >
                            <HiOutlineEye /> View Submissions
                          </button>
                        </div>

                        {deleteConfirm === quiz.id && (
                          <div className="delete-confirm">
                            <p>Delete this quiz?</p>
                            <div className="delete-confirm-actions">
                              <button className="btn btn-sm btn-danger" onClick={() => handleDelete(quiz.id)}>Yes, Delete</button>
                              <button className="btn btn-sm btn-ghost" onClick={() => setDeleteConfirm(null)}>Cancel</button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB: All Submissions */}
          {activeTab === 'submissions' && (
            <div className="submissions-tab">
              {/* Quiz Filter */}
              <div className="filter-bar">
                <button 
                  className={`filter-chip ${!selectedQuiz ? 'filter-chip-active' : ''}`}
                  onClick={() => setSelectedQuiz(null)}
                >
                  All Quizzes
                </button>
                {quizzes.map(q => (
                  <button 
                    key={q.id}
                    className={`filter-chip ${selectedQuiz === q.id ? 'filter-chip-active' : ''}`}
                    onClick={() => setSelectedQuiz(selectedQuiz === q.id ? null : q.id)}
                  >
                    {q.title}
                  </button>
                ))}
              </div>

              {(() => {
                const filtered = selectedQuiz ? results.filter(r => r.quizId === selectedQuiz) : results;
                if (filtered.length === 0) {
                  return (
                    <div className="empty-state">
                      <div className="empty-state-icon"><HiOutlineCollection /></div>
                      <h3>No Submissions</h3>
                      <p>{selectedQuiz ? 'No one has attempted this quiz yet' : 'No submissions yet'}</p>
                    </div>
                  );
                }
                return (
                  <div className="results-table-wrapper">
                    <table className="results-table">
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Student</th>
                          <th>Email</th>
                          <th>Quiz</th>
                          <th>Score</th>
                          <th>Percentage</th>
                          <th>Status</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((r, i) => {
                          const pct = Math.round((r.score / r.total) * 100);
                          return (
                            <tr key={r.id}>
                              <td>{i + 1}</td>
                              <td>
                                <div className="table-user">
                                  <div className="table-avatar">{(r.studentName || 'U')[0].toUpperCase()}</div>
                                  {r.studentName || 'Unknown'}
                                </div>
                              </td>
                              <td className="text-muted">{r.studentEmail}</td>
                              <td><strong>{r.quizTitle}</strong></td>
                              <td>{r.score}/{r.total}</td>
                              <td>
                                <span className={`percentage-badge ${pct >= 80 ? 'pct-high' : pct >= 50 ? 'pct-mid' : 'pct-low'}`}>
                                  {pct}%
                                </span>
                              </td>
                              <td>
                                <span className={`status-pill ${pct >= 50 ? 'status-pill-pass' : 'status-pill-fail'}`}>
                                  {pct >= 50 ? 'Pass' : 'Fail'}
                                </span>
                              </td>
                              <td className="text-muted">
                                {new Date(r.submittedAt).toLocaleDateString('en-US', {
                                  month: 'short', day: 'numeric', year: 'numeric'
                                })}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB: Students */}
          {activeTab === 'students' && (
            <div className="students-tab">
              {users.filter(u => u.role === 'student').length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon"><HiOutlineUsers /></div>
                  <h3>No Students Registered</h3>
                  <p>Students will appear here after they register</p>
                </div>
              ) : (
                <div className="student-cards-grid">
                  {users.filter(u => u.role === 'student').map(student => {
                    const studentResults = results.filter(r => r.studentId === student.id);
                    const studentAvg = studentResults.length > 0
                      ? Math.round(studentResults.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / studentResults.length)
                      : 0;
                    const studentBest = studentResults.length > 0
                      ? Math.max(...studentResults.map(r => Math.round((r.score / r.total) * 100)))
                      : 0;
                    return (
                      <div key={student.id} className="student-card">
                        <div className="student-card-top">
                          <div className="student-card-avatar">
                            {(student.displayName || student.email || 'U')[0].toUpperCase()}
                          </div>
                          <div className="student-card-info">
                            <h4>{student.displayName || 'Unknown'}</h4>
                            <span className="text-muted">{student.email}</span>
                          </div>
                        </div>
                        <div className="student-card-stats">
                          <div className="student-stat">
                            <span className="student-stat-val">{studentResults.length}</span>
                            <span className="student-stat-label">Quizzes</span>
                          </div>
                          <div className="student-stat">
                            <span className="student-stat-val">{studentAvg}%</span>
                            <span className="student-stat-label">Avg Score</span>
                          </div>
                          <div className="student-stat">
                            <span className="student-stat-val">{studentBest}%</span>
                            <span className="student-stat-label">Best</span>
                          </div>
                        </div>
                        {/* Student's quiz list */}
                        {studentResults.length > 0 && (
                          <div className="student-quiz-list">
                            {studentResults.map(sr => {
                              const pct = Math.round((sr.score / sr.total) * 100);
                              return (
                                <div key={sr.id} className="student-quiz-item">
                                  <span className="student-quiz-name">{sr.quizTitle}</span>
                                  <span className={`percentage-badge-sm ${pct >= 80 ? 'pct-high' : pct >= 50 ? 'pct-mid' : 'pct-low'}`}>
                                    {pct}%
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
