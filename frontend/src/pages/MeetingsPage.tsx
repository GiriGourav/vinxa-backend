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
  const [joinToken, setJoinToken] = useState('');

  const meetNow = async () => {
    try {
      const room = await api.createCallRoom();
      navigate(`/call/${room.inviteToken}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create call');
    }
  };

  const joinCall = () => {
    const token = joinToken.trim().split('/').pop();
    if (token) navigate(`/call/${token}`);
  };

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
        <div className="call-actions">
          <button className="btn btn-primary" onClick={meetNow}>Meet now</button>
          <button className="btn btn-secondary" onClick={() => navigate('/meetings/new')}>New meeting</button>
        </div>
      </div>
      <div className="join-call panel">
        <input value={joinToken} onChange={e => setJoinToken(e.target.value)}
          placeholder="Paste Vinxa invite link or room code" />
        <button className="btn btn-primary" onClick={joinCall}>Join with link</button>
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
