'use client';

import { supabase } from '@/lib/supabase';

export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
  ring: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  { id: 'monogram', label: 'Minimal', bg: '#EFEBE2', ring: '#D6CFC2' },
  { id: 'owl', label: 'Night Owl', bg: '#1F2433', ring: '#38415C' },
  { id: 'fox', label: 'Atelier Fox', bg: '#F5E6D8', ring: '#E0C3A8' },
  { id: 'botanic', label: 'Sage Leaf', bg: '#E3ECE4', ring: '#BDD2BF' },
  { id: 'cat', label: 'Studio Cat', bg: '#E8E6EE', ring: '#CBC7D8' },
  { id: 'astro', label: 'Orbital', bg: '#27233A', ring: '#484066' },
  { id: 'panda', label: 'Zen Panda', bg: '#F3F1EC', ring: '#D6D2C9' },
  { id: 'espresso', label: 'Late Brew', bg: '#EDE3D9', ring: '#D2C0AE' },
];

export const AVATAR_UPDATED_EVENT = 'studyflow:avatar-updated';

export function normalizeAvatarId(raw?: string | null): string {
  if (!raw) return 'monogram';
  const trimmed = raw.trim();
  if (trimmed.startsWith('avatar:')) {
    const id = trimmed.slice('avatar:'.length);
    return AVATAR_PRESETS.some((p) => p.id === id) ? id : 'monogram';
  }
  if (AVATAR_PRESETS.some((p) => p.id === trimmed)) return trimmed;
  return trimmed; // Could be https://... image URL
}

export function readStoredAvatarChoice(user?: any): string {
  if (typeof window !== 'undefined') {
    const scoped = user?.id ? localStorage.getItem(`workflow_avatar_${user.id}`) : null;
    const saved = scoped || localStorage.getItem('workflow_avatar');
    if (saved?.trim()) return normalizeAvatarId(saved);
  }
  const metaChoice = user?.user_metadata?.avatar_choice || user?.user_metadata?.avatar_url;
  if (metaChoice) return normalizeAvatarId(String(metaChoice));
  return 'monogram';
}

export async function persistAvatarChoice(user: any, avatarId: string): Promise<void> {
  const cleanId = AVATAR_PRESETS.some((p) => p.id === avatarId) ? avatarId : 'monogram';
  const wireValue = `avatar:${cleanId}`;

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('workflow_avatar', cleanId);
      if (user?.id) {
        localStorage.setItem(`workflow_avatar_${user.id}`, cleanId);
      }
      window.dispatchEvent(new CustomEvent(AVATAR_UPDATED_EVENT, { detail: cleanId }));
    } catch {}
  }

  if (user && !String(user.id || '').startsWith('guest-')) {
    try {
      await supabase.from('user_profiles').update({ avatar_url: wireValue }).eq('id', user.id);
    } catch {}
    try {
      await supabase.auth.updateUser({ data: { avatar_choice: cleanId } });
    } catch {}
  }
}

function AvatarArtwork({ id }: { id: string }) {
  switch (id) {
    case 'owl':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#1F2433" />
          <path d="M16 48c0-11 7-22 16-22s16 11 16 22" fill="#2E364D" />
          <path d="M17 22l5 6-3 3zM47 22l-5 6 3 3z" fill="#465070" />
          <circle cx="24" cy="33" r="7.5" fill="#F8F5EE" />
          <circle cx="40" cy="33" r="7.5" fill="#F8F5EE" />
          <circle cx="24.5" cy="33" r="3.4" fill="#1A1D28" />
          <circle cx="39.5" cy="33" r="3.4" fill="#1A1D28" />
          <circle cx="25.8" cy="31.6" r="1.1" fill="#FFFFFF" />
          <circle cx="40.8" cy="31.6" r="1.1" fill="#FFFFFF" />
          <path d="M29.5 38.5L32 42l2.5-3.5z" fill="#D97706" />
        </svg>
      );
    case 'fox':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#F5E6D8" />
          <path d="M15 20l9 9-9 7zM49 20l-9 9 9 7z" fill="#C9643B" />
          <path d="M17 23l5 5-5 4zM47 23l-5 5 5 4z" fill="#FAF6F0" />
          <path d="M16 34c0-9 7-14 16-14s16 5 16 14c0 9-7 16-16 16s-16-7-16-16z" fill="#D97248" />
          <path d="M16 37c4-2 10 3 16 13-9 0-15-5-16-13zm32 0c-4-2-10 3-16 13 9 0 15-5 16-13z" fill="#FAF6F0" />
          <circle cx="25" cy="35" r="2.3" fill="#231F20" />
          <circle cx="39" cy="35" r="2.3" fill="#231F20" />
          <circle cx="32" cy="43" r="2.6" fill="#231F20" />
        </svg>
      );
    case 'botanic':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#E3ECE4" />
          <path d="M32 49V25" stroke="#2D5A3F" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M32 34c-11 0-16-7-15-15 8-1 15 4 15 15z" fill="#4A7C59" />
          <path d="M32 28c11 0 16-7 15-15-8-1-15 4-15 15z" fill="#689F77" />
          <ellipse cx="32" cy="49" rx="12" ry="3.5" fill="#C4D8C7" />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#E8E6EE" />
          <path d="M18 19l8 8-8 6zM46 19l-8 8 8 6z" fill="#3B3A4A" />
          <circle cx="32" cy="36" r="15" fill="#454457" />
          <circle cx="26.5" cy="34.5" r="2.4" fill="#F8F5EE" />
          <circle cx="37.5" cy="34.5" r="2.4" fill="#F8F5EE" />
          <circle cx="26.5" cy="34.5" r="1.2" fill="#18181B" />
          <circle cx="37.5" cy="34.5" r="1.2" fill="#18181B" />
          <path d="M29.5 40l2.5 2 2.5-2" fill="none" stroke="#EAB308" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M15 37h6M43 37h6" stroke="#9CA3AF" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'astro':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#27233A" />
          <circle cx="15" cy="16" r="1.4" fill="#E2D9F3" opacity="0.8" />
          <circle cx="49" cy="18" r="1.2" fill="#E2D9F3" opacity="0.7" />
          <circle cx="32" cy="33" r="15" fill="#F5F3EE" />
          <rect x="21" y="25" width="22" height="14" rx="7" fill="#393354" />
          <path d="M25 29c3-1.5 6-1.5 9 0" stroke="#A78BFA" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
          <path d="M20 51c2-5 7-7 12-7s10 2 12 7" fill="#DED8EC" />
        </svg>
      );
    case 'panda':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#F3F1EC" />
          <circle cx="20" cy="21" r="6" fill="#27272A" />
          <circle cx="44" cy="21" r="6" fill="#27272A" />
          <circle cx="32" cy="35" r="15" fill="#FFFFFF" stroke="#E4E0D8" strokeWidth="1.5" />
          <ellipse cx="25.5" cy="33.5" rx="4.2" ry="5" transform="rotate(-14 25.5 33.5)" fill="#27272A" />
          <ellipse cx="38.5" cy="33.5" rx="4.2" ry="5" transform="rotate(14 38.5 33.5)" fill="#27272A" />
          <circle cx="26" cy="33" r="1.4" fill="#FFFFFF" />
          <circle cx="38" cy="33" r="1.4" fill="#FFFFFF" />
          <ellipse cx="32" cy="40.5" rx="2.6" ry="1.8" fill="#27272A" />
        </svg>
      );
    case 'espresso':
      return (
        <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
          <rect width="64" height="64" fill="#EDE3D9" />
          <path d="M26 20c0-3 2-4 2-6M33 21c0-3 2-4 2-6M39 20c0-3 2-4 2-6" stroke="#8C6D53" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M20 27h21v12a9 9 0 0 1-9 9h-3a9 9 0 0 1-9-9V27z" fill="#5C4033" />
          <path d="M41 30h3.5a4 4 0 0 1 0 8H41" stroke="#5C4033" strokeWidth="2.6" fill="none" />
          <ellipse cx="30.5" cy="27" rx="10.5" ry="2.6" fill="#C69C72" />
        </svg>
      );
    default:
      return null;
  }
}

interface UserAvatarProps {
  avatarChoice?: string | null;
  name?: string | null;
  sizePx?: number;
  roundedClass?: string;
}

/**
 * Calm editorial user avatar supporting curated illustrated vector avatars,
 * external profile image URLs, and a neutral initial fallback (without bold neon blue fills).
 */
export default function UserAvatar({
  avatarChoice,
  name,
  sizePx = 32,
  roundedClass = 'rounded-full',
}: UserAvatarProps) {
  const normalized = normalizeAvatarId(avatarChoice);
  const isImageUrl =
    normalized.startsWith('http://') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('data:') ||
    normalized.startsWith('/');
  const preset = AVATAR_PRESETS.find((p) => p.id === normalized);
  const initial = (name?.trim()?.[0] || 'S').toUpperCase();

  if (isImageUrl) {
    return (
      <div
        className={`${roundedClass} overflow-hidden shrink-0 border flex items-center justify-center`}
        style={{
          width: sizePx,
          height: sizePx,
          borderColor: 'var(--border-default)',
          background: 'var(--surface-3)',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={normalized} alt={name || 'User avatar'} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (preset && preset.id !== 'monogram') {
    return (
      <div
        className={`${roundedClass} overflow-hidden shrink-0 border flex items-center justify-center`}
        style={{
          width: sizePx,
          height: sizePx,
          backgroundColor: preset.bg,
          borderColor: preset.ring,
        }}
      >
        <AvatarArtwork id={preset.id} />
      </div>
    );
  }

  const fontSize = sizePx >= 64 ? 26 : sizePx >= 44 ? 17 : 12;

  return (
    <div
      className={`${roundedClass} shrink-0 border font-bold flex items-center justify-center select-none`}
      style={{
        width: sizePx,
        height: sizePx,
        background: 'var(--surface-3)',
        borderColor: 'var(--border-strong)',
        color: 'var(--text-1)',
        fontSize,
      }}
    >
      {initial}
    </div>
  );
}
