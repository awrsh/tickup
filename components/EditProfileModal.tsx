import React, { useState, useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import Modal from './Modal';
import { DocumentArrowUpIcon } from './Icons';
import { useGetMyProfileQuery, useUpdateMyProfileMutation, getGetMyProfileQueryQueryKey } from '../services/api/users';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [profilePictureFile, setProfilePictureFile] = useState<File | null>(null);
  const [profilePicturePreview, setProfilePicturePreview] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [signatureFile, setSignatureFile] = useState<Blob | null>(null);
  const [error, setError] = useState('');
  const accessToken = localStorage.getItem('tickup_access_token');
  const queryClient = useQueryClient();
  const profilePictureInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  
  const SIGNATURE_WIDTH = 300;
  const SIGNATURE_HEIGHT = 75;

  const { data: profileData, isLoading: isLoadingProfile } = useGetMyProfileQuery({
    query: {
      queryKey: ['getMyProfile'],
      enabled: isOpen && !!accessToken
    },
    axios: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  });

  const updateProfileMutation = useUpdateMyProfileMutation({
    axios: {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    },
    mutation: {
      onSuccess: () => {
        // Invalidate and refetch the profile query to show updated data
        queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryQueryKey() });
        onClose();
        setError('');
      },
      onError: (err: any) => {
        setError(err?.response?.data?.message || 'خطا در به‌روزرسانی پروفایل. لطفاً دوباره تلاش کنید.');
      }
    }
  });

  useEffect(() => {
    if (profileData?.data) {
      setFirstName(profileData.data.firstName || '');
      setLastName(profileData.data.lastName || '');
      // Note: profilePicture and signImage from API would be URLs, not displayed here
      // They would be shown in ViewProfileModal
    }
  }, [profileData]);

  useEffect(() => {
    if (!isOpen) {
      setError('');
      setFirstName('');
      setLastName('');
      setProfilePictureFile(null);
      setProfilePicturePreview(null);
      setSignatureUrl(null);
      setSignatureFile(null);
    }
  }, [isOpen]);

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProfilePictureFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      setProfilePicturePreview(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSignatureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = SIGNATURE_WIDTH;
        canvas.height = SIGNATURE_HEIGHT;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Fill background with white
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, SIGNATURE_WIDTH, SIGNATURE_HEIGHT);

        // Calculate aspect ratio to fit the image inside the canvas
        const scale = Math.min(SIGNATURE_WIDTH / img.width, SIGNATURE_HEIGHT / img.height);
        const x = (SIGNATURE_WIDTH / 2) - (img.width / 2) * scale;
        const y = (SIGNATURE_HEIGHT / 2) - (img.height / 2) * scale;
        
        ctx.drawImage(img, x, y, img.width * scale, img.height * scale);

        const dataUrl = canvas.toDataURL('image/png');
        setSignatureUrl(dataUrl);
        
        // Convert data URL to Blob for API
        canvas.toBlob((blob) => {
          if (blob) {
            setSignatureFile(blob);
          }
        }, 'image/png');
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!firstName.trim() || !lastName.trim()) {
      setError('لطفاً نام و نام خانوادگی را وارد کنید.');
      return;
    }

    const updateData: {
      firstName: string;
      lastName: string;
      profilePicture?: Blob;
      signImage?: Blob;
    } = {
      firstName: firstName.trim(),
      lastName: lastName.trim()
    };

    if (profilePictureFile) {
      updateData.profilePicture = profilePictureFile;
    }

    if (signatureFile) {
      updateData.signImage = signatureFile;
    }

    updateProfileMutation.mutate({
      data: updateData
    });
  };

  const isLoading = isLoadingProfile || updateProfileMutation.isPending;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="ویرایش پروفایل">
      <form onSubmit={handleSubmit} className="space-y-4 text-right px-6 py-4">
        {isLoadingProfile && (
          <div className="flex justify-center items-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
          </div>
        )}

        {!isLoadingProfile && (
          <>
            <div>
              <label htmlFor="profile-firstname" className="block text-sm font-medium text-brand-text dark:text-slate-300">
                نام
              </label>
              <input
                id="profile-firstname"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
                disabled={isLoading}
                className="mt-1 block w-full border border-gray-300 dark:border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm bg-white dark:bg-slate-700 text-brand-text dark:text-slate-200 disabled:opacity-50"
              />
            </div>
            <div>
              <label htmlFor="profile-lastname" className="block text-sm font-medium text-brand-text dark:text-slate-300">
                نام خانوادگی
              </label>
              <input
                id="profile-lastname"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
                disabled={isLoading}
                className="mt-1 block w-full border border-gray-300 dark:border-slate-600 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-brand-primary focus:border-brand-primary sm:text-sm bg-white dark:bg-slate-700 text-brand-text dark:text-slate-200 disabled:opacity-50"
              />
            </div>

            <div className="pt-4 border-t border-gray-200 dark:border-slate-700">
              <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                تصویر پروفایل
              </label>
              <input
                type="file"
                ref={profilePictureInputRef}
                onChange={handleProfilePictureChange}
                className="hidden"
                accept="image/png, image/jpeg, image/jpg"
                disabled={isLoading}
              />
              <div
                onClick={() => !isLoading && profilePictureInputRef.current?.click()}
                className={`mt-1 flex justify-center items-center w-full h-32 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md ${
                  isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-brand-primary'
                } bg-gray-50 dark:bg-slate-700`}
              >
                {profilePicturePreview ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={profilePicturePreview}
                      alt="Profile picture preview"
                      className="max-w-full max-h-24 rounded-full border-2 border-gray-300 dark:border-slate-600"
                    />
                    <span className="mt-2 text-xs text-brand-primary font-semibold">تغییر تصویر</span>
                  </div>
                ) : (
                  <div className="text-center text-brand-subtext dark:text-slate-400">
                    <DocumentArrowUpIcon className="mx-auto h-8 w-8 text-gray-400 dark:text-slate-500" />
                    <p className="mt-1 text-sm">برای آپلود تصویر پروفایل کلیک کنید</p>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-gray-200 dark:border-slate-700">
              <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                امضا
              </label>
              <input
                type="file"
                ref={signatureInputRef}
                onChange={handleSignatureChange}
                className="hidden"
                accept="image/png, image/jpeg"
                disabled={isLoading}
              />
              <div
                onClick={() => !isLoading && signatureInputRef.current?.click()}
                className={`mt-1 flex justify-center items-center w-full h-28 border-2 border-gray-300 dark:border-slate-600 border-dashed rounded-md ${
                  isLoading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-brand-primary'
                } bg-gray-50 dark:bg-slate-700`}
              >
                {signatureUrl ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={signatureUrl}
                      alt="User signature"
                      style={{ width: SIGNATURE_WIDTH, height: SIGNATURE_HEIGHT }}
                      className="max-w-full h-auto border bg-white dark:bg-white"
                    />
                    <span className="mt-2 text-xs text-brand-primary font-semibold">تغییر امضا</span>
                  </div>
                ) : (
                  <div className="text-center text-brand-subtext dark:text-slate-400">
                    <DocumentArrowUpIcon className="mx-auto h-8 w-8 text-gray-400 dark:text-slate-500" />
                    <p className="mt-1 text-sm">برای آپلود امضا کلیک کنید</p>
                    <p className="text-xs">سایز استاندارد: {SIGNATURE_WIDTH}x{SIGNATURE_HEIGHT} پیکسل</p>
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-4">
                <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
              </div>
            )}

            <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-slate-700 space-x-2 space-x-reverse">
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                className="px-4 py-2 bg-gray-200 dark:bg-slate-600 text-gray-800 dark:text-slate-200 rounded-md hover:bg-gray-300 dark:hover:bg-slate-500 transition-colors disabled:opacity-50"
              >
                لغو
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 bg-brand-primary text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {updateProfileMutation.isPending ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
              </button>
            </div>
          </>
        )}
      </form>
    </Modal>
  );
};

export default EditProfileModal;