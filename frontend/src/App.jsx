import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { supabase } from './supabase';
import { apiFetch, configureApiClient } from './utils/apiClient';
import './App.css';
import Auth from './components/Auth';
import AuthLayout from './components/AuthLayout';
import StudioAuthLayout from './components/StudioAuthLayout';
import StudioAuth from './components/StudioAuth';
import StudioForgotPassword from './components/StudioForgotPassword';
import Home from './components/Home';
import ClientShell from './components/ClientShell';
import StudioShell from './components/StudioShell';
import {
  StudioOverview,
  StudioWorship,
  StudioScanner,
  StudioCms,
  StudioCrm,
} from './components/StudioPages';
import Events from './components/Events';
import EventDetail from './components/EventDetail';
import Profile from './components/Profile';
import EditProfile from './components/EditProfile';
import CreateEvent from './components/CreateEvent';
import EditEvent from './components/EditEvent';
import PastEvents from './components/PastEvents';
import ProtectedRoute, { STUDIO_ROLES } from './components/ProtectedRoute';
import TeachingHub from './components/TeachingHub';
import SongDetail from './components/SongDetail';
import CreateEditSong from './components/CreateEditSong';
import WorshipBand from './components/WorshipBand';
import WorshipRoleDetail from './components/WorshipRoleDetail';
import WorshipSchedule from './components/WorshipSchedule';
import WorshipServicePlanner from './components/WorshipServicePlanner';
import ForgotPassword from './components/ForgotPassword';
import ResetPassword from './components/ResetPassword';
import VerifyEmail from './components/VerifyEmail';
import Salvation from './components/Salvation';
import Activities from './components/Activities';
import News from './components/News';
import PastNews from './components/PastNews';
import CreateEditNews from './components/CreateEditNews';
import NewsDetail from './components/NewsDetail';
import WelcomeManager from './components/WelcomeManager';
import UserList from './components/UserList';

const BASE_URL = import.meta.env.VITE_API_URL || '';

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [userRole, setUserRole] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [currentUserName, setCurrentUserName] = useState(null);
  const [isApproved, setIsApproved] = useState(true);
  const [profileLoading, setProfileLoading] = useState(Boolean(localStorage.getItem('token')));
  const navigate = useNavigate();

  const handleSetToken = (nextToken) => {
    if (nextToken) {
      setProfileLoading(true);
    }
    setToken(nextToken);
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setToken(null);
    localStorage.removeItem('token');
    setUserRole(null);
    setCurrentUserId(null);
    setCurrentUserName(null);
    setIsApproved(true);
    setProfileLoading(false);
    navigate('/login');
  };

  useEffect(() => {
    configureApiClient({
      baseUrl: BASE_URL,
      onUnauthorized: () => {
        console.warn('401 Unauthorized detected. Logging out.');
        logout();
      },
      onForbidden: () => {
        console.warn('403 Forbidden detected. Resyncing permissions.');
        window.location.href = '/';
      },
    });
  }, []);

  useEffect(() => {
    let active = true;

    if (token) {
      setProfileLoading(true);
      apiFetch(`${BASE_URL}/api/profile`, { token })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active) return;
          if (data) {
            setUserRole(data.role);
            setCurrentUserId(data.id);
            setCurrentUserName(data.full_name || data.username || data.email || null);
            setIsApproved(data.is_active !== false);
          } else {
            setUserRole(null);
            setCurrentUserId(null);
            setCurrentUserName(null);
          }
        })
        .catch((err) => console.error('Error fetching user profile:', err))
        .finally(() => {
          if (active) setProfileLoading(false);
        });
    } else {
      setUserRole(null);
      setCurrentUserId(null);
      setCurrentUserName(null);
      setIsApproved(true);
      setProfileLoading(false);
    }

    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Routes>
      {/* Standalone Admin Studio Auth Routes (/studio/login, /studio/signup, /studio/forgot-password) */}
      <Route element={<StudioAuthLayout />}>
        <Route
          path="/studio/login"
          element={<StudioAuth setToken={handleSetToken} BASE_URL={BASE_URL} initialMode="login" />}
        />
        <Route
          path="/studio/signup"
          element={<StudioAuth setToken={handleSetToken} BASE_URL={BASE_URL} initialMode="signup" />}
        />
        <Route path="/studio/forgot-password" element={<StudioForgotPassword />} />
      </Route>

      {/* Church Admin Studio (/studio/*) */}
      <Route
        path="/studio"
        element={
          <ProtectedRoute
            token={token}
            allowedRoles={STUDIO_ROLES}
            userRole={userRole}
            isApproved={isApproved}
            profileLoading={profileLoading}
            unauthenticatedRedirect="/studio/login"
            unauthorizedRedirect="/"
          >
            <StudioShell
              userRole={userRole}
              currentUserName={currentUserName}
              logout={logout}
            />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/studio/overview" replace />} />
        <Route
          path="overview"
          element={
            <StudioOverview
              token={token}
              BASE_URL={BASE_URL}
              userRole={userRole}
              currentUserId={currentUserId}
            />
          }
        />
        <Route
          path="worship"
          element={<StudioWorship token={token} BASE_URL={BASE_URL} />}
        />
        <Route
          path="worship/band"
          element={
            <div className="studio-card">
              <WorshipBand token={token} BASE_URL={BASE_URL} userRole={userRole} />
            </div>
          }
        />
        <Route
          path="worship/planner/:id"
          element={
            <div className="studio-card">
              <WorshipServicePlanner token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="events/create"
          element={
            <div className="studio-card">
              <CreateEvent token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="events/:id/edit"
          element={
            <div className="studio-card">
              <EditEvent token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="news/create"
          element={
            <div className="studio-card">
              <CreateEditNews token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="news/:id/edit"
          element={
            <div className="studio-card">
              <CreateEditNews token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="songs/create"
          element={
            <div className="studio-card">
              <CreateEditSong token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="songs/:id/edit"
          element={
            <div className="studio-card">
              <CreateEditSong token={token} BASE_URL={BASE_URL} />
            </div>
          }
        />
        <Route
          path="users/:id/edit"
          element={
            <div className="studio-card">
              <EditProfile token={token} BASE_URL={BASE_URL} currentUserRole={userRole} />
            </div>
          }
        />
        <Route
          path="welcome"
          element={
            <div className="ps-studio-welcome-page">
              <WelcomeManager token={token} BASE_URL={BASE_URL} />
              <div className="ps-user-dir-card" style={{ marginTop: '20px' }}>
                <UserList
                  token={token}
                  BASE_URL={BASE_URL}
                  userRole={userRole}
                  currentUserId={currentUserId}
                />
              </div>
            </div>
          }
        />
        <Route
          path="scanner"
          element={<StudioScanner token={token} BASE_URL={BASE_URL} />}
        />
        <Route
          path="cms"
          element={<StudioCms token={token} BASE_URL={BASE_URL} />}
        />
        <Route
          path="crm"
          element={<StudioCrm token={token} BASE_URL={BASE_URL} />}
        />
        <Route path="*" element={<Navigate to="/studio/overview" replace />} />
      </Route>

      {/* Dedicated Full-Bleed Client Auth Layout */}
      <Route element={<AuthLayout />}>
        <Route
          path="/login"
          element={<Auth setToken={handleSetToken} BASE_URL={BASE_URL} initialMode="login" />}
        />
        <Route
          path="/signup"
          element={<Auth setToken={handleSetToken} BASE_URL={BASE_URL} initialMode="signup" />}
        />
        <Route path="/forgot-password" element={<ForgotPassword BASE_URL={BASE_URL} />} />
        <Route path="/reset-password" element={<ResetPassword BASE_URL={BASE_URL} />} />
        <Route path="/verify-email" element={<VerifyEmail BASE_URL={BASE_URL} />} />
      </Route>

      {/* Client PWA Mode (/*) */}
      <Route
        element={
          <ClientShell
            token={token}
            logout={logout}
            userRole={userRole}
            isApproved={isApproved}
          />
        }
      >
        <Route path="/" element={<Home BASE_URL={BASE_URL} token={token} userRole={userRole} />} />

        {/* Canonical 5-Tab Client Routes */}
        <Route path="/events" element={<Events token={token} BASE_URL={BASE_URL} />} />
        <Route path="/events/past" element={<PastEvents token={token} BASE_URL={BASE_URL} />} />
        <Route path="/events/:id" element={<EventDetail token={token} BASE_URL={BASE_URL} />} />
        <Route path="/teaching" element={<TeachingHub token={token} BASE_URL={BASE_URL} />} />
        <Route path="/gallery" element={<Activities token={token} BASE_URL={BASE_URL} userRole={userRole} clientMode={true} />} />
        <Route path="/connect" element={<Salvation BASE_URL={BASE_URL} />} />

        {/* Legacy Deep-Link Redirects */}
        <Route path="/salvation" element={<Navigate to="/connect" replace />} />
        <Route path="/activities" element={<Navigate to="/gallery" replace />} />
        <Route path="/worship/songs" element={<Navigate to="/teaching" replace />} />
        <Route path="/users" element={<Navigate to="/studio/overview" replace />} />
        <Route path="/salvation/admin" element={<Navigate to="/studio/crm" replace />} />

        {/* Preserved Member & Editor Routes */}
        <Route
          path="/events/create"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <CreateEvent token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/events/:id/edit"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <EditEvent token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute token={token}>
              <Profile token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile/edit"
          element={
            <ProtectedRoute token={token}>
              <EditProfile token={token} BASE_URL={BASE_URL} currentUserRole={userRole} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users/:id/edit"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <EditProfile token={token} BASE_URL={BASE_URL} currentUserRole={userRole} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/welcome-section"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <WelcomeManager token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />

        {/* News Routes */}
        <Route path="/news" element={<News token={token} BASE_URL={BASE_URL} userRole={userRole} />} />
        <Route path="/news/past" element={<PastNews token={token} BASE_URL={BASE_URL} />} />
        <Route
          path="/news/create"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <CreateEditNews token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route
          path="/news/:id/edit"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <CreateEditNews token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route path="/news/:id" element={<NewsDetail token={token} BASE_URL={BASE_URL} userRole={userRole} />} />

        {/* Worship Deep Links */}
        <Route
          path="/worship/songs/create"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <CreateEditSong token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route path="/worship/songs/:id" element={<SongDetail token={token} BASE_URL={BASE_URL} />} />
        <Route
          path="/worship/songs/:id/edit"
          element={
            <ProtectedRoute
              token={token}
              allowedRoles={STUDIO_ROLES}
              userRole={userRole}
              isApproved={isApproved}
              profileLoading={profileLoading}
              unauthorizedRedirect="/"
            >
              <CreateEditSong token={token} BASE_URL={BASE_URL} />
            </ProtectedRoute>
          }
        />
        <Route path="/worship/band" element={<WorshipBand token={token} BASE_URL={BASE_URL} userRole={userRole} />} />
        <Route path="/worship/roles/:id" element={<WorshipRoleDetail token={token} BASE_URL={BASE_URL} />} />
        <Route path="/worship/schedule" element={<WorshipSchedule token={token} BASE_URL={BASE_URL} />} />
        <Route path="/worship/planner/:id" element={<WorshipServicePlanner token={token} BASE_URL={BASE_URL} />} />
      </Route>
    </Routes>
  );
}

export default App;
