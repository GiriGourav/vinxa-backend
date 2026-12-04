import axios, { type AxiosInstance } from 'axios';
import type {
  Meeting,
  MeetingNotes,
  ShareLink,
  SharedNotesResponse,
  TranscriptLine,
} from './types';

const API_BASE_URL = '/api';
const OWNER_ID = 'default-user'; // TODO: Replace with actual user ID from auth

class VinxaAPI {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
        'X-Owner-Id': OWNER_ID,
      },
    });
  }

  // ============ Meetings ============
  async createMeeting(title: string): Promise<Meeting> {
    const response = await this.api.post<Meeting>('/meetings', { title });
    return response.data;
  }

  async getMeeting(id: string): Promise<Meeting> {
    const response = await this.api.get<Meeting>(`/meetings/${id}`);
    return response.data;
  }

  async listMeetings(query?: string): Promise<Meeting[]> {
    const params = query ? { q: query } : {};
    const response = await this.api.get<Meeting[]>('/meetings', { params });
    return response.data;
  }

  async deleteMeeting(id: string): Promise<void> {
    await this.api.delete(`/meetings/${id}`);
  }

  async createCallRoom(): Promise<{ roomId: string; inviteToken: string; expiresAt: string }> {
    const response = await this.api.post('/calls');
    return response.data;
  }

  async getCallRoom(token: string): Promise<{ roomId: string; inviteToken: string; expiresAt: string }> {
    const response = await this.api.get(`/calls/${encodeURIComponent(token)}`);
    return response.data;
  }

  // ============ Transcripts ============
  async saveTranscriptLine(
    meetingId: string,
    line: Omit<TranscriptLine, 'id' | 'meetingId' | 'createdAt'>
  ): Promise<TranscriptLine> {
    const response = await this.api.post<TranscriptLine>(
      `/meetings/${meetingId}/transcript`,
      line
    );
    return response.data;
  }

  async getTranscript(meetingId: string): Promise<TranscriptLine[]> {
    const response = await this.api.get<TranscriptLine[]>(
      `/meetings/${meetingId}/transcript`
    );
    return response.data;
  }

  // ============ Notes & Summaries ============
  async getNotes(meetingId: string): Promise<MeetingNotes> {
    const response = await this.api.get<MeetingNotes>(`/meetings/${meetingId}/notes`);
    return response.data;
  }

  async generateNotes(meetingId: string): Promise<MeetingNotes> {
    const response = await this.api.post<MeetingNotes>(`/meetings/${meetingId}/notes/generate`, {});
    return response.data;
  }

  async updateNotes(meetingId: string, notes: Partial<MeetingNotes>): Promise<MeetingNotes> {
    const response = await this.api.put<MeetingNotes>(`/meetings/${meetingId}/notes`, notes);
    return response.data;
  }

  // ============ Sharing ============
  async createShareLink(
    meetingId: string,
    options: {
      selectedFields?: string[];
      expiryDays?: number;
    }
  ): Promise<ShareLink> {
    const response = await this.api.post<ShareLink>(
      `/meetings/${meetingId}/share`,
      {
        selectedFields: options.selectedFields || ['summary', 'decisions', 'actionItems'],
        expiryDays: options.expiryDays || 7,
      }
    );
    return response.data;
  }

  async getShareLinks(meetingId: string): Promise<ShareLink[]> {
    const response = await this.api.get<ShareLink[]>(`/meetings/${meetingId}/share`);
    return response.data;
  }

  async revokeShareLink(meetingId: string, linkId: string): Promise<void> {
    await this.api.delete(`/meetings/${meetingId}/share/${linkId}`);
  }

  async getSharedNotes(token: string): Promise<SharedNotesResponse> {
    // Shared endpoint doesn't require auth
    const response = await axios.get<SharedNotesResponse>(`${API_BASE_URL}/shared/${token}`);
    return response.data;
  }

  // ============ WebSocket ============
  connectMeetingWebSocket(
    meetingId: string,
    handlers: {
      onOpen?: () => void;
      onTranscriptUpdate?: (line: TranscriptLine) => void;
      onError?: (error: Error) => void;
      onClose?: () => void;
    }
  ): WebSocket {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/meetings/${meetingId}`;

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('WebSocket connected');
      handlers.onOpen?.();
      // Send ready signal
      ws.send(JSON.stringify({ type: 'ready' }));
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'transcriptUpdate') {
          handlers.onTranscriptUpdate?.(message.data);
        }
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    ws.onerror = (event) => {
      console.error('WebSocket error:', event);
      handlers.onError?.(new Error('WebSocket error'));
    };

    ws.onclose = () => {
      console.log('WebSocket closed');
      handlers.onClose?.();
    };

    return ws;
  }
}

export const api = new VinxaAPI();
