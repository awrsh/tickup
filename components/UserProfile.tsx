import React, { useState, useEffect, useRef } from 'react';
import { User } from '../types';
import { useGetMyProfileQuery } from '../services/api/users';

const IMAGE_BASE_URL = 'https://creative-home--bucket.storage.c2.liara.space';

const getImageUrl = (imagePath: string | { [key: string]: unknown } | null | undefined): string | null => {
    if (!imagePath) return null;
    if (typeof imagePath === 'string') {
        // If it's already a full URL, return it
        if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
            return imagePath;
        }
        // Otherwise, construct the full URL
        const path = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        return `${IMAGE_BASE_URL}${path}`;
    }
    // If it's an object, try to get the URL or path
    const path = (imagePath as any)?.url || (imagePath as any)?.path || (imagePath as any);
    if (typeof path === 'string') {
        if (path.startsWith('http://') || path.startsWith('https://')) {
            return path;
        }
        const normalizedPath = path.startsWith('/') ? path : `/${path}`;
        return `${IMAGE_BASE_URL}${normalizedPath}`;
    }
    return null;
};

interface UserProfileProps {
  currentUser: User;
  onLogout: () => void;
  onEditProfile: () => void;
  onViewProfile: () => void;
  isCollapsed?: boolean;
}

const UserProfile: React.FC<UserProfileProps> = ({ currentUser, onLogout, onEditProfile, onViewProfile, isCollapsed = false }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const accessToken = localStorage.getItem('tickup_access_token');

  const { data: profileData } = useGetMyProfileQuery({
    query: {
      queryKey: ['getMyProfile'],
      enabled: !!accessToken
    },
    axios: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  const profilePictureUrl = profileData?.data?.profilePicture 
    ? getImageUrl(profileData.data.profilePicture) 
    : null;
  
  const displayName = profileData?.data 
    ? `${profileData.data.firstName || ''} ${profileData.data.lastName || ''}`.trim() || currentUser.name
    : currentUser.name;
  
  const avatarUrl = profilePictureUrl || currentUser.avatarUrl || '';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsMenuOpen(!isMenuOpen)}
        title={displayName}
        className={`flex items-center focus:outline-none p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700 transition-colors`}
      >
        {avatarUrl ? (
          <img
            className="h-8 w-8 rounded-full object-cover"
            src={avatarUrl}
            alt={displayName}
            onError={(e) => {
              // Fallback to a default avatar or hide the image
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="h-8 w-8 rounded-full bg-gray-300 dark:bg-slate-600 flex items-center justify-center text-xs font-semibold text-gray-600 dark:text-slate-300">
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}
      </button>
      {isMenuOpen && (
        <div className="origin-bottom-right absolute right-0 bottom-full mb-2 w-48 rounded-md shadow-lg py-1 bg-white ring-1 ring-black ring-opacity-5 z-50 animate-fade-in">
          <button
            onClick={() => { onViewProfile(); setIsMenuOpen(false); }}
            className="block w-full text-right px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
          >
            مشاهده پروفایل
          </button>
          <button
            onClick={() => { onEditProfile(); setIsMenuOpen(false); }}
            className="block w-full text-right px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
          >
            ویرایش پروفایل
          </button>
          <button
            onClick={onLogout}
            className="block w-full text-right px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 transition-colors"
          >
            خروج
          </button>
        </div>
      )}
    </div>
  );
};

export default UserProfile;