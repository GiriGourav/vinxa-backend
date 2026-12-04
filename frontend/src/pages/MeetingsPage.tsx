import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Meeting } from '../types';
import './MeetingsPage.css';

export const MeetingsPage = () => {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadMeetings();
  }, [searchQuery]);

  const loadMeetings = async () => {
    try {
      setLoading(true);
      const data = await api.listMeetings(searchQuery || undefined);
      setMeetings(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load meetings');
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="meetings-page container">
      <div className="page-header">
        <h1>Meetings</h1>
        <button className="btn btn-primary" onClick={() => navigate('/meetings/new')}>
          New Meeting
        </button>
      </div>

      <div className="search-box">
        <input
          type="text"
          placeholder="Search meetings..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />
      </div>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading">Loading meetings...</div>
      ) : meetings.length === 0 ? (
        <div className="empty-state">
          <p>No meetings yet. Start by creating a new one!</p>
          <button className="btn btn-primary" onClick={() => navigate('/meetings/new')}>
            Create Meeting
          </button>
        </div>
      ) : (
        <div className="meetings-grid">
          {meetings.map((meeting) => (
            <div
              key={meeting.id}
              className="meeting-card"
              onClick={() => navigate(`/meetings/${meeting.id}`)}
            >
              <h3>{meeting.title}</h3>
              <div className="meeting-meta">
                <span className="date">{formatDate(meeting.createdAt)}</span>
                {meeting.isShared && <span className="badge">Shared</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
