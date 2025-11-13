import React, { useState, useEffect, useMemo, useRef } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
// FIX: Added many missing types from types.ts
import { User, Objective, KeyResult, CheckIn, ObjectiveSettings, ComponentStyles, KRStatus, CompanyVision, Comment } from './types';
import { MOCK_USERS, MOCK_OBJECTIVES, MOCK_COMPANY_VISION } from './mockData';
import { AIPrompts, DEFAULT_AI_PROMPTS } from './services/geminiService';
import { useFindMyPurposesQuery, getFindMyPurposesQueryQueryKey } from './services/api/purposes';
import type { PurposeSerializer } from './services/api/.ts.schemas';

const queryClient = new QueryClient();

import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import LoginPage from './components/LoginPage';
import DashboardPage from './components/DashboardPage';
import EditProfileModal from './components/EditProfileModal';
import ViewProfileModal from './components/ViewProfileModal';
import ObjectiveSidePanel from './components/ObjectiveSidePanel';
import ObjectiveCreationWizard from './components/ObjectiveCreationWizard';
import SmartObjectiveWizard from './components/SmartObjectiveWizard';
import EditObjectiveModal from './components/EditObjectiveModal';
import ConfirmationModal from './components/ConfirmationModal';
import ArchivedItemsModal from './components/ArchivedItemsModal';
import AddKeyResultModal from './components/AddKeyResultModal';
import EditKeyResultModal from './components/EditKeyResultModal';
import UpdateKRModal from './components/UpdateKRModal';
import { ObjectiveCategoryId } from './types';

type Theme = 'light' | 'dark';

const usePersistentState = <T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] => {
    const [state, setInternalState] = useState<T>(() => {
        try {
            const item = window.localStorage.getItem(key);
            return item ? JSON.parse(item) : initialValue;
        } catch (error) {
            console.error(`Error reading localStorage key “${key}”:`, error);
            return initialValue;
        }
    });

    const setState: React.Dispatch<React.SetStateAction<T>> = (newValue) => {
        try {
            const valueToStore = newValue instanceof Function ? newValue(state) : newValue;
            setInternalState(valueToStore);
            window.localStorage.setItem(key, JSON.stringify(valueToStore));
        } catch (error) {
            console.error(`Error setting localStorage key “${key}”:`, error);
        }
    };


    return [state, setState];
};

