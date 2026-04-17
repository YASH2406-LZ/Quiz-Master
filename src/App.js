import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import PrivateRoute from './components/PrivateRoute';
import Login from './pages/Login';
import Register from './pages/Register';
import RedirectHandler from './pages/RedirectHandler';
import AdminDashboard from './pages/AdminDashboard';
import QuizCreator from './pages/QuizCreator';
import AdminResults from './pages/AdminResults';
import StudentDashboard from './pages/StudentDashboard';
import QuizAttempt from './pages/QuizAttempt';
import ResultPage from './pages/ResultPage';
import StudentResults from './pages/StudentResults';
import './App.css';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/redirect" element={<RedirectHandler />} />

          {/* Admin Routes */}
          <Route path="/admin" element={
            <PrivateRoute requiredRole="admin">
              <AdminDashboard />
            </PrivateRoute>
          } />
          <Route path="/admin/create-quiz" element={
            <PrivateRoute requiredRole="admin">
              <QuizCreator />
            </PrivateRoute>
          } />
          <Route path="/admin/edit-quiz/:quizId" element={
            <PrivateRoute requiredRole="admin">
              <QuizCreator />
            </PrivateRoute>
          } />
          <Route path="/admin/results" element={
            <PrivateRoute requiredRole="admin">
              <AdminResults />
            </PrivateRoute>
          } />

          {/* Student Routes */}
          <Route path="/student" element={
            <PrivateRoute requiredRole="student">
              <StudentDashboard />
            </PrivateRoute>
          } />
          <Route path="/student/quiz/:quizId" element={
            <PrivateRoute requiredRole="student">
              <QuizAttempt />
            </PrivateRoute>
          } />
          <Route path="/student/result/:resultId" element={
            <PrivateRoute requiredRole="student">
              <ResultPage />
            </PrivateRoute>
          } />
          <Route path="/student/results" element={
            <PrivateRoute requiredRole="student">
              <StudentResults />
            </PrivateRoute>
          } />

          {/* Default redirect */}
          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="*" element={<Navigate to="/login" />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
