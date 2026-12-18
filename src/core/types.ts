export type NavTabId =
  | 'dashboard'
  | 'compose'
  | 'campaigns'
  | 'accounts'
  | 'groups'
  | 'pages'
  | 'schedule'
  | 'growth'
  | 'opportunities'
  | 'ad_library'
  | 'trends'
  | 'threads'
  | 'ai'
  | 'activity'
  | 'settings';

export type AuthMode = 'graph_api' | 'assisted';
export type DestinationKind = 'group' | 'page';
export type MetaPlanType = 'free' | 'custom' | 'unlimited';
export type AccountMaturity = 'new' | 'growing' | 'established';

export interface Account {
  id: string;
  name: string;
  authMode: AuthMode;
  status: 'connected' | 'disconnected';
  pageAccessToken?: string;
  metaPlan?: MetaPlanType;
  monthlyLinkLimit?: number;
  maturity?: AccountMaturity;
  createdAt: number;
}

export interface Destination {
  id: string;
  accountId: string;
  kind: DestinationKind;
  name: string;
  url: string;
  niche?: string;
  externalId?: string;
  memberCount?: number | null;
  postsPerDay?: number | null;
  selected: boolean;
  createdAt: number;
}

export interface MediaItem {
  id: string;
  path: string;
  name: string;
  kind: 'image' | 'video';
  sizeBytes: number;
  previewUrl?: string;
}

export interface Campaign {
  id: string;
  name: string;
  text: string;
  link: string;
  commentText: string;
  media: MediaItem[];
  destinationKind: DestinationKind;
  destinationIds: string[];
  accountIds: string[];
  delaySeconds: number;
  parallelAccounts: boolean;
  useAi: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ScheduledJob {
  id: string;
  campaignId?: string | null;
  title: string;
  payload: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'>;
  runAt: number;
  repeatDaily: boolean;
  status: 'pending' | 'running' | 'completed' | 'cancelled';
  createdAt: number;
}

export interface ViralConfig {
  id: string;
  active: boolean;
  images: MediaItem[];
  caption: string;
  commentText: string;
  pageIds: string[];
  intervalMinutes: number;
  currentImageIndex: number;
  nextRunAt: number | null;
}

export interface ActivityLog {
  id: string;
  kind: 'publish' | 'viral' | 'growth' | 'schedule' | 'system';
  status: 'success' | 'pending_approval' | 'error' | 'info' | 'warn';
  destinationName?: string;
  accountName?: string;
  hasExternalLink?: boolean;
  message: string;
  createdAt: number;
}

export interface JoinTemplate {
  id: string;
  title: string;
  answer: string;
}

export type OpportunityTargetKind = 'group' | 'post';
export type OpportunityIntent = 'alta' | 'media' | 'baja' | 'ruido';
export type OpportunityStatus = 'pending' | 'approved' | 'discarded';

export interface OpportunityItem {
  id: string;
  targetKind: OpportunityTargetKind;
  searchQuery: string;
  postUrl: string;
  postText: string;
  commentsText: string;
  commentCount: number;
  intent: OpportunityIntent;
  intentReason: string;
  suggestedReply: string;
  includeLink: boolean;
  utmUrl: string;
  status: OpportunityStatus;
  createdAt: number;
}

export interface AdLibraryFavorite {
  id: string;
  label: string;
  url: string;
  query: string;
  country: string;
  createdAt: number;
}

export interface AiConfig {
  provider: 'Groq' | 'OpenAI' | 'OpenRouter' | 'DeepSeek' | 'Gemini' | 'Custom';
  endpoint: string;
  apiKey: string;
  model: string;
}

export interface AppSettings {
  showAssistedWindow: boolean;
  celebrateOnComplete: boolean;
  sounds: boolean;
  theme: 'dark' | 'light';
}

export interface JobState {
  status: 'idle' | 'running' | 'paused' | 'stopped';
  total: number;
  completed: number;
  succeeded: number;
  failed: number;
  currentStep: string;
  awaitingUserConfirmation?: {
    accountId: string;
    destinationId: string;
    destinationName: string;
    url: string;
    resolvedText: string;
  } | null;
}

export interface GrowthFilter {
  topic: string;
  maxCount: number;
  delaySeconds: number;
  minMembers: number;
  maxMembers: number;
  activeOnly: boolean;
}