// Inner component that uses React Query hooks (must be inside QueryClientProvider)
const AppContent: React.FC<{
    currentUser: User | null;
    setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
    isAuthenticated: boolean;
    setIsAuthenticated: React.Dispatch<React.SetStateAction<boolean>>;
    users: User[];
    setUsers: React.Dispatch<React.SetStateAction<User[]>>;
    objectives: Objective[];
    setObjectives: React.Dispatch<React.SetStateAction<Objective[]>>;
    companyVision: CompanyVision;
    setCompanyVision: React.Dispatch<React.SetStateAction<CompanyVision>>;
    loginError: string;
    setLoginError: React.Dispatch<React.SetStateAction<string>>;
    isLoggingIn: boolean;
    setIsLoggingIn: React.Dispatch<React.SetStateAction<boolean>>;
}> = ({
    currentUser,
    setCurrentUser,
    isAuthenticated,
    setIsAuthenticated,
    users,
    setUsers,
    objectives,
    setObjectives,
    companyVision,
    setCompanyVision,
    loginError,
    setLoginError,
    isLoggingIn,
    setIsLoggingIn,
}) => {
    const accessToken = typeof window !== 'undefined' ? localStorage.getItem('tickup_access_token') : null;

    // Fetch purposes from API
    const { data: purposesData } = useFindMyPurposesQuery({
        query: {
            enabled: !!isAuthenticated && !!accessToken,
            queryKey: getFindMyPurposesQueryQueryKey(),
        } as any, // Type workaround - queryKey is auto-generated but type requires it
        axios: {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    });

    // Debug: Log the purposes data structure
    useEffect(() => {
        if (purposesData) {
            console.log('Purposes data received:', purposesData);
            console.log('Purposes data.data:', purposesData.data);
            console.log('Purposes data.data.data:', purposesData.data?.data);
        }
    }, [purposesData]);

    // Track last synced purposes to prevent infinite loops
    const lastSyncedPurposesRef = useRef<string>('');

    // Helper function to convert PurposeSerializer to Objective
    const convertPurposeToObjective = (purpose: PurposeSerializer): Objective => {
        // Extract quarter from season title if available (e.g., "Q1 - بهار 1404" -> "1404-Q1")
        let quarter: string | undefined;
        if (purpose.season?.title) {
            console.log('Extracting quarter from season title:', purpose.season.title);
            const match = purpose.season.title.match(/Q(\d)\s*-\s*[^0-9]*(\d{4})/);
            if (match) {
                quarter = `${match[2]}-Q${match[1]}`;
                console.log('Extracted quarter:', quarter);
            } else {
                console.log('No match found for quarter extraction');
            }
        } else {
            console.log('No season title found for purpose:', purpose.id);
        }

        // Get parent ID from alignmentOkr if available
        const parentId = purpose.alignmentOkr ? `purpose-${purpose.alignmentOkr.id}` : undefined;

        return {
            id: `purpose-${purpose.id}`, // Use purpose- prefix to distinguish from local objectives
            title: purpose.title,
            description: purpose.summary || '',
            ownerId: `user-${purpose.user.id}`, // Convert numeric user ID to string format
            keyResults: [], // Purposes from API don't have key results yet
            color: purpose.color || undefined,
            endDate: purpose.deadLine || undefined,
            quarter: quarter,
            parentId: parentId,
            isArchived: false,
            // Add default category if needed for display
            category: undefined, // Purposes don't have categories in the API
        };
    };

    // Sync API purposes with local objectives
    useEffect(() => {
        const purposesArray = purposesData?.data?.data;
        console.log('Sync effect triggered. purposesArray:', purposesArray);
        
        if (!purposesArray || !Array.isArray(purposesArray)) {
            console.log('No purposes array or not an array');
            return;
        }
        
        if (purposesArray.length === 0) {
            console.log('Purposes array is empty');
            return;
        }
        
        const apiPurposes: PurposeSerializer[] = purposesArray;
        // Create a stable string representation to compare
        const purposesKey = JSON.stringify(apiPurposes.map(p => ({ id: p.id, title: p.title, summary: p.summary, color: p.color, deadLine: p.deadLine })));
        
        // Skip if we've already synced this data
        if (lastSyncedPurposesRef.current === purposesKey) {
            console.log('Skipping sync - data unchanged');
            return;
        }
        
        console.log('Syncing purposes:', apiPurposes.length, 'purposes');
        console.log('API purposes:', apiPurposes);
        const convertedObjectives = apiPurposes.map(convertPurposeToObjective);
        console.log('Converted objectives:', convertedObjectives);
        
        setObjectives(prev => {
            console.log('Previous objectives count:', prev.length);
            // Create a map of existing objectives by their API ID (if they have purpose- prefix)
            const existingApiObjectives = new Map<string, Objective>(
                prev
                    .filter(obj => obj.id.startsWith('purpose-'))
                    .map(obj => {
                        const apiId = obj.id.replace('purpose-', '');
                        return [apiId, obj];
                    })
            );

            // Merge: keep local objectives that don't come from API, and update/add API objectives
            const localOnlyObjectives = prev.filter(obj => !obj.id.startsWith('purpose-'));
            const mergedApiObjectives = convertedObjectives.map(apiObj => {
                const apiId = apiObj.id.replace('purpose-', '');
                const existing = existingApiObjectives.get(apiId);
                // Preserve keyResults from existing objective if it exists
                if (existing && existing.keyResults) {
                    return { ...apiObj, keyResults: existing.keyResults };
                }
                return apiObj;
            });

            const newObjectives = [...localOnlyObjectives, ...mergedApiObjectives];
            console.log('New objectives count:', newObjectives.length, 'Local:', localOnlyObjectives.length, 'API:', mergedApiObjectives.length);
            console.log('All new objectives:', newObjectives);
            
            // Update the ref to track that we've synced this data
            lastSyncedPurposesRef.current = purposesKey;
            
            return newObjectives;
        });
    }, [purposesData]); // Depend on the whole purposesData object

    // Check for access token on mount
    useEffect(() => {
        const accessToken = localStorage.getItem('tickup_access_token');
        if (accessToken) {
            // Token exists, user is authenticated
            setIsAuthenticated(true);
            // Set a mock user for now - you might want to fetch user data from API
            if (!currentUser) {
                // Create a temporary user object or fetch from API
                const mockUser: User = {
                    id: 'user-1',
                    name: 'کاربر',
                    username: 'user',
                    password: '',
                    role: 'member',
                    avatarUrl: ''
                };
                setCurrentUser(mockUser);
            }
        }
    }, [currentUser, setCurrentUser]);

    const [isEditProfileModalOpen, setIsEditProfileModalOpen] = useState(false);
    const [isViewProfileModalOpen, setIsViewProfileModalOpen] = useState(false);
    const [selectedObjectiveId, setSelectedObjectiveId] = useState<string | null>(null);
    const [initialKRId, setInitialKRId] = useState<string | null>(null);
    const [isObjectiveWizardOpen, setIsObjectiveWizardOpen] = useState(false);
    const [isSmartWizardOpen, setIsSmartWizardOpen] = useState(false);
    const [objectiveToEdit, setObjectiveToEdit] = useState<Objective | null>(null);
    const [keyResultToEdit, setKeyResultToEdit] = useState<{ objectiveId: string; krId: string } | null>(null);
    const [isAddKrModalOpen, setIsAddKrModalOpen] = useState(false);
    const [confirmation, setConfirmation] = useState<{ isOpen: boolean, title: string, message: string, onConfirm: () => void }>({ isOpen: false, title: '', message: '', onConfirm: () => { } });
    const [isArchivedModalOpen, setIsArchivedModalOpen] = useState(false);
    const [krToCheckin, setKrToCheckin] = useState<{ objectiveId: string, krId: string } | null>(null);

    const [theme, setTheme] = usePersistentState<Theme>('theme', 'light');

    const [aiPrompts, setAIPrompts] = usePersistentState<AIPrompts>('tickup_aiPrompts', DEFAULT_AI_PROMPTS);
    const [objectiveSettings, setObjectiveSettings] = usePersistentState<ObjectiveSettings>('tickup_objectiveSettings', { hierarchicalViewStyle: 'ADVANCED_ORG_CHART' });
    const [componentStyles, setComponentStyles] = usePersistentState<ComponentStyles>('tickup_componentStyles', {
        popups: { fontFamily: 'Vazirmatn, sans-serif', fontSize: 'base', primaryColor: '#2563EB', backgroundColor: 'bg-white' },
        strategyCards: { fontFamily: 'Vazirmatn, sans-serif', fontSize: 'base', primaryColor: '#2563EB', backgroundColor: 'bg-white' },
    });

    const handleLoginSuccess = () => {
        setIsAuthenticated(true);
        setLoginError('');
        // Create a mock user for now - you might want to fetch user data from API
        const mockUser: User = {
            id: 'user-1',
            name: 'کاربر',
            username: 'user',
            password: '',
            role: 'member',
            avatarUrl: ''
        };
        setCurrentUser(mockUser);
    };

    const performLogout = () => {
        setCurrentUser(null);
        setIsAuthenticated(false);
        localStorage.removeItem('tickup_access_token');
    };

    const handleLogout = () => {
        setConfirmation({
            isOpen: true,
            title: 'خروج از حساب کاربری',
            message: 'آیا از خروج از حساب کاربری خود اطمینان دارید؟',
            onConfirm: performLogout
        });
    };

    const selectedObjective = useMemo(() =>
        selectedObjectiveId ? objectives.find(o => o.id === selectedObjectiveId) : null
        , [selectedObjectiveId, objectives]);

    const keyResultToEditData = useMemo(() => {
        if (!keyResultToEdit) return null;
        const objective = objectives.find(o => o.id === keyResultToEdit.objectiveId);
        const kr = objective?.keyResults.find(k => k.id === keyResultToEdit.krId);
        if (!objective || !kr) return null;
        return { objectiveId: objective.id, kr };
    }, [keyResultToEdit, objectives]);

    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, [theme]);

    const handleUpdateUser = (userId: string, name: string, username: string, password?: string, signatureUrl?: string | null) => {
        setUsers(prev => prev.map(u => u.id === userId ? { ...u, name, username, password: password || u.password, signatureUrl: signatureUrl === null ? undefined : signatureUrl || u.signatureUrl } : u));
        if (currentUser?.id === userId) {
            setCurrentUser(prev => prev ? { ...prev, name, username, password: password || prev.password, signatureUrl: signatureUrl === null ? undefined : signatureUrl || prev.signatureUrl } : null);
        }
    }

    const handleSaveObjective = (objectiveData: Omit<Objective, 'id' | 'keyResults'>, keyResultsData: Omit<KeyResult, 'id'>[]) => {
        const newObjective: Objective = { ...objectiveData, id: `obj-${Date.now()}`, keyResults: keyResultsData.map((kr, i) => ({ ...kr, id: `kr-${Date.now()}-${i}`, currentValue: kr.startValue || 0, checkIns: [] })) };
        setObjectives(prev => [...prev, newObjective]);
        setIsObjectiveWizardOpen(false);
        setIsSmartWizardOpen(false);
        return newObjective; // Return new objective for AI chat panel
    };

    const handleAddKeyResult = (krSubmission: Omit<KeyResult, 'id' | 'checkIns' | 'currentValue'> & { objectiveId?: string }) => {
        if (!krSubmission.objectiveId) return;
        const { objectiveId, ...krData } = krSubmission;

        setObjectives(prev => prev.map(obj => {
            if (obj.id === objectiveId) {
                const newKeyResult: KeyResult = {
                    ...(krData as Omit<KeyResult, 'id'>),
                    id: `kr-${Date.now()}`,
                    currentValue: krData.startValue ?? 0,
                    checkIns: [],
                };
                return { ...obj, keyResults: [...obj.keyResults, newKeyResult] };
            }
            return obj;
        }));
        setIsAddKrModalOpen(false);
    };

    const handleKeyResultCheckin = (objectiveId: string, krId: string, value: number, rating: number, report: { tasksDone: string, tasksNext: string, challenges: string }, challengeDifficulty: number, challengeTagIds: string[], status?: KRStatus) => {
        setObjectives(prev => prev.map(obj => {
            if (obj.id !== objectiveId) return obj;
            return {
                ...obj,
                keyResults: obj.keyResults.map(kr => {
                    if (kr.id !== krId) return kr;
                    const newCheckin: CheckIn = { id: `ci-${Date.now()}`, date: new Date().toISOString(), value, rating, report, challengeDifficulty, challengeTagIds };
                    return {
                        ...kr,
                        currentValue: value,
                        checkIns: [...(kr.checkIns || []), newCheckin],
                        ...(status && { status })
                    };
                })
            }
        }));
    };

    const handleKeyResultAddComment = (objectiveId: string, krId: string, text: string) => {
        setObjectives(prev => prev.map(obj => {
            if (obj.id !== objectiveId) return obj;
            return {
                ...obj,
                keyResults: obj.keyResults.map(kr => {
                    if (kr.id !== krId) return kr;
                    const newComment: Comment = { id: `comment-${Date.now()}`, authorId: currentUser!.id, text, createdAt: new Date().toISOString() };
                    return { ...kr, comments: [...(kr.comments || []), newComment] };
                })
            }
        }));
    };
    const handleDeleteObjective = (objectiveId: string) => setConfirmation({ isOpen: true, title: 'حذف هدف', message: 'آیا از حذف این هدف اطمینان دارید؟', onConfirm: () => setObjectives(prev => prev.filter(o => o.id !== objectiveId)) });
    const handleDeleteKeyResult = (objectiveId: string, keyResultId: string) => setConfirmation({ isOpen: true, title: 'حذف نتیجه کلیدی', message: 'آیا از حذف این نتیجه کلیدی اطمینان دارید؟', onConfirm: () => setObjectives(prev => prev.map(o => o.id === objectiveId ? { ...o, keyResults: o.keyResults.filter(kr => kr.id !== keyResultId) } : o)) });
    const handleUpdateObjectiveDetails = (objectiveId: string, title: string, description: string, category: ObjectiveCategoryId, parentId: string | undefined, color: string, endDate: string | undefined, isDefault: boolean, quarter: string | undefined) => setObjectives(prev => {
        let newObjectives = [...prev];
        if (isDefault) {
            newObjectives = newObjectives.map(o => o.id !== objectiveId ? { ...o, isDefault: false } : o);
        }
        return newObjectives.map(o => o.id === objectiveId ? { ...o, title, description, category, parentId, color, endDate, isDefault, quarter } : o);
    });

    const handleUpdateKeyResultDetails = (objectiveId: string, krId: string, updates: Partial<KeyResult>) => {
        setObjectives(prev => prev.map(o => {
            if (o.id === objectiveId) {
                const newKeyResults = o.keyResults.map(k => k.id === krId ? { ...k, ...updates } : k);
                return { ...o, keyResults: newKeyResults };
            }
            return o;
        }));
    };
    const handleArchiveObjective = (objectiveId: string) => setObjectives(prev => prev.map(o => o.id === objectiveId ? { ...o, isArchived: true } : o));
    const handleUnarchiveObjective = (objectiveId: string) => setObjectives(prev => prev.map(o => o.id === objectiveId ? { ...o, isArchived: false } : o));
    const handleArchiveKeyResult = (objectiveId: string, keyResultId: string) => setObjectives(prev => prev.map(o => o.id === objectiveId ? { ...o, keyResults: o.keyResults.map(kr => kr.id === keyResultId ? { ...kr, isArchived: true } : kr) } : o));
    const handleUnarchiveKeyResult = (objectiveId: string, keyResultId: string) => setObjectives(prev => prev.map(o => o.id === objectiveId ? { ...o, keyResults: o.keyResults.map(kr => kr.id === keyResultId ? { ...kr, isArchived: false } : kr) } : o));
    const handleSelectKeyResult = (objectiveId: string, krId: string) => {
        setSelectedObjectiveId(objectiveId);
        setInitialKRId(krId);
    };

    if (!isAuthenticated || !currentUser) {
        return (
            <LoginPage onLoginSuccess={handleLoginSuccess} error={loginError} isLoading={isLoggingIn} />
        );
    }

    const objectivePanelProps = {
        objective: selectedObjective,
        users,
        objectives,
        onClose: () => {
            setSelectedObjectiveId(null);
            setInitialKRId(null);
        },
        onDeleteKeyResult: handleDeleteKeyResult,
        onUpdateKeyResultDetails: handleUpdateKeyResultDetails,
        onEditKeyResult: (krId: string) => {
            if (selectedObjectiveId) {
                setKeyResultToEdit({ objectiveId: selectedObjectiveId, krId: krId });
            }
        },
        onArchiveKeyResult: handleArchiveKeyResult,
        onCheckin: handleKeyResultCheckin,
        onAddComment: handleKeyResultAddComment,
        challengeTags: [],
        currentUser: currentUser!,
        isFullscreen: false, // You might want to manage this state here if needed globally
        onToggleFullscreen: () => { },
        onOpenProgramDesigner: (objId: string, krId: string) => { },
        // Props that are no longer needed
        projects: [],
        tasks: [],
        documents: [],
        boards: [],
        onNavigateToBoardFromKR: () => { },
        onOpenDocument: () => { },
        onSelectTask: () => { },
        strategies: [],
        indices: [],
    };

    return (
        <div className="flex h-screen bg-brand-secondary dark:bg-slate-900" dir="rtl">
                <Sidebar
                    currentUser={currentUser}
                    onLogout={handleLogout}
                    onEditProfile={() => setIsEditProfileModalOpen(true)}
                    onViewProfile={() => setIsViewProfileModalOpen(true)}
                    sidebarConfig={{ navItems: [] } as any}
                />

                <div className={`flex-1 flex flex-row overflow-hidden md:mr-64`}>
                    <div className="flex-1 flex flex-col min-w-0 transition-all duration-300">
                        <Header
                            pageTitle="اهداف"
                            onOpenArchivedModal={() => setIsArchivedModalOpen(true)}
                            onExportProgram={() => window.dispatchEvent(new CustomEvent('exportProgramView'))}
                        />
                        <main className="flex-1 overflow-y-auto bg-white dark:bg-slate-800">
                            <div className="p-4 md:p-6 h-full">
                                <DashboardPage
                                    objectives={objectives} users={users} onSelectObjective={(obj) => setSelectedObjectiveId(obj.id)}
                                    onAddNewObjective={() => setIsObjectiveWizardOpen(true)}
                                    onSelectKeyResult={handleSelectKeyResult} onOpenAddKrModal={() => setIsAddKrModalOpen(true)}
                                    onEditObjective={setObjectiveToEdit}
                                    onDeleteObjective={handleDeleteObjective} onDeleteKeyResult={handleDeleteKeyResult} onUpdateKeyResultDetails={handleUpdateKeyResultDetails}
                                    objectiveSettings={objectiveSettings} onArchiveObjective={handleArchiveObjective} onArchiveKeyResult={handleArchiveKeyResult}
                                    onStartSmartWizard={() => setIsSmartWizardOpen(true)}
                                    onEditKeyResult={(objectiveId, krId) => setKeyResultToEdit({ objectiveId, krId })}
                                    // FIX: Added missing prop
                                    onAddKeyResult={() => setIsAddKrModalOpen(true)}
                                />
                            </div>
                        </main>
                    </div>
                </div>

                {/* Global Modals & Side Panels */}
                {isEditProfileModalOpen && <EditProfileModal isOpen={isEditProfileModalOpen} onClose={() => setIsEditProfileModalOpen(false)} />}
                {isViewProfileModalOpen && <ViewProfileModal isOpen={isViewProfileModalOpen} onClose={() => setIsViewProfileModalOpen(false)} />}
                {selectedObjective && <ObjectiveSidePanel {...objectivePanelProps} />}
                {isObjectiveWizardOpen && <ObjectiveCreationWizard isOpen={isObjectiveWizardOpen} onClose={() => setIsObjectiveWizardOpen(false)} onSubmit={handleSaveObjective as any} users={users} objectives={objectives} defaultOwnerId={currentUser.id} styleSettings={componentStyles.popups} aiPrompts={aiPrompts} />}
                {isSmartWizardOpen && <SmartObjectiveWizard isOpen={isSmartWizardOpen} onClose={() => setIsSmartWizardOpen(false)} onSubmit={handleSaveObjective as any} users={users} defaultOwnerId={currentUser.id} styleSettings={componentStyles.popups} aiPrompts={aiPrompts} companyVision={companyVision} />}
                {/* FIX: Changed onSubmit prop to pass handleUpdateObjectiveDetails directly */}
                {objectiveToEdit && <EditObjectiveModal isOpen={!!objectiveToEdit} onClose={() => setObjectiveToEdit(null)} objective={objectiveToEdit} objectives={objectives} onSubmit={handleUpdateObjectiveDetails} />}
                {keyResultToEditData && (
                    <EditKeyResultModal
                        isOpen={!!keyResultToEditData}
                        onClose={() => setKeyResultToEdit(null)}
                        kr={keyResultToEditData.kr}
                        objectiveId={keyResultToEditData.objectiveId}
                        users={users}
                        onUpdate={handleUpdateKeyResultDetails}
                    />
                )}
                {isAddKrModalOpen && (
                    <AddKeyResultModal
                        isOpen={isAddKrModalOpen}
                        onClose={() => setIsAddKrModalOpen(false)}
                        objectives={objectives.filter(o => !o.isArchived)}
                        users={users}
                        onAddKeyResult={handleAddKeyResult}
                        aiPrompts={aiPrompts}
                        styleSettings={componentStyles.popups}
                    />
                )}
                {confirmation.isOpen && <ConfirmationModal isOpen={confirmation.isOpen} onClose={() => setConfirmation({ ...confirmation, isOpen: false })} onConfirm={() => { confirmation.onConfirm(); setConfirmation({ ...confirmation, isOpen: false }); }} title={confirmation.title} message={confirmation.message} />}
                {isArchivedModalOpen && <ArchivedItemsModal isOpen={isArchivedModalOpen} onClose={() => setIsArchivedModalOpen(false)} objectives={objectives} onUnarchiveObjective={handleUnarchiveObjective} onUnarchiveKeyResult={handleUnarchiveKeyResult} />}
                {krToCheckin && (
                    <UpdateKRModal
                        isOpen={!!krToCheckin}
                        onClose={() => setKrToCheckin(null)}
                        kr={objectives.find(o => o.id === krToCheckin.objectiveId)?.keyResults.find(k => k.id === krToCheckin.krId)!}
                        onSubmit={handleKeyResultCheckin as any}
                        challengeTags={[]}
                        objectives={objectives}
                    />
                )}
            </div>
    );
};

const App: React.FC = () => {
    const [currentUser, setCurrentUser] = usePersistentState<User | null>('tickup_currentUser', null);
    const [loginError, setLoginError] = useState('');
    const [isLoggingIn, setIsLoggingIn] = useState(false);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const [users, setUsers] = usePersistentState<User[]>('tickup_users', MOCK_USERS);
    const [objectives, setObjectives] = usePersistentState<Objective[]>('tickup_objectives', MOCK_OBJECTIVES);
    const [companyVision, setCompanyVision] = usePersistentState<CompanyVision>('tickup_companyVision', MOCK_COMPANY_VISION);

    return (
        <QueryClientProvider client={queryClient}>
            <AppContent
                currentUser={currentUser}
                setCurrentUser={setCurrentUser}
                isAuthenticated={isAuthenticated}
                setIsAuthenticated={setIsAuthenticated}
                users={users}
                setUsers={setUsers}
                objectives={objectives}
                setObjectives={setObjectives}
                companyVision={companyVision}
                setCompanyVision={setCompanyVision}
                loginError={loginError}
                setLoginError={setLoginError}
                isLoggingIn={isLoggingIn}
                setIsLoggingIn={setIsLoggingIn}
            />
        </QueryClientProvider>
    );
};

export default App;
