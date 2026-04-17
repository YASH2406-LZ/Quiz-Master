import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlineArrowLeft,
  HiOutlineClipboardCheck,
  HiOutlineEye,
  HiOutlineCollection,
  HiOutlineCheckCircle,
  HiOutlineXCircle
} from 'react-icons/hi';

export default function StudentResults() {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    fetchResults();
  }, []);

  async function fetchResults() {
    try {
      setLoading(true);
      const q = query(
        collection(db, 'results'),
        where('studentId', '==', currentUser.uid),
        orderBy('submittedAt', 'desc')
      );
      const snapshot = await getDocs(q);
      setResults(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.error('Error fetching results:', error);
    }
    setLoading(false);
  }

  return (
    <div className="page-wrapper">
      <Navbar />
      <main className="main-content">
        <div className="container">
          <div className="page-header">
            <div>
              <button className="btn btn-ghost btn-back" onClick={() => navigate('/student')}>
                <HiOutlineArrowLeft /> Back to Dashboard
              </button>
              <h1 className="page-title">
                <HiOutlineClipboardCheck className="page-title-icon" />
                My Results
              </h1>
              <p className="page-subtitle">View your quiz performance history</p>
            </div>
          </div>

          {loading ? (
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading results...</p>
            </div>
          ) : results.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <HiOutlineCollection />
              </div>
              <h3>No Results Yet</h3>
              <p>Complete a quiz to see your results here</p>
              <button className="btn btn-primary" onClick={() => navigate('/student')}>
                Take a Quiz
              </button>
            </div>
          ) : (
            <div className="results-list">
              {results.map((result) => {
                const pct = Math.round((result.score / result.total) * 100);
                const isPass = pct >= 50;
                return (
                  <div key={result.id} className="result-list-card">
                    <div className="result-list-info">
                      <h3>{result.quizTitle}</h3>
                      <span className="result-list-date">
                        {new Date(result.submittedAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <div className="result-list-score">
                      <div className={`result-list-badge ${isPass ? 'badge-pass' : 'badge-fail'}`}>
                        {isPass ? <HiOutlineCheckCircle /> : <HiOutlineXCircle />}
                        {result.score}/{result.total} ({pct}%)
                      </div>
                      <button 
                        className="btn btn-sm btn-secondary"
                        onClick={() => navigate(`/student/result/${result.id}`)}
                      >
                        <HiOutlineEye /> View Details
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
