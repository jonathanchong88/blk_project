import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { supabase } from './supabase';
import './App.css';
import Auth from './components/Auth';
import Home from './components/Home';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import Hero from './components/Hero';
import Events from './components/Events';
import EventDetail from './components/EventDetail';
import Profile from './components/Profile';
import EditProfile from './components/EditProfile';
import UserList from './components/UserList';
import CreateEvent from './components/CreateEvent';
import EditEvent from './components/EditEvent';
import PastEvents from './components/PastEvents';
import ProtectedRoute from './components/ProtectedRoute';
import SongList from './components/SongList';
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
import SalvationList from './components/SalvationList';
import Activities from './components/Activities';
import Footer from './components/Footer';
import PendingApproval from './components/PendingApproval';
import News from './components/News';
import PastNews from './components/PastNews';
import CreateEditNews from './components/CreateEditNews';
import NewsDetail from './components/NewsDetail';
import WelcomeManager from './components/WelcomeManager';
import ImportFile from './components/ImportFile';

const BASE_URL = import.meta.env.VITE_API_URL || '';
const API_URL = `${BASE_URL}/api/todos`;

function App() {
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [userRole, setUserRole] = useState(null);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [isApproved, setIsApproved] = useState(true); // Default to true to avoid flicker before fetch
  const navigate = useNavigate();

  const logout = async () => {
    await supabase.auth.signOut();
    setToken(null);
    localStorage.removeItem('token');
    setUserRole(null);
    setCurrentUserId(null);
    navigate('/login');
  };

  useEffect(() => {
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (response.status === 401) {
        console.warn("401 Unauthorized detected globally. Logging out.");
        logout();
      } else if (response.status === 403) {
        console.warn("403 Forbidden detected. Force refreshing to resync permissions.");
        window.location.href = '/';
      }
      return response;
    };
    return () => {
      window.fetch = originalFetch;
    };
  }, []); // Run setup once

  useEffect(() => {
    if (token) {
      fetch(`${BASE_URL}/api/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          setUserRole(data.role);
          setCurrentUserId(data.id);
          setIsApproved(data.is_active !== false); // Handle null/undefined as true for existing users if needed, but logic says default is false
        }
      })
      .catch(err => console.error('Error fetching user profile:', err));
    } else {
      setUserRole(null);
      setCurrentUserId(null);
      setIsApproved(true);
    }
  }, [token]);

  return (
    <div className="App">
      <Sidebar userRole={userRole} />
      <div className="app-body">
        <TopBar token={token} logout={logout} />
        <Hero />
        <div className="main-content">
          {token && !isApproved ? (
            <PendingApproval logout={logout} />
          ) : (
            <Routes>
            <Route path="/" element={<Home BASE_URL={BASE_URL} token={token} userRole={userRole} />} />
            <Route path="/login" element={<Auth setToken={setToken} BASE_URL={BASE_URL} />} />
            <Route path="/forgot-password" element={<ForgotPassword BASE_URL={BASE_URL} />} />
            <Route path="/reset-password" element={<ResetPassword BASE_URL={BASE_URL} />} />
            <Route path="/verify-email" element={<VerifyEmail BASE_URL={BASE_URL} />} />
            <Route path="/events" element={<Events token={token} BASE_URL={BASE_URL} />} />
            <Route path="/events/past" element={<PastEvents token={token} BASE_URL={BASE_URL} />} />
            <Route path="/events/:id" element={<EventDetail token={token} BASE_URL={BASE_URL} />} />
            <Route path="/salvation" element={<Salvation BASE_URL={BASE_URL} />} />
            <Route path="/activities" element={<Activities token={token} BASE_URL={BASE_URL} />} />
            
            <Route path="/events/create" element={
              <ProtectedRoute token={token}><CreateEvent token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/events/:id/edit" element={
              <ProtectedRoute token={token}><EditEvent token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/profile" element={
              <ProtectedRoute token={token}><Profile token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/profile/edit" element={
              <ProtectedRoute token={token}><EditProfile token={token} BASE_URL={BASE_URL} currentUserRole={userRole} /></ProtectedRoute>
            } />
            <Route path="/users" element={
              <ProtectedRoute token={token}><UserList token={token} BASE_URL={BASE_URL} userRole={userRole} currentUserId={currentUserId} /></ProtectedRoute>
            } />
            <Route path="/users/:id/edit" element={
              <ProtectedRoute token={token}><EditProfile token={token} BASE_URL={BASE_URL} currentUserRole={userRole} /></ProtectedRoute>
            } />
            <Route path="/salvation/admin" element={
              <ProtectedRoute token={token}><SalvationList token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            
            <Route path="/admin/welcome-section" element={
              <ProtectedRoute token={token}><WelcomeManager token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />

            {/* News Routes */}
            <Route path="/news" element={<News token={token} BASE_URL={BASE_URL} userRole={userRole} />} />
            <Route path="/news/past" element={<PastNews token={token} BASE_URL={BASE_URL} />} />
            <Route path="/news/create" element={
              <ProtectedRoute token={token}><CreateEditNews token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/news/:id/edit" element={
              <ProtectedRoute token={token}><CreateEditNews token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/news/:id" element={<NewsDetail token={token} BASE_URL={BASE_URL} userRole={userRole} />} />

            {/* Song Routes */}
            <Route path="/worship/songs" element={<SongList token={token} BASE_URL={BASE_URL} />} />
            <Route path="/worship/songs/create" element={
              <ProtectedRoute token={token}><CreateEditSong token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
            <Route path="/worship/songs/:id" element={<SongDetail token={token} BASE_URL={BASE_URL} />} />
            <Route path="/worship/songs/:id/edit" element={
              <ProtectedRoute token={token}><CreateEditSong token={token} BASE_URL={BASE_URL} /></ProtectedRoute>
            } />
           <Route path="/worship/band" element={<WorshipBand token={token} BASE_URL={BASE_URL} userRole={userRole} />} />
           <Route path="/worship/roles/:id" element={<WorshipRoleDetail token={token} BASE_URL={BASE_URL} />} />
            <Route path="/worship/schedule" element={<WorshipSchedule token={token} BASE_URL={BASE_URL} />} />
            <Route path="/worship/planner/:id" element={<WorshipServicePlanner token={token} BASE_URL={BASE_URL} />} />
            <Route path="/import" element={<ImportFile />} />

          </Routes>
          )}
        </div>
        <Footer />
      </div>
    </div>
  );
}

export default App;