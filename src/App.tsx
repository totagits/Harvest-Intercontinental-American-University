import React, { useState, useEffect } from 'react';
import { setSessionCsrf } from './services/session';
import { defaultPortalModule, isPortalModuleAvailable, PORTAL_MODULES } from './portal/moduleRegistry';
import { PublicNavbar } from './components/public/PublicNavbar';
import {DedicatedAppEntry} from './components/portal/DedicatedAppEntry';
import { PublicHero } from './components/public/PublicHero';
import { PublicAbout } from './components/public/PublicAbout';
import { PublicVirtualTour } from './components/public/PublicVirtualTour';
import { PublicCampusContent } from './components/public/PublicCampusContent';
import { PublicCmsSection } from './components/public/PublicCmsSection';
import { PublicNewsEvents } from './components/public/PublicNewsEvents';
import { PublicColleges, resolvePublicDegree } from './components/public/PublicColleges';
import { PublicDegreeDetail } from './components/public/PublicDegreeDetail';
import { PublicAdmissions } from './components/public/PublicAdmissions';
import { PublicCalendar } from './components/public/PublicCalendar';
import { PublicDEI } from './components/public/PublicDEI';
import { PublicFooter } from './components/public/PublicFooter';
import { PublicLeaderProfile } from './components/public/PublicLeaderProfile';
import type {PublicStaffEntry} from './data/publicStaff';
import {isPublicStaffEntry} from './data/publicStaff';
import {WebsiteStaffProfiles} from './components/portal/WebsiteStaffProfiles';
import {CampusContentConsole} from './components/portal/CampusContentConsole';
import {WebsiteCmsConsole} from './components/portal/WebsiteCmsConsole';
import {WebsiteNewsEventsConsole} from './components/portal/WebsiteNewsEventsConsole';
import { resolveLeaderProfile } from './data/leadershipData';

import { PortalHeader } from './components/portal/PortalHeader';
import { PortalSidebar } from './components/portal/PortalSidebar';
import { PortalLoginModal } from './components/portal/PortalLoginModal';
import WorkspaceApp from './WorkspaceApp';
import { UniversityDemoLauncher, UniversityDemoRoleBar, type UniversityDemoRole } from './components/portal/UniversityDemoLauncher';
import { TaskManagementDashboard } from './components/portal/TaskManagementDashboard';
import { IntegratedAnalyticsHub } from './components/portal/IntegratedAnalyticsHub';
import { FacultyAdminDashboard } from './components/portal/FacultyAdminDashboard';
import { AcademicPlanningRegistration } from './components/portal/AcademicPlanningRegistration';
import {CourseSectionManagement} from './components/portal/CourseSectionManagement';
import { CurriculumStudio } from './components/portal/CurriculumStudio';
import {GlobalAcademicCollaborationHub} from './components/portal/GlobalAcademicCollaborationHub';
import {CollaborationEventsWorkspace} from './components/portal/CollaborationEventsWorkspace';
import { PartnerAdministration } from './components/portal/PartnerAdministration';
import {PartnerResourceExchange} from './components/portal/PartnerResourceExchange';
import {PartnerDistributionConsole} from './components/portal/PartnerDistributionConsole';
import {PartnerAcademicLibrary} from './components/portal/PartnerAcademicLibrary';
import {WebsiteVideoLibrary} from './components/portal/WebsiteVideoLibrary';
import { SecureStudentWorkspace } from './components/portal/SecureStudentWorkspace';
import {StudentCoursePlanning} from './components/portal/StudentCoursePlanning';
import {StudentAddDropWorkflow} from './components/portal/StudentAddDropWorkflow';
import {StudentCourseBoard} from './components/portal/StudentCourseBoard';
import {StudentFinancialStatement} from './components/portal/StudentFinancialStatement';
import {StudentAssistanceRequests} from './components/portal/StudentAssistanceRequests';
import { AdmissionsReviewModule } from './components/portal/AdmissionsReviewModule';
import {RegistrarStudentLinking} from './components/portal/RegistrarStudentLinking';
import {StagingStudentRecordSetup} from './components/portal/StagingStudentRecordSetup';
import { FinanceBursarModule } from './components/portal/FinanceBursarModule';
import {FinanceRegistrationHandoff} from './components/portal/FinanceRegistrationHandoff';
import {FinancePaymentWorkflow} from './components/portal/FinancePaymentWorkflow';
import { PolicyComplianceRegister } from './components/portal/PolicyComplianceRegister';
import { PrintableDocumentModal } from './components/portal/PrintableDocumentModal';
import { PortalThemeSettingsModal } from './components/portal/PortalThemeSettingsModal';
import { PortalQuickActionsMenu } from './components/portal/PortalQuickActionsMenu';
import { VirtualClassroomCollab } from './components/portal/VirtualClassroomCollab';
import { AccountCenter } from './components/portal/AccountCenter';

