import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { collection, getDocs, query, where, orderBy, onSnapshot } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlinePlay, 
  HiOutlineClock, 
  HiOutlineClipboardList,
  HiOutlineCheckCircle,
  HiOutlineBan,
  HiOutlineCollection,
  HiOutlineChartBar,
  HiOutlineTrendingUp,
  HiOutlineAcademicCap,
  HiOutlineStar,
  HiOutlineEye,
  HiOutlineLightningBolt,
  HiOutlineCalendar
} from 'react-icons/hi';

export default function StudentDashboard() {
  const [quizzes, setQuizzes] = useState([]);
  const [myResults, setMyResults] = useState([]);
  const [allResults, setAllResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('quizzes');
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  async function fetchInitialData() {
    try {
      setLoading(true);

      // 1. Fetch quizzes
      const quizzesSnap = await getDocs(query(collection(db, 'quizzes'), orderBy('createdAt', 'desc')));
      const quizList = [];
      for (const docSnap of quizzesSnap.docs) {
        const questionsSnap = await getDocs(collection(db, 'quizzes', docSnap.id, 'questions'));
        quizList.push({ id: docSnap.id, ...docSnap.data(), questionCount: questionsSnap.size });
      }
      setQuizzes(quizList);

      // 2. Fetch my results
      const myResultsSnap = await getDocs(
        query(collection(db, 'results'), where('studentId', '==', currentUser.uid), orderBy('submittedAt', 'desc'))
      );
      setMyResults(myResultsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

      // 3. Fetch all results (for leaderboards)
      const allResultsSnap = await getDocs(query(collection(db, 'results'), orderBy('submittedAt', 'desc')));
      setAllResults(allResultsSnap.docs.map(d => ({ id: d.id, ...d.data() })));

    } catch (error) {
      console.error('Error fetching initial data:', error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let isMounted = true;
    let unsubMyResults = () => {};
    let unsubAllResults = () => {};

    fetchInitialData().then(() => {
      if (!isMounted) return;

      // After initial data is loaded and displayed, attach real-time listeners for updates
      unsubMyResults = onSnapshot(
        query(collection(db, 'results'), where('studentId', '==', currentUser.uid), orderBy('submittedAt', 'desc')),
        (snapshot) => {
          if (isMounted) setMyResults(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        (err) => console.error('My results listener error:', err)
      );

      unsubAllResults = onSnapshot(
        query(collection(db, 'results'), orderBy('submittedAt', 'desc')),
        (snapshot) => {
          if (isMounted) setAllResults(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        },
        (err) => console.error('All results listener error:', err)
      );
    });

    return () => {
      isMounted = false;
      unsubMyResults();
      unsubAllResults();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function isAttempted(quizId) {
    return myResults.some(r => r.quizId === quizId);
  }

  function getMyQuizResult(quizId) {
    return myResults.find(r => r.quizId === quizId);
  }

  // My Stats
  const quizzesAttempted = myResults.length;
  const myAvgScore = myResults.length > 0
    ? Math.round(myResults.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) / myResults.length)
    : 0;
  const myBestScore = myResults.length > 0
    ? Math.max(...myResults.map(r => Math.round((r.score / r.total) * 100)))
    : 0;
  const myPassRate = myResults.length > 0
    ? Math.round((myResults.filter(r => (r.score / r.total) >= 0.5).length / myResults.length) * 100)
    : 0;

  // Get leaderboard for a quiz (top 5)
  function getQuizLeaderboard(quizId) {
    const qResults = allResults.filter(r => r.quizId === quizId);
    const sorted = [...qResults].sort((a, b) => (b.score / b.total) - (a.score / a.total));
    return sorted.slice(0, 5);
  }

  // Get my rank in a quiz
  function getMyRank(quizId) {
    const qResults = allResults.filter(r => r.quizId === quizId);
    const sorted = [...qResults].sort((a, b) => (b.score / b.total) - (a.score / a.total));
    const myIndex = sorted.findIndex(r => r.studentId === currentUser.uid);
    return myIndex >= 0 ? myIndex + 1 : null;
  }

  // Overall leaderboard (by average score)
  function getOverallLeaderboard() {
    const studentScores = {};
    allResults.forEach(r => {
      if (!studentScores[r.studentId]) {
        studentScores[r.studentId] = {
          studentName: r.studentName || r.studentEmail,
          studentId: r.studentId,
          scores: [],
          totalQuizzes: 0
        };
      }
      studentScores[r.studentId].scores.push((r.score / r.total) * 100);
      studentScores[r.studentId].totalQuizzes++;
    });

    return Object.values(studentScores)
      .map(s => ({
        ...s,
        avgScore: Math.round(s.scores.reduce((a, b) => a + b, 0) / s.scores.length)
      }))
      .sort((a, b) => b.avgScore - a.avgScore)
      .slice(0, 10);
  }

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
                <HiOutlineAcademicCap className="page-title-icon" />
                Student Dashboard
              </h1>
              <p className="page-subtitle">Welcome back, {currentUser.displayName || 'Student'}!</p>
            </div>
          </div>

          {/* My Stats */}
          <div className="stats-grid">
            <div className="stat-card stat-card-purple">
              <div className="stat-card-icon"><HiOutlineClipboardList /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{quizzesAttempted}</span>
                <span className="stat-card-label">Quizzes Taken</span>
              </div>
            </div>
            <div className="stat-card stat-card-blue">
              <div className="stat-card-icon"><HiOutlineTrendingUp /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{myAvgScore}%</span>
                <span className="stat-card-label">Avg Score</span>
              </div>
            </div>
            <div className="stat-card stat-card-green">
              <div className="stat-card-icon"><HiOutlineLightningBolt /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{myBestScore}%</span>
                <span className="stat-card-label">Best Score</span>
              </div>
            </div>
            <div className="stat-card stat-card-amber">
              <div className="stat-card-icon"><HiOutlineCheckCircle /></div>
              <div className="stat-card-info">
                <span className="stat-card-value">{myPassRate}%</span>
                <span className="stat-card-label">Pass Rate</span>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="dashboard-tabs">
            <button 
              className={`tab-btn ${activeTab === 'quizzes' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('quizzes')}
            >
              <HiOutlineClipboardList /> Available Quizzes
            </button>
            <button 
              className={`tab-btn ${activeTab === 'results' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('results')}
            >
              <HiOutlineChartBar /> My Results
            </button>
            <button 
              className={`tab-btn ${activeTab === 'leaderboard' ? 'tab-active' : ''}`}
              onClick={() => setActiveTab('leaderboard')}
            >
              <HiOutlineStar /> Leaderboards
            </button>
          </div>

          {/* TAB: Available Quizzes */}
          {activeTab === 'quizzes' && (
            <>
              {quizzes.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon"><HiOutlineCollection /></div>
                  <h3>No Quizzes Available</h3>
                  <p>Check back later for new quizzes</p>
                </div>
              ) : (
                <div className="quiz-grid">
                  {quizzes.map((quiz) => {
                    const attempted = isAttempted(quiz.id);
                    const myResult = getMyQuizResult(quiz.id);
                    const leaderboard = getQuizLeaderboard(quiz.id);
                    const myRank = getMyRank(quiz.id);
                    const pct = myResult ? Math.round((myResult.score / myResult.total) * 100) : 0;
                    
                    return (
                      <div key={quiz.id} className={`quiz-card ${attempted ? 'quiz-card-completed' : ''}`}>
                        <div className="quiz-card-header">
                          <h3 className="quiz-card-title">{quiz.title}</h3>
                          {attempted && (
                            <div className="attempted-badge">
                              <HiOutlineCheckCircle /> Done
                            </div>
                          )}
                        </div>
                        <div className="quiz-card-body">
                          <div className="quiz-card-stats">
                            <div className="quiz-stat"><HiOutlineClipboardList /><span>{quiz.questionCount} Questions</span></div>
                            <div className="quiz-stat"><HiOutlineClock /><span>{quiz.duration} Min</span></div>
                          </div>

                          {/* My Score (if attempted) */}
                          {attempted && myResult && (
                            <div className={`my-score-display ${pct >= 80 ? 'my-score-high' : pct >= 50 ? 'my-score-mid' : 'my-score-low'}`}>
                              <div className="my-score-left">
                                <span className="my-score-label">Your Score</span>
                                <span className="my-score-value">{myResult.score}/{myResult.total} ({pct}%)</span>
                              </div>
                              {myRank && (
                                <div className="my-rank">
                                  <span className="my-rank-num">#{myRank}</span>
                                  <span className="my-rank-label">Rank</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Mini Leaderboard */}
                          {leaderboard.length > 0 && (
                            <div className="mini-leaderboard">
                              <div className="mini-leaderboard-title">
                                <HiOutlineStar /> Top Scorers
                              </div>
                              {leaderboard.slice(0, 3).map((entry, idx) => {
                                const ePct = Math.round((entry.score / entry.total) * 100);
                                const isMe = entry.studentId === currentUser.uid;
                                return (
                                  <div key={entry.id} className={`mini-lb-item ${isMe ? 'mini-lb-me' : ''}`}>
                                    <span className={`mini-lb-rank rank-${idx + 1}`}>
                                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'}
                                    </span>
                                    <span className="mini-lb-name">
                                      {isMe ? 'You' : (entry.studentName || 'Student')}
                                    </span>
                                    <span className="mini-lb-score">{ePct}%</span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          
                          {attempted ? (
                            <button 
                              className="btn btn-secondary btn-full"
                              onClick={() => navigate(`/student/result/${myResult.id}`)}
                            >
                              <HiOutlineEye /> View Result
                            </button>
                          ) : (
                            <button 
                              className="btn btn-primary btn-full"
                              onClick={() => navigate(`/student/quiz/${quiz.id}`)}
                            >
                              <HiOutlinePlay /> Start Quiz
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB: My Results */}
          {activeTab === 'results' && (
            <>
              {myResults.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon"><HiOutlineCollection /></div>
                  <h3>No Results Yet</h3>
                  <p>Complete a quiz to see your results here</p>
                  <button className="btn btn-primary" onClick={() => setActiveTab('quizzes')}>
                    Take a Quiz
                  </button>
                </div>
              ) : (
                <div className="results-list">
                  {myResults.map((result) => {
                    const pct = Math.round((result.score / result.total) * 100);
                    const rank = getMyRank(result.quizId);
                    const isPass = pct >= 50;
                    return (
                      <div key={result.id} className="result-list-card">
                        <div className="result-list-info">
                          <h3>{result.quizTitle}</h3>
                          <div className="result-list-meta">
                            <span className="result-list-date">
                              <HiOutlineCalendar />
                              {new Date(result.submittedAt).toLocaleDateString('en-US', {
                                year: 'numeric', month: 'short', day: 'numeric',
                                hour: '2-digit', minute: '2-digit'
                              })}
                            </span>
                            {rank && (
                              <span className="result-list-rank">
                                <HiOutlineStar /> Rank #{rank}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="result-list-score">
                          <div className={`result-list-badge ${isPass ? 'badge-pass' : 'badge-fail'}`}>
                            {isPass ? <HiOutlineCheckCircle /> : <HiOutlineBan />}
                            {result.score}/{result.total} ({pct}%)
                          </div>
                          <button 
                            className="btn btn-sm btn-secondary"
                            onClick={() => navigate(`/student/result/${result.id}`)}
                          >
                            <HiOutlineEye /> Details
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* TAB: Leaderboards */}
          {activeTab === 'leaderboard' && (
            <div className="leaderboard-tab">
              {/* Overall Leaderboard */}
              <div className="dashboard-card leaderboard-section">
                <div className="dashboard-card-header">
                  <h3><HiOutlineStar /> Overall Leaderboard</h3>
                </div>
                {(() => {
                  const overall = getOverallLeaderboard();
                  if (overall.length === 0) {
                    return <p className="dashboard-empty">No data yet</p>;
                  }
                  return (
                    <div className="leaderboard-list">
                      {overall.map((entry, idx) => {
                        const isMe = entry.studentId === currentUser.uid;
                        return (
                          <div key={entry.studentId} className={`lb-item ${isMe ? 'lb-item-me' : ''}`}>
                            <div className="lb-rank">
                              {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : 
                                <span className="lb-rank-num">{idx + 1}</span>
                              }
                            </div>
                            <div className="lb-avatar">
                              {entry.studentName[0].toUpperCase()}
                            </div>
                            <div className="lb-info">
                              <span className="lb-name">{isMe ? `${entry.studentName} (You)` : entry.studentName}</span>
                              <span className="lb-meta">{entry.totalQuizzes} quiz{entry.totalQuizzes !== 1 ? 'zes' : ''} completed</span>
                            </div>
                            <div className="lb-score">
                              <span className="lb-score-value">{entry.avgScore}%</span>
                              <span className="lb-score-label">avg</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Per-Quiz Leaderboards */}
              <div className="quiz-leaderboards-grid">
                {quizzes.map(quiz => {
                  const leaderboard = getQuizLeaderboard(quiz.id);
                  if (leaderboard.length === 0) return null;
                  return (
                    <div key={quiz.id} className="dashboard-card leaderboard-section">
                      <div className="dashboard-card-header">
                        <h3><HiOutlineClipboardList /> {quiz.title}</h3>
                      </div>
                      <div className="leaderboard-list">
                        {leaderboard.map((entry, idx) => {
                          const ePct = Math.round((entry.score / entry.total) * 100);
                          const isMe = entry.studentId === currentUser.uid;
                          return (
                            <div key={entry.id} className={`lb-item ${isMe ? 'lb-item-me' : ''}`}>
                              <div className="lb-rank">
                                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : 
                                  <span className="lb-rank-num">{idx + 1}</span>
                                }
                              </div>
                              <div className="lb-avatar">
                                {(entry.studentName || 'U')[0].toUpperCase()}
                              </div>
                              <div className="lb-info">
                                <span className="lb-name">{isMe ? 'You' : (entry.studentName || 'Student')}</span>
                                <span className="lb-meta">{entry.score}/{entry.total} correct</span>
                              </div>
                              <div className="lb-score">
                                <span className="lb-score-value">{ePct}%</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
