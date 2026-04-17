import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import Navbar from '../components/Navbar';
import { 
  HiOutlineArrowLeft,
  HiOutlineChartBar,
  HiOutlineSearch,
  HiOutlineCollection,
  HiOutlineDownload
} from 'react-icons/hi';

export default function AdminResults() {
  const [results, setResults] = useState([]);
  const [filteredResults, setFilteredResults] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchResults();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === '') {
      setFilteredResults(results);
    } else {
      const term = searchTerm.toLowerCase();
      setFilteredResults(
        results.filter(
          r =>
            r.studentName?.toLowerCase().includes(term) ||
            r.studentEmail?.toLowerCase().includes(term) ||
            r.quizTitle?.toLowerCase().includes(term)
        )
      );
    }
  }, [searchTerm, results]);

  async function fetchResults() {
    try {
      setLoading(true);
      const q = query(collection(db, 'results'), orderBy('submittedAt', 'desc'));
      const snapshot = await getDocs(q);
      const resultList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setResults(resultList);
      setFilteredResults(resultList);
    } catch (error) {
      console.error('Error fetching results:', error);
    }
    setLoading(false);
  }

  function exportCSV() {
    const headers = ['Student Name', 'Email', 'Quiz Title', 'Score', 'Total', 'Percentage', 'Date'];
    const rows = filteredResults.map(r => [
      r.studentName || 'Unknown',
      r.studentEmail,
      r.quizTitle,
      r.score,
      r.total,
      `${Math.round((r.score / r.total) * 100)}%`,
      new Date(r.submittedAt).toLocaleString()
    ]);

    const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'quiz_results.csv';
    a.click();
    URL.revokeObjectURL(url);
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
              <h1 className="page-title">
                <HiOutlineChartBar className="page-title-icon" />
                Results Management
              </h1>
              <p className="page-subtitle">View all student quiz submissions</p>
            </div>
            <div className="page-actions">
              <button className="btn btn-secondary" onClick={exportCSV} disabled={filteredResults.length === 0}>
                <HiOutlineDownload /> Export CSV
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="search-bar">
            <HiOutlineSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search by student name, email, or quiz title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>

          {loading ? (
            <div className="loading-container">
              <div className="loading-spinner"></div>
              <p>Loading results...</p>
            </div>
          ) : filteredResults.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">
                <HiOutlineCollection />
              </div>
              <h3>{searchTerm ? 'No Matching Results' : 'No Results Yet'}</h3>
              <p>{searchTerm ? 'Try a different search term' : 'Results will appear here when students complete quizzes'}</p>
            </div>
          ) : (
            <div className="results-table-wrapper">
              <table className="results-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Student Name</th>
                    <th>Email</th>
                    <th>Quiz Title</th>
                    <th>Score</th>
                    <th>Percentage</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredResults.map((result, index) => {
                    const pct = Math.round((result.score / result.total) * 100);
                    return (
                      <tr key={result.id}>
                        <td>{index + 1}</td>
                        <td>
                          <div className="table-user">
                            <div className="table-avatar">
                              {(result.studentName || 'U')[0].toUpperCase()}
                            </div>
                            {result.studentName || 'Unknown'}
                          </div>
                        </td>
                        <td>{result.studentEmail}</td>
                        <td><strong>{result.quizTitle}</strong></td>
                        <td>{result.score}/{result.total}</td>
                        <td>
                          <span className={`percentage-badge ${pct >= 80 ? 'pct-high' : pct >= 50 ? 'pct-mid' : 'pct-low'}`}>
                            {pct}%
                          </span>
                        </td>
                        <td>
                          {new Date(result.submittedAt).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Summary Stats */}
          {!loading && filteredResults.length > 0 && (
            <div className="results-summary">
              <div className="summary-stat">
                <span className="summary-label">Total Submissions</span>
                <span className="summary-value">{filteredResults.length}</span>
              </div>
              <div className="summary-stat">
                <span className="summary-label">Average Score</span>
                <span className="summary-value">
                  {Math.round(
                    filteredResults.reduce((acc, r) => acc + (r.score / r.total) * 100, 0) /
                    filteredResults.length
                  )}%
                </span>
              </div>
              <div className="summary-stat">
                <span className="summary-label">Highest Score</span>
                <span className="summary-value">
                  {Math.max(...filteredResults.map(r => Math.round((r.score / r.total) * 100)))}%
                </span>
              </div>
              <div className="summary-stat">
                <span className="summary-label">Pass Rate (≥50%)</span>
                <span className="summary-value">
                  {Math.round(
                    (filteredResults.filter(r => (r.score / r.total) >= 0.5).length / filteredResults.length) * 100
                  )}%
                </span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
