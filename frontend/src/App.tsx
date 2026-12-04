import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { Navigation } from './components/Navigation';
import { HomePage } from './pages/HomePage';
import { MeetingsPage } from './pages/MeetingsPage';
import { NewMeetingPage } from './pages/NewMeetingPage';
import { MeetingPage } from './pages/MeetingPage';
import { ReviewPage } from './pages/ReviewPage';
import { SharedNotesPage } from './pages/SharedNotesPage';
import { LoginPage } from './pages/LoginPage';
import { SecuritySettingsPage } from './pages/SecuritySettingsPage';
import { CallLobbyPage } from './pages/CallLobbyPage';
import { CallRoomPage } from './pages/CallRoomPage';
import './App.css';

function App() {
  return (
    <Router>
      <div className="app">
        <Navigation />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/meetings" element={<MeetingsPage />} />
            <Route path="/meetings/new" element={<NewMeetingPage />} />
            <Route path="/meetings/:id" element={<MeetingPage />} />
            <Route path="/meetings/:id/review" element={<ReviewPage />} />
            <Route path="/shared/:token" element={<SharedNotesPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/settings/security" element={<SecuritySettingsPage />} />
            <Route path="/call/:token" element={<CallLobbyPage />} />
            <Route path="/call/:token/room" element={<CallRoomPage />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;

