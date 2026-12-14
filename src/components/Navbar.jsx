import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, UserPlus, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LoginModal from './LoginModal';
import './Navbar.css';

export default function Navbar({ activeRole = 'officer', onRoleChange, onOpenWizard }) {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { token, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleRoleSelect = (newRole) => {
    if (onRoleChange) onRoleChange(newRole);
    setIsMobileMenuOpen(false);
  };

  const handleOpenWizardClick = () => {
    setIsMobileMenuOpen(false);
    if (onOpenWizard) onOpenWizard();
  };

  const handleLoginClick = () => {
    setIsMobileMenuOpen(false);
    navigate('/login');
  };

  const handleLogoutClick = () => {
    setIsMobileMenuOpen(false);
    logout();
  };

  const handleNavLinkClick = (e, targetId) => {
    setIsMobileMenuOpen(false);
    const element = document.querySelector(targetId);
    if (element) {
      e.preventDefault();
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="navbar-header">
      <div className="container navbar-container">
        {/* Brand Logo */}
        <div className="navbar-logo" onClick={() => { setIsMobileMenuOpen(false); navigate('/'); }}>
          <div className="logo-icon-wrap" style={{ background: 'transparent', boxShadow: 'none' }}>
            <img src="/placentra-logo.png" alt="PLACENTRA Logo" style={{ height: '34px', width: 'auto', objectFit: 'contain' }} />
          </div>
          <span className="logo-text">PLACENTRA</span>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="navbar-menu">
          <button 
            type="button"
            className={`nav-link-btn ${activeRole === 'student' ? 'active-role' : ''}`}
            onClick={() => handleRoleSelect('student')}
          >
            Student
          </button>
          <button 
            type="button"
            className={`nav-link-btn ${activeRole === 'recruiter' ? 'active-role' : ''}`}
            onClick={() => handleRoleSelect('recruiter')}
          >
            Recruiter
          </button>
          <button 
            type="button"
            className={`nav-link-btn ${activeRole === 'officer' ? 'active-role' : ''}`}
            onClick={() => handleRoleSelect('officer')}
          >
            Placement Officer
          </button>
          <a href="#about" className="nav-link" onClick={(e) => handleNavLinkClick(e, '#about')}>About Us</a>
          <a href="#contact" className="nav-link" onClick={(e) => handleNavLinkClick(e, '#contact')}>Contact</a>
        </nav>

        {/* Desktop Action Buttons */}
        <div className="navbar-actions">
          <button type="button" className="btn btn-outline-green btn-signup" onClick={handleOpenWizardClick}>
            <span className="btn-text-full">Student Registration Wizard</span>
            <span className="btn-text-short">Register</span>
            <UserPlus size={16} />
          </button>
          {token ? (
            <button type="button" className="btn btn-dark btn-login" onClick={handleLogoutClick}>
              <span>Logout ({user?.username || 'User'})</span>
              <LogOut size={16} />
            </button>
          ) : (
            <button type="button" className="btn btn-dark btn-login" onClick={handleLoginClick}>
              <span>Login</span>
              <LogIn size={16} />
            </button>
          )}

          {/* Mobile Hamburger Toggle */}
          <button
            type="button"
            className="navbar-mobile-toggle"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {isMobileMenuOpen && (
        <div className="mobile-nav-backdrop" onClick={() => setIsMobileMenuOpen(false)}>
          <div className="mobile-nav-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-nav-header">
              <div className="navbar-logo" onClick={() => { setIsMobileMenuOpen(false); navigate('/'); }}>
                <img src="/placentra-logo.png" alt="PLACENTRA Logo" style={{ height: '30px', width: 'auto' }} />
                <span className="logo-text">PLACENTRA</span>
              </div>
              <button 
                type="button" 
                className="mobile-close-btn" 
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mobile-role-selector">
              <span className="mobile-selector-label">Switch Role Experience</span>
              <div className="mobile-role-buttons">
                <button 
                  type="button"
                  className={`mobile-role-btn ${activeRole === 'student' ? 'active' : ''}`}
                  onClick={() => handleRoleSelect('student')}
                >
                  Student
                </button>
                <button 
                  type="button"
                  className={`mobile-role-btn ${activeRole === 'recruiter' ? 'active' : ''}`}
                  onClick={() => handleRoleSelect('recruiter')}
                >
                  Recruiter
                </button>
                <button 
                  type="button"
                  className={`mobile-role-btn ${activeRole === 'officer' ? 'active' : ''}`}
                  onClick={() => handleRoleSelect('officer')}
                >
                  Placement Officer
                </button>
              </div>
            </div>

            <div className="mobile-nav-links">
              <a 
                href="#about" 
                className="mobile-nav-link" 
                onClick={(e) => handleNavLinkClick(e, '#about')}
              >
                About Us
              </a>
              <a 
                href="#contact" 
                className="mobile-nav-link" 
                onClick={(e) => handleNavLinkClick(e, '#contact')}
              >
                Contact
              </a>
              <button
                type="button"
                className="mobile-nav-link text-left"
                onClick={() => { setIsMobileMenuOpen(false); navigate('/privacy-policy'); }}
              >
                Privacy Policy
              </button>
            </div>

            <div className="mobile-nav-actions">
              <button type="button" className="btn btn-outline-green w-100" onClick={handleOpenWizardClick}>
                <span>Student Registration Wizard</span>
                <UserPlus size={16} />
              </button>

              <button 
                type="button" 
                className="btn btn-outline-white-dark w-100"
                onClick={() => { setIsMobileMenuOpen(false); navigate('/recruiter/register'); }}
              >
                <span>Recruiter Registration</span>
              </button>

              <button 
                type="button" 
                className="btn btn-outline-white-dark w-100"
                onClick={() => { setIsMobileMenuOpen(false); navigate('/placement-officer/register'); }}
              >
                <span>Placement Officer Registration</span>
              </button>

              {token ? (
                <button type="button" className="btn btn-dark w-100" onClick={handleLogoutClick}>
                  <span>Logout ({user?.username || 'User'})</span>
                  <LogOut size={16} />
                </button>
              ) : (
                <button type="button" className="btn btn-primary w-100" onClick={handleLoginClick}>
                  <span>Login to Portal</span>
                  <LogIn size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
    </header>
  );
}
