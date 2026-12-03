/**
 * Work Flow AI — Spotify OAuth 2.0 PKCE Client & Web Playback Helper
 * Zero server secret required; safely handles token refresh & Free vs Premium playback.
 */

const TOKEN_STORAGE_KEY = 'workflow_spotify_token_v1';
const VERIFIER_STORAGE_KEY = 'wf_spotify_pkce_verifier';
const STATE_STORAGE_KEY = 'wf_spotify_oauth_state';

const SCOPES = [
  'user-read-private',
  'user-read-email',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-read-playback-state',
  'user-modify-playback-state',
  'streaming',
].join(' ');

export interface SpotifyTokenData {
  access_token: string;
  refresh_token?: string;
  expires_at: number; // epoch ms
}

export interface SpotifyUserProfile {
  id: string;
  display_name: string;
  product: 'premium' | 'free' | 'open' | string;
  avatar_url?: string;
}

export interface SpotifyPlaylistItem {
  id: string;
  name: string;
  uri: string;
  image_url?: string;
  tracks_total: number;
}

export interface SpotifyNowPlaying {
  is_playing: boolean;
  track_name: string;
  artist_name: string;
  album_art?: string;
}

export function getSpotifyClientId(): string {
  return (process.env.NEXT_PUBLIC_SPOTIFY_CLIENT_ID || '').trim();
}

/**
 * Spotify Development Mode blocks OAuth unless the app owner holds Spotify Premium
 * and caps usage to 5 allowlisted users (Extended Quota is restricted to orgs).
 * Gate interactive OAuth sign-in behind NEXT_PUBLIC_SPOTIFY_OAUTH_BETA=true so
 * public users get the reliable curated + custom embed player without 403 errors.
 */
export function isSpotifyOAuthConfigured(): boolean {
  return (
    getSpotifyClientId().length > 10 &&
    process.env.NEXT_PUBLIC_SPOTIFY_OAUTH_BETA === 'true'
  );
}

function getRedirectUri(): string {
  if (typeof window === 'undefined') return '';
  return `${window.location.origin}/`;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateRandomString(len = 64): string {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return base64UrlEncode(arr).slice(0, len);
}

async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

export async function startSpotifyLogin(): Promise<void> {
  const clientId = getSpotifyClientId();
  if (!clientId) {
    throw new Error('Spotify Client ID is not configured yet.');
  }

  const verifier = generateRandomString(64);
  const state = generateRandomString(24);
  const challenge = await generateCodeChallenge(verifier);

  sessionStorage.setItem(VERIFIER_STORAGE_KEY, verifier);
  sessionStorage.setItem(STATE_STORAGE_KEY, state);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri(),
    state,
    scope: SCOPES,
    code_challenge_method: 'S256',
    code_challenge: challenge,
  });

  window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
}

export function hasPendingSpotifyCallback(code: string | null, state: string | null): boolean {
  if (typeof window === 'undefined' || !code || !state) return false;
  const savedState = sessionStorage.getItem(STATE_STORAGE_KEY);
  return Boolean(savedState && savedState === state);
}

export async function exchangeSpotifyCode(code: string): Promise<SpotifyTokenData> {
  const clientId = getSpotifyClientId();
  const verifier = sessionStorage.getItem(VERIFIER_STORAGE_KEY);
  if (!clientId || !verifier) {
    throw new Error('Missing Spotify PKCE session verifier.');
  }

  const body = new URLSearchParams({
    client_id: clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: getRedirectUri(),
    code_verifier: verifier,
  });

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Spotify auth failed: ${errText}`);
  }

  const data = await res.json();
  const tokenData: SpotifyTokenData = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + Number(data.expires_in || 3600) * 1000 - 30000,
  };

  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokenData));
  sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
  sessionStorage.removeItem(STATE_STORAGE_KEY);
  return tokenData;
}

export async function getValidSpotifyToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed: SpotifyTokenData = JSON.parse(raw);
    if (!parsed.access_token) return null;

    if (Date.now() < parsed.expires_at) {
      return parsed.access_token;
    }

    if (!parsed.refresh_token) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }

    const clientId = getSpotifyClientId();
    if (!clientId) return null;

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: parsed.refresh_token,
      client_id: clientId,
    });

    const res = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!res.ok) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }

    const refreshed = await res.json();
    const updated: SpotifyTokenData = {
      access_token: refreshed.access_token,
      refresh_token: refreshed.refresh_token || parsed.refresh_token,
      expires_at: Date.now() + Number(refreshed.expires_in || 3600) * 1000 - 30000,
    };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(updated));
    return updated.access_token;
  } catch {
    return null;
  }
}

export function disconnectSpotify(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(VERIFIER_STORAGE_KEY);
  sessionStorage.removeItem(STATE_STORAGE_KEY);
}

export async function fetchSpotifyMe(token: string): Promise<SpotifyUserProfile> {
  const res = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Could not load Spotify profile.');
  const data = await res.json();
  return {
    id: data.id,
    display_name: data.display_name || data.id || 'Spotify User',
    product: data.product || 'free',
    avatar_url: data.images?.[0]?.url,
  };
}

export async function fetchSpotifyPlaylists(token: string): Promise<SpotifyPlaylistItem[]> {
  const res = await fetch('https://api.spotify.com/v1/me/playlists?limit=15', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return (data.items || [])
    .filter((p: any) => p && p.uri)
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      uri: p.uri,
      image_url: p.images?.[0]?.url,
      tracks_total: p.tracks?.total || 0,
    }));
}

export async function fetchSpotifyPlayback(token: string): Promise<SpotifyNowPlaying | null> {
  const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 204 || !res.ok) return null;
  const data = await res.json();
  if (!data?.item) return null;
  return {
    is_playing: Boolean(data.is_playing),
    track_name: data.item.name,
    artist_name: (data.item.artists || []).map((a: any) => a.name).join(', '),
    album_art: data.item.album?.images?.[0]?.url,
  };
}

export async function spotifyPlayContext(
  token: string,
  contextUri: string,
  deviceId?: string | null
): Promise<boolean> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
  const res = await fetch(`https://api.spotify.com/v1/me/player/play${qs}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ context_uri: contextUri }),
  });
  return res.ok;
}

export async function spotifySetPlayState(
  token: string,
  play: boolean,
  deviceId?: string | null
): Promise<boolean> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
  const endpoint = play ? 'play' : 'pause';
  const res = await fetch(`https://api.spotify.com/v1/me/player/${endpoint}${qs}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}

export async function spotifySkipTrack(
  token: string,
  direction: 'next' | 'previous',
  deviceId?: string | null
): Promise<boolean> {
  const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
  const res = await fetch(`https://api.spotify.com/v1/me/player/${direction}${qs}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.ok;
}