import { UserProfile, StudentProfileData, StudentRegistrationItem, FinancialAccount } from './types';
import { api } from './services/api';
import {
  ThemeMode,
  resolveUserTheme,
  toggleTheme,
  applyThemeToDom,
  THEME_STORAGE_KEY,
} from './utils/themeManager';

export default function App() {
  // Current view mode: 'public' or 'portal'
  const [viewMode, setViewMode] = useState<'public' | 'portal'>('public');
  // The demo route is an alternative entry to the REAL HIAU operational ERP.
  // Only the isolated demo host can activate its role launcher.
  const isDemoRoute = window.location.pathname === '/demo' || window.location.pathname.startsWith('/demo/');
  const [demoStatus, setDemoStatus] = useState<'loading' | 'enabled' | 'disabled'>(isDemoRoute ? 'loading' : 'disabled');
  const [demoRoles, setDemoRoles] = useState<UniversityDemoRole[]>([]);
  useEffect(() => {
    if (!isDemoRoute) return;
    let alive = true;
    fetch('/api/demo/status', { credentials: 'same-origin', cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw Error('Demo unavailable.');
        return response.json();
      })
      .then(result => {
        if (!alive) return;
        setDemoRoles(Array.isArray(result.roles) ? result.roles : []);
        setDemoStatus(result.enabled && result.sharedPilot === false ? 'enabled' : 'disabled');
      })
      .catch(() => { if (alive) setDemoStatus('disabled'); });
    return () => { alive = false; };
  }, [isDemoRoute]);
  const [activePublicSection, setActivePublicSection] = useState('hero');
  const [activeLeaderProfileId, setActiveLeaderProfileId] = useState<string | null>(null);
  const [publishedStaff,setPublishedStaff]=useState<PublicStaffEntry[]>([]);
  const [activeDegreeRoute, setActiveDegreeRoute] = useState<string | null>(null);
  const [lastPublicCollegeId, setLastPublicCollegeId] = useState<string>('business');

  // Read-only public profiles are managed by an authorized site administrator.
  useEffect(()=>{
    if (isDemoRoute) return;
    let cancelled=false;
    fetch('/api/public/staff',{cache:'no-store'})
      .then(r=>r.ok?r.json():Promise.reject(new Error('staff directory unavailable')))
      .then(data=>{
        if(cancelled)return;
        const people=Array.isArray(data.profiles)?data.profiles.filter(isPublicStaffEntry):[];
        setPublishedStaff(people);
        const hash=window.location.hash.replace(/^#/,'');
        const linked=hash.startsWith('leader=')||hash.startsWith('profile=')?hash.split('=')[1]:'';
        if(people.some((p:PublicStaffEntry)=>p.id===linked)){
          setActiveDegreeRoute(null);setActiveLeaderProfileId(linked);setViewMode('public');
        }
      }).catch(()=>{/* Static university leadership remains accessible. */});
    return ()=>{cancelled=true;};
  },[]);

  // Installable student and staff apps are isolated by their own URL and
  // manifest scope. The user role is always checked against the server session.
  const appKind=window.location.pathname.startsWith('/student/')?'student'
    :window.location.pathname.startsWith('/staff/')?'staff':null;
  const canUseInstalledApp=(role:string)=>appKind===null||
    (appKind==='student'?role==='student':role!=='student'&&role!=='alumni'&&role!=='partner_representative');

  // Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);

  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  // A stable public URL makes Apply Now work from standalone degree/profile pages,
  // copied links and browser refreshes, not just an in-memory click handler.
  const [isApplicationModalOpen, setIsApplicationModalOpen] = useState(
    () => new URLSearchParams(window.location.search).has('apply')
  );
  const closeApplicationModal = () => {
    setIsApplicationModalOpen(false);
    const url = new URL(window.location.href);
    if (url.searchParams.has('apply')) {
      url.searchParams.delete('apply');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  };

  // Active ERP Tab
  const [activePortalTab, setActivePortalTab] = useState<string>('tasks');

  // Printable Document Modal State
  const [printDocType, setPrintDocType] = useState<'registration_plan' | 'transcript' | 'financial_statement' | null>(null);
  const [studentData, setStudentData] = useState<StudentProfileData | null>(null);
  const [registrationsData, setRegistrationsData] = useState<StudentRegistrationItem[]>([]);
  const [financialData, setFinancialData] = useState<FinancialAccount | null>(null);
  const [printUnavailable, setPrintUnavailable] = useState<string | null>(null);

  // User Theme Preference State (persisted to ERP & localStorage)
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const savedLocal = typeof window !== 'undefined' ? localStorage.getItem(THEME_STORAGE_KEY) : null;
    return resolveUserTheme(currentUser?.themePreference, savedLocal);
  });
  const [isThemeSettingsOpen, setIsThemeSettingsOpen] = useState(false);

  // Apply theme to DOM on state change
  useEffect(() => {
    applyThemeToDom(theme);
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    }
  }, [theme]);

  // Sync theme when user changes (e.g. role switch)
  useEffect(() => {
    if (currentUser?.themePreference) {
      setTheme(currentUser.themePreference);
    }
  }, [currentUser]);

  const handleUpdateTheme = async (newTheme: ThemeMode) => {
    setTheme(newTheme);
    applyThemeToDom(newTheme);
    if (typeof window !== 'undefined') {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
    }
    if (currentUser) {
      setCurrentUser((prev) => (prev ? { ...prev, themePreference: newTheme } : null));
      try {
        await api.updateUserTheme(currentUser.id, newTheme);
      } catch (err) {
        console.error('Failed to sync theme preference to ERP server:', err);
      }
    }
  };

  const handleToggleTheme = async () => {
    const next = toggleTheme(theme);
    await handleUpdateTheme(next);
  };


  // Auto-switch to portal or leader profile if URL params or hash are present (enabling unique, linkable page views)
  useEffect(() => {
    const handleUrlRouting = () => {
      const params = new URLSearchParams(window.location.search);
      // Public hash/anchor navigation must never re-open a login dialog.
      // Initial ?portal / ?activate handling is done by the auth-session effect.
      // Check query params: ?leader=chancellor or ?profile=president
      const queryLeader = params.get('leader') || params.get('profile');
      if (queryLeader) {
        const found = resolveLeaderProfile(queryLeader);
        if (found) {
          setActiveLeaderProfileId(found.id);
          setViewMode('public');
          return;
        }
      }

      // Check URL hash: #leader=chancellor or #profile=...
      const hash = window.location.hash.replace(/^#/, '');
      if (hash.startsWith('degree=')) {
        const route=decodeURIComponent(hash.slice('degree='.length));
        const foundDegree=resolvePublicDegree(route);
        if (foundDegree) {
          setLastPublicCollegeId(foundDegree.college.id);
          setActiveDegreeRoute(route);
          setActiveLeaderProfileId(null);
          setViewMode('public');
          window.scrollTo({top:0,behavior:'instant'});
          return;
        }
      }
      setActiveDegreeRoute(null);
      if (hash.startsWith('leader=') || hash.startsWith('profile=')) {
        const leaderKey = hash.split('=')[1];
        if (leaderKey) {
          const found = resolveLeaderProfile(leaderKey);
          if (found) {
            setActiveLeaderProfileId(found.id);
            setViewMode('public');
            return;
          }
        }
      }
    };

    handleUrlRouting();
    window.addEventListener('hashchange', handleUrlRouting);
    window.addEventListener('popstate', handleUrlRouting);

    return () => {
      window.removeEventListener('hashchange', handleUrlRouting);
      window.removeEventListener('popstate', handleUrlRouting);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Account activation is a one-time invite flow, not an authenticated
    // ERP navigation request. It must take priority even if another account
    // already has a session in this browser or installed PWA.
    const activationRequested = params.has('activate') && !isDemoRoute;
    let active = true;
    if (activationRequested) {
      setViewMode('public');
      setIsLoginModalOpen(true);
    }
    if (!isDemoRoute || demoStatus === 'enabled') fetch('/api/auth/me', { credentials: 'same-origin' }).then(async response => {
      if (!response.ok) throw new Error('No active session');
      const session = await response.json();
      if (!active) return;
      setSessionCsrf(session.csrf);
      setCurrentUser(session.user);
      setActivePortalTab(defaultPortalModule(session.user.role) ?? 'tasks');
      if (activationRequested) {
        setViewMode('public');
        setIsLoginModalOpen(true);
      } else if ((params.has('portal')||appKind!==null||isDemoRoute)&&canUseInstalledApp(session.user.role)) setViewMode('portal');
      else if(appKind!==null)setViewMode('public');
    }).catch(() => {
      if (active && (params.has('portal') || activationRequested || appKind!==null) && !isDemoRoute) setIsLoginModalOpen(true);
    });
    const expire = () => { setSessionCsrf(''); setCurrentUser(null); setViewMode('public'); setIsLoginModalOpen(!isDemoRoute); };
    window.addEventListener('gu:session-expired', expire);
    return () => { active = false; window.removeEventListener('gu:session-expired', expire); };
  }, [demoStatus, isDemoRoute]);

  // Revalidate the server session whenever the user returns to this PWA/tab.
  // Student and Staff apps currently share the HIAU origin, so another login in
  // the same browser can replace the cookie while this tab is still open.
  // Never leave a stale student UI running against a staff session (or vice versa).
  useEffect(() => {
    if (isDemoRoute && demoStatus !== 'enabled') return;
    let checking = false;
    const revalidateSession = async () => {
      if (checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const response = await fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' });
        if (!response.ok) throw new Error('No active session');
        const session = await response.json();
        setSessionCsrf(session.csrf || '');
        const sameIdentity = currentUser?.id === session.user?.id && currentUser?.role === session.user?.role;
        if (!sameIdentity) {
          setCurrentUser(session.user);
          const safeTab = defaultPortalModule(session.user.role) ?? 'tasks';
          setActivePortalTab(safeTab);
        }
        if (appKind !== null && !canUseInstalledApp(session.user.role)) {
          setViewMode('public');
          setIsLoginModalOpen(true);
        }
      } catch {
        setSessionCsrf('');
        setCurrentUser(null);
        setViewMode('public');
        if (appKind !== null) setIsLoginModalOpen(true);
      } finally {
        checking = false;
      }
    };
    const onFocus = () => { void revalidateSession(); };
    const onVisibility = () => { if (document.visibilityState === 'visible') void revalidateSession(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [appKind, currentUser?.id, currentUser?.role, demoStatus, isDemoRoute]);

  // Fetch updated student and finance data for print documents
  const refreshStudentPrintData = async (): Promise<boolean> => {
    setStudentData(null);
    setRegistrationsData([]);
    setFinancialData(null);
    if (!currentUser || currentUser.role !== 'student') return false;
    try {
      const res = await api.getStudent(currentUser.id);
      if (!res.student || !res.financialAccount) return false;
      setStudentData(res.student);
      setRegistrationsData(res.registrations ?? []);
      setFinancialData(res.financialAccount);
      return true;
    } catch (err) {
      console.error('Unable to retrieve verified student print data:', err);
      return false;
    }
  };

  const [pendingPortalTab, setPendingPortalTab] = useState<string | null>(null);
  const [studentSubTab, setStudentSubTab] = useState<'grades' | 'materials' | 'calendar' | 'library' | 'messages' | 'facilities' | 'classroom'>('grades');

  const handleSelectTabWithSubAction = (tabId: string, subAction?: string) => {
    if (!currentUser || !isPortalModuleAvailable(currentUser.role, tabId)) return;
    setActivePortalTab(tabId);
    if (tabId === 'student_portal' && subAction) {
      if (['grades', 'materials', 'calendar', 'library', 'messages', 'facilities', 'classroom'].includes(subAction)) {
        setStudentSubTab(subAction as any);
      }
    }
  };

  const handleOpenPortal = (preferredTab?: string) => {
    // Links on the public site cannot choose a role or silently enter an unrelated workspace.
    if (currentUser) {
      const safeTab = preferredTab && isPortalModuleAvailable(currentUser.role, preferredTab)
        ? preferredTab
        : defaultPortalModule(currentUser.role);
      if (safeTab) setActivePortalTab(safeTab);
      setViewMode('portal');
    } else {
      // Defer any requested tab until after server authentication and role verification.
      setPendingPortalTab(preferredTab && PORTAL_MODULES.some(m => m.id === preferredTab) ? preferredTab : null);
      setIsLoginModalOpen(true);
    }
  };

  const handleLoginSuccess = (user: UserProfile, _token: string) => {
    setCurrentUser(user);
    setIsLoginModalOpen(false);
    setViewMode(canUseInstalledApp(user.role)?'portal':'public');
    const safeTab = pendingPortalTab && isPortalModuleAvailable(user.role, pendingPortalTab)
      ? pendingPortalTab
      : defaultPortalModule(user.role);
    if (safeTab) setActivePortalTab(safeTab);
    setPendingPortalTab(null);
  };

  const handleLogout = async () => {
    const result = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => null);
    if (isDemoRoute && !result?.ok && result?.status !== 401) {
      setPrintUnavailable('Could not reset this visit. Refresh the page and try again.');
      return;
    }
    setSessionCsrf('');
    setCurrentUser(null);
    setViewMode('public');
  };

  const handleOpenProfile = (profileId: string) => {
    const found = resolveLeaderProfile(profileId);
    const published = publishedStaff.find(p=>p.id===profileId);
    if(!found&&!published)return;
    const validId = found ? found.id : published!.id;
    setActiveLeaderProfileId(validId);
    setActiveDegreeRoute(null);
    setViewMode('public');
    if (window.location.hash !== `#leader=${validId}`) {
      window.history.pushState(null, '', `#leader=${validId}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseProfile = () => {
    setActiveLeaderProfileId(null);
    if (window.location.hash.startsWith('#leader=') || window.location.hash.startsWith('#profile=')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleNavigateSection = (sectionId: string) => {
    // Leaving the ERP for public content must also clear its one-time login flag.
    // Otherwise clicking public #anchors can be mistaken for a portal entry.
    const url = new URL(window.location.href);
    if (url.searchParams.has('portal')) {
      url.searchParams.delete('portal');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
    setActiveLeaderProfileId(null);
    setActiveDegreeRoute(null);
    setActivePublicSection(sectionId);
    setViewMode('public');
    if (window.location.hash.startsWith('#leader=') || window.location.hash.startsWith('#profile=') || window.location.hash.startsWith('#degree=')) {
      window.history.pushState(null, '', window.location.pathname + window.location.search);
    }
    // When leaving a standalone degree page the directory is mounted on the next render.
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const el = document.getElementById(sectionId);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
  };

  const handleOpenPrintModal = async (docType: 'registration_plan' | 'transcript' | 'financial_statement') => {
    setPrintUnavailable(null);
    if (isDemoRoute) { setPrintUnavailable('This is a fictional university demonstration. Official-looking academic and financial documents cannot be issued from demo records.'); return; }
    if (await refreshStudentPrintData()) {
      setPrintDocType(docType);
    } else {
      setPrintUnavailable('This document requires a verified student record linked to your account. No sample record will be printed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8FB] text-[#2E0F34] font-sans selection:bg-[#C39A53]/30 selection:text-[#4A1249]">
      {viewMode === 'public' && appKind!==null && (
        <DedicatedAppEntry kind={appKind} currentUser={currentUser}
          onSignIn={()=>setIsLoginModalOpen(true)} onSignOut={()=>void handleLogout()}/>
      )}
      {/* Demo landing uses the same operational application, never a mock ERP. */}
      {viewMode === 'public' && appKind===null && isDemoRoute && (
        demoStatus === 'enabled'
          ? <UniversityDemoLauncher roles={demoRoles} onEnter={user => handleLoginSuccess(user, '')} />
          : <main className="flex min-h-screen items-center justify-center bg-[#faf8fb] p-6">
              <section className="max-w-xl rounded-xl border border-purple-200 bg-white p-8 text-center">
                <h1 className="text-2xl font-bold text-[#4a1249]">HIAU University Demonstration</h1>
                <p className="mt-3 text-slate-700">{demoStatus==='loading'
                  ? 'Checking isolated demonstration availability…'
                  : 'The isolated demonstration is not enabled on this server.'}</p>
                <a href="/" className="mt-4 inline-block text-sm font-bold text-[#4a1249] underline">University website</a>
              </section>
            </main>
      )}
      {/* RENDER PUBLIC WEBSITE VIEW */}
      {viewMode === 'public' && appKind===null && !isDemoRoute && (
        <div className="hiau-public-site flex flex-col min-h-screen bg-[#FAF8FB]">
          <PublicNavbar
            onOpenPortal={handleOpenPortal}
            currentUser={currentUser}
            onNavigateSection={handleNavigateSection}
            activeSection={activePublicSection}
            onOpenProfile={handleOpenProfile}
          />

          {activeDegreeRoute ? (
            <PublicDegreeDetail route={activeDegreeRoute}
              onBack={() => {
                setActiveDegreeRoute(null);
                setActivePublicSection('colleges');
                window.history.pushState(null, '', '#hiau-college-directory');
                window.requestAnimationFrame(() => window.requestAnimationFrame(() =>
                  document.getElementById('hiau-college-directory')?.scrollIntoView({behavior:'smooth'})
                ));
              }}
              onNavigateSection={handleNavigateSection}
            />
          ) : activeLeaderProfileId ? (
            <PublicLeaderProfile
              profileId={activeLeaderProfileId}
              additionalStaff={publishedStaff}
              onClose={handleCloseProfile}
              onSelectProfile={handleOpenProfile}
              onNavigateSection={handleNavigateSection}
              onOpenApplicationModal={() => setIsApplicationModalOpen(true)}
            />
          ) : (
            <main className="flex-1">
              <PublicHero
                onOpenPortal={handleOpenPortal}
                onNavigateSection={handleNavigateSection}
                onOpenApplicationModal={() => setIsApplicationModalOpen(true)}
              />
              <PublicCmsSection section="home" />
              <PublicAbout onOpenProfile={handleOpenProfile} additionalStaff={publishedStaff} />
              <PublicCmsSection section="about" />
              <PublicVirtualTour
                onOpenApplicationModal={() => setIsApplicationModalOpen(true)}
              />
              <PublicCampusContent />
              <PublicColleges initialCollegeId={lastPublicCollegeId} />
              <PublicCmsSection section="academics" />
              <PublicAdmissions
                isModalOpen={isApplicationModalOpen}
                onCloseModal={closeApplicationModal}
                onOpenModal={() => setIsApplicationModalOpen(true)}
              />
              <PublicCmsSection section="admissions" />
              <PublicCalendar />
              <PublicNewsEvents />
              <PublicCmsSection section="events" />
              <PublicDEI />
              <PublicCmsSection section="student-life" />
            </main>
          )}

          {(activeDegreeRoute || activeLeaderProfileId) && (
            <PublicAdmissions
              isModalOpen={isApplicationModalOpen}
              showSection={false}
              onCloseModal={closeApplicationModal}
              onOpenModal={() => setIsApplicationModalOpen(true)}
            />
          )}

          <PublicCmsSection section="footer" />
          <PublicFooter
            onOpenPortal={handleOpenPortal}
            onNavigateSection={handleNavigateSection}
            onOpenProfile={handleOpenProfile}
          />
        </div>
      )}

      {isDemoRoute && demoStatus === 'enabled' && viewMode === 'portal' && currentUser && (
        <WorkspaceApp key={currentUser.id} demoUser={currentUser} onExit={handleLogout}
          controls={<UniversityDemoRoleBar role={currentUser.role} roles={demoRoles}
            onEnter={user => handleLoginSuccess(user, '')} onReset={handleLogout} />} />
      )}
      {!isDemoRoute && viewMode === 'portal' && currentUser && canUseInstalledApp(currentUser.role) && (
        <div className="hiau-erp-site flex flex-col min-h-screen bg-[#FAF8FB]">
          <PortalHeader
            installedAppKind={appKind}
            currentUser={currentUser}
            activeTab={activePortalTab}
            onSelectTab={handleSelectTabWithSubAction}
            onLogout={handleLogout}
            onBackToPublic={() => {
              if(appKind!==null){window.location.assign('/');return;}
              setViewMode('public');
              const url = new URL(window.location.href);
              if (url.searchParams.has('portal')) {
                url.searchParams.delete('portal');
                window.history.replaceState(null, '', url.pathname + url.search + url.hash);
              }
            }}
            currentTheme={theme}
            onToggleTheme={handleToggleTheme}
            onOpenThemeSettings={() => setIsThemeSettingsOpen(true)}
          />

          <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
            <PortalSidebar currentUser={currentUser} activeTab={activePortalTab}
              onSelectTab={handleSelectTabWithSubAction} />
            <main id="erp-main-content" className="min-w-0 flex-1 w-full max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-10 py-6">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-[#e6dce7] pb-4"><div>
              <p className="uppercase tracking-[0.18em] text-[11px] font-bold text-[#866080]">University operations / {currentUser.role.replaceAll('_', ' ')}</p>
              <h1 className="text-2xl md:text-3xl font-semibold text-[#35103B] mt-1">
                {PORTAL_MODULES.find(m => m.id === activePortalTab)?.label ?? 'Workspace access'}
              </h1>
              <p className="text-sm text-slate-600 mt-1">Authorized university records and workflows.</p>
              </div>
              <PortalQuickActionsMenu currentUser={currentUser} onNavigateTab={handleSelectTabWithSubAction} onOpenPrintModal={handleOpenPrintModal} />
            </div>
            {!isPortalModuleAvailable(currentUser.role, activePortalTab) && (
              <section role="status" className="rounded-xl bg-white border border-slate-200 p-6 text-slate-700">
                This workspace is not available to your assigned role. Contact the university administrator if you need additional access.
              </section>
            )}
            {isPortalModuleAvailable(currentUser.role, activePortalTab) && <>
            {activePortalTab === 'tasks' && (
              <TaskManagementDashboard currentUser={currentUser} />
            )}

            {activePortalTab === 'analytics' && (
              <IntegratedAnalyticsHub />
            )}

            {activePortalTab === 'faculty_admin' && (
              <FacultyAdminDashboard currentUser={currentUser} />
            )}

            {activePortalTab === 'academics' && (
              currentUser.role === 'student'
                ? <StudentCourseBoard currentUser={currentUser} onOpenStudentWorkspace={() => setActivePortalTab('student_portal')} />
                : <>
                    <CourseSectionManagement currentUser={currentUser} />
                    <AcademicPlanningRegistration currentUser={currentUser} onOpenPrintModal={handleOpenPrintModal} />
                  </>
            )}

            {activePortalTab === 'curriculum' && (
              <CurriculumStudio currentUser={currentUser} />
            )}
            {activePortalTab === 'collaboration_events' && (
              <CollaborationEventsWorkspace currentUser={currentUser} />
            )}
            {activePortalTab === 'collaboration_hub' && (
              <GlobalAcademicCollaborationHub
                currentUser={currentUser}
                openModule={(id) => { if (isPortalModuleAvailable(currentUser.role,id)) setActivePortalTab(id); }}
              />
            )}
            {activePortalTab === 'partner_distribution' && (
              <PartnerDistributionConsole currentUser={currentUser} />
            )}
            {activePortalTab === 'partner_library' && (
              <PartnerAcademicLibrary currentUser={currentUser} />
            )}
            {activePortalTab === 'partner_resources' && (
              <PartnerResourceExchange currentUser={currentUser} />
            )}
            {activePortalTab === 'partners' && (
              <PartnerAdministration currentUser={currentUser} />
            )}
            {activePortalTab === 'website_media' && (
              <WebsiteVideoLibrary currentUser={currentUser} />
            )}
            {activePortalTab === 'website_staff' && (
              <WebsiteStaffProfiles currentUser={currentUser} />
            )}
            {activePortalTab === 'campus_content' && (
              <CampusContentConsole currentUser={currentUser} openVideoLibrary={() => setActivePortalTab('website_media')} />
            )}
            {activePortalTab === 'website_cms' && (
              <WebsiteCmsConsole currentUser={currentUser} openModule={(id) => { if (isPortalModuleAvailable(currentUser.role,id)) setActivePortalTab(id); }} />
            )}
            {activePortalTab === 'website_news' && (
              <WebsiteNewsEventsConsole currentUser={currentUser} />
            )}

            {activePortalTab === 'student_portal' && (
              <>
                <SecureStudentWorkspace currentUser={currentUser} />
                <StudentCoursePlanning currentUser={currentUser} />
                <StudentFinancialStatement currentUser={currentUser} />
                <StudentAssistanceRequests currentUser={currentUser} />
                <StudentAddDropWorkflow currentUser={currentUser} mode="student" onOpenCourseBoard={() => setActivePortalTab('academics')} />
              </>
            )}

            {activePortalTab === 'classroom' && (
              <VirtualClassroomCollab currentUser={currentUser} />
            )}

            {activePortalTab === 'admissions' && (
              <>
                <AdmissionsReviewModule currentUser={currentUser} />
                <StagingStudentRecordSetup currentUser={currentUser} />
                <RegistrarStudentLinking currentUser={currentUser} />
                <StudentAssistanceRequests currentUser={currentUser} />
                <StudentCoursePlanning currentUser={currentUser} />
                <StudentAddDropWorkflow currentUser={currentUser} mode="registrar" />
              </>
            )}

            {activePortalTab === 'finance' && (
              <>
                <FinanceBursarModule currentUser={currentUser} />
                <FinanceRegistrationHandoff currentUser={currentUser} />
                <StudentAssistanceRequests currentUser={currentUser} />
                <FinancePaymentWorkflow currentUser={currentUser} />
                <StudentAddDropWorkflow currentUser={currentUser} mode="finance" />
              </>
            )}

            {activePortalTab === 'compliance' && (
              <PolicyComplianceRegister currentUser={currentUser} />
            )}
            {activePortalTab === 'accounts' && (
              <AccountCenter user={currentUser} />
            )}
            </>}
            </main>
          </div>

          <footer className="bg-[#4A1249] text-purple-100 border-t border-[#C39A53]/40 py-5 text-center text-xs">
            <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span className="text-[#C39A53] font-semibold">Harvest Intercontinental American University ERP Subsystem • Republic of Liberia</span>
              <span className="text-purple-200">{isDemoRoute ? 'Fictional university demo · Not an official service' : 'Staging evaluation · Accreditation details subject to official verification'}</span>
              <span className="text-amber-200 font-mono text-[11px]">{isDemoRoute ? 'Simulated records · No real payments' : 'Secure login required · Test data only'}</span>
            </div>
          </footer>
        </div>
      )}

      {/* LOGIN MODAL */}
      <PortalLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => {
          setIsLoginModalOpen(false);
          const url = new URL(window.location.href);
          if (url.searchParams.has('portal')) {
            url.searchParams.delete('portal');
            window.history.replaceState(null, '', url.pathname + url.search + url.hash);
          }
        }}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Never fabricate official academic/financial documents from demo records. */}
      {printUnavailable && (
        <div role="alert" className="fixed bottom-5 left-1/2 z-[80] w-[min(92vw,34rem)] -translate-x-1/2 rounded-xl border border-amber-300 bg-white p-4 shadow-xl">
          <p className="text-sm text-slate-800">{printUnavailable}</p>
          <button className="mt-3 text-sm font-semibold text-[#4A1249] underline" onClick={() => setPrintUnavailable(null)}>Dismiss</button>
        </div>
      )}
      {/* PRINTABLE OFFICIAL DOCUMENT MODAL */}
      {printDocType && studentData && financialData && (
        <PrintableDocumentModal
          isOpen={true}
          onClose={() => setPrintDocType(null)}
          documentType={printDocType}
          student={studentData}
          registrations={registrationsData}
          financialAccount={financialData}
        />
      )}

      {/* PORTAL ACCESSIBILITY & THEME SETTINGS MODAL */}
      {currentUser && (
        <PortalThemeSettingsModal
          isOpen={isThemeSettingsOpen}
          onClose={() => setIsThemeSettingsOpen(false)}
          currentUser={currentUser}
          currentTheme={theme}
          onThemeChange={handleUpdateTheme}
        />
      )}
    </div>
  );
}
