// Core types for Vinxa application
export interface TranscriptLine {
  id: string;
  meetingId: string;
  speaker: string | null;
  text: string;
  timestamp: number;
  isFinal?: boolean;
}

export interface Meeting {
  id: string;
  title: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  transcriptComplete: boolean;
  transcriptLines: TranscriptLine[];
  duration?: number;
  isShared?: boolean;
}

export interface MeetingNotes {
  id: string;
  meetingId: string;
  summary: string | null;
  decisions: string | null;
  actionItems: ActionItem[] | null;
  generatedAt: string | null;
  updatedAt: string;
}

export interface ActionItem {
  id: string;
  task: string;
  owner: string | null;
  dueDate: string | null;
  sourceId?: string;
}

export interface ShareLink {
  id: string;
  meetingId: string;
  token: string;
  createdAt: string;
  expiresAt: string;
  revoked: boolean;
}

export interface SharedNotesResponse {
  meeting: {
    title: string;
    createdAt: string;
  };
  notes: {
    summary: string | null;
    decisions: string | null;
    actionItems: ActionItem[] | null;
  };
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface SecuritySettings {
  twoFactorEnabled: boolean;
  passkeysEnabled: boolean;
  enrolledPasskeys: Array<{ id: string; name: string; createdAt: string }>;
  recoveryCodesGenerated: boolean;
  lastPasswordChange: string;
}
