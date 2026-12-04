import { useNavigate } from 'react-router-dom';
import './HomePage.css';

export const HomePage = () => {
  const navigate = useNavigate();

  return (
    <div className="home-page">
      <div className="hero-section">
        <div className="hero-content">
          <h1>Welcome to Vinxa</h1>
          <p>Your AI-powered meeting notetaker</p>
          <p className="subtitle">Record, transcribe, and share meeting notes with AI-generated summaries</p>
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/meetings/new')}>
            Start Recording
          </button>
        </div>
      </div>

      <div className="features-section">
        <h2>How it works</h2>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">🎙️</div>
            <h3>Record</h3>
            <p>Capture audio from your microphone or screen sharing</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">✨</div>
            <h3>Transcribe</h3>
            <p>AI converts speech to text in real-time</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📋</div>
            <h3>Summarize</h3>
            <p>Auto-generate summaries, decisions, and action items</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">🔗</div>
            <h3>Share</h3>
            <p>Share notes with secure, expiring links</p>
          </div>
        </div>
      </div>

      <div className="cta-section">
        <button className="btn btn-primary" onClick={() => navigate('/meetings')}>
          View All Meetings
        </button>
        <button className="btn btn-secondary" onClick={() => navigate('/login')}>
          Sign In
        </button>
      </div>
    </div>
  );
};
