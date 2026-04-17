import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { HiOutlineLogout, HiOutlineAcademicCap } from 'react-icons/hi';

export default function Navbar() {
  const { currentUser, userRole, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  }

  function handleLogoClick() {
    if (userRole === 'admin') {
      navigate('/admin');
    } else {
      navigate('/student');
    }
  }

  if (!currentUser) return null;

  const isAdmin = userRole === 'admin';

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-brand" onClick={handleLogoClick}>
          <HiOutlineAcademicCap className="navbar-icon" />
          <span className="navbar-title">QuizMaster</span>
          {isAdmin && <span className="navbar-badge">Admin</span>}
        </div>

        <div className="navbar-info">
          <div className="navbar-user">
            <div className="navbar-avatar">
              {currentUser.displayName ? currentUser.displayName[0].toUpperCase() : 'U'}
            </div>
            <div className="navbar-user-details">
              <span className="navbar-user-name">{currentUser.displayName || 'User'}</span>
              <span className="navbar-user-role">{isAdmin ? 'Administrator' : 'Student'}</span>
            </div>
          </div>
          <button className="navbar-logout" onClick={handleLogout} title="Logout">
            <HiOutlineLogout />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
