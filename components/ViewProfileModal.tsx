import React from 'react';
import Modal from './Modal';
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

interface ViewProfileModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const ViewProfileModal: React.FC<ViewProfileModalProps> = ({ isOpen, onClose }) => {
    const accessToken = localStorage.getItem('tickup_access_token');

    const { data, isLoading, error } = useGetMyProfileQuery({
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

    const userProfile = data?.data;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="مشاهده پروفایل" size="lg">
            <div className="space-y-6 text-right px-6 py-4">
                {isLoading && (
                    <div className="flex justify-center items-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-primary"></div>
                    </div>
                )}

                {error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-4">
                        <p className="text-sm text-red-800 dark:text-red-200">
                            خطا در بارگذاری اطلاعات پروفایل. لطفاً دوباره تلاش کنید.
                        </p>
                    </div>
                )}

                {!isLoading && !error && userProfile && (
                    <div className="space-y-4">
                        {/* Profile Picture */}
                        {userProfile.profilePicture && getImageUrl(userProfile.profilePicture) && (
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-2">
                                    تصویر پروفایل
                                </label>
                                <div className="flex justify-center">
                                    <img
                                        src={getImageUrl(userProfile.profilePicture) || ''}
                                        alt="Profile picture"
                                        className="w-32 h-32 rounded-full border-2 border-gray-300 dark:border-slate-600 object-cover"
                                        onError={(e) => {
                                            (e.target as HTMLImageElement).style.display = 'none';
                                        }}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                    نام
                                </label>
                                <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                    {userProfile.firstName || '-'}
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                    نام خانوادگی
                                </label>
                                <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                    {userProfile.lastName || '-'}
                                </p>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                ایمیل
                            </label>
                            <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                {userProfile.phoneNumber || '-'}
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                وضعیت تأیید شماره تلفن
                            </label>
                            <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                {userProfile.isPhoneVerified ? 'تأیید شده' : 'تأیید نشده'}
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                نقش
                            </label>
                            <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                {userProfile.role === 'super-admin' ? 'مدیر کل' :
                                    userProfile.role === 'admin' ? 'مدیر' :
                                        userProfile.role === 'user' ? 'کاربر' :
                                            userProfile.role}
                            </p>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-1">
                                شناسه کاربری
                            </label>
                            <p className="text-sm text-brand-subtext dark:text-slate-400 bg-gray-50 dark:bg-slate-700 rounded-md px-3 py-2">
                                {userProfile.id}
                            </p>
                        </div>

                        {/* Signature Image */}
                        {userProfile.signImage && getImageUrl(userProfile.signImage) && (
                            <div>
                                <label className="block text-sm font-medium text-brand-text dark:text-slate-300 mb-2">
                                    امضا
                                </label>
                                <div className="flex justify-center bg-gray-50 dark:bg-slate-700 rounded-md p-4">
                                    <img
                                        src={getImageUrl(userProfile.signImage) || ''}
                                        alt="User signature"
                                        className="max-w-full h-auto border bg-white dark:bg-white rounded"
                                        style={{ maxHeight: '150px' }}
                                        onError={(e) => {
                                            (e.target as HTMLImageElement).style.display = 'none';
                                        }}
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-slate-700">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-brand-primary text-white rounded-md hover:bg-blue-700 transition-colors"
                    >
                        بستن
                    </button>
                </div>
            </div>
        </Modal>
    );
};

export default ViewProfileModal;

