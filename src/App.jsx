import React, { useState } from 'react';
import { StudyProvider, useStudy } from './context/StudyContext.jsx';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import RearrangeBanner from './components/RearrangeBanner.jsx';
import ToastStack from './components/ToastStack.jsx';
import SubjectModal from './components/SubjectModal.jsx';
import TopicModal from './components/TopicModal.jsx';
import AiBreakdownModal from './components/AiBreakdownModal.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TimetablePage from './pages/TimetablePage.jsx';
import SubjectsPage from './pages/SubjectsPage.jsx';
import AttentionPage from './pages/AttentionPage.jsx';
import FocusTimerPage from './pages/FocusTimerPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

function FocusFlowShell() {
  const {
    state,
    activeTab,
    addSubject,
    updateSubject,
    addTopic,
    updateTopic,
    addTopicsBulk,
  } = useStudy();

  const [mobileOpen, setMobileOpen] = useState(false);

  // Modals
  const [subjectModal, setSubjectModal] = useState({ open: false, subject: null });
  const [topicModal, setTopicModal] = useState({ open: false, topic: null, defaultSubjectId: null });
  const [aiModal, setAiModal] = useState({ open: false, subject: null });

  const openAddSubject = () => setSubjectModal({ open: true, subject: null });
  const openEditSubject = (subject) => setSubjectModal({ open: true, subject });
  const openAddTopic = (defaultSubjectId = null) => {
    if (!state.subjects.length) {
      openAddSubject();
      return;
    }
    setTopicModal({ open: true, topic: null, defaultSubjectId });
  };
  const openEditTopic = (topic) => setTopicModal({ open: true, topic, defaultSubjectId: topic.subjectId });
  const openAiBreakdown = (subject) => setAiModal({ open: true, subject });

  return (
    <div className="app-shell">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />

      <div className="main-area">
        <Topbar
          onOpenMobile={() => setMobileOpen(true)}
          onQuickAddTopic={() => openAddTopic()}
          onQuickAddSubject={openAddSubject}
        />

        <main className="page-content">
          <RearrangeBanner />

          {activeTab === 'dashboard' && <DashboardPage onQuickAddTopic={() => openAddTopic()} />}
          {activeTab === 'timetable' && <TimetablePage />}
          {activeTab === 'subjects' && (
            <SubjectsPage
              onAddSubject={openAddSubject}
              onEditSubject={openEditSubject}
              onAddTopic={openAddTopic}
              onEditTopic={openEditTopic}
              onOpenAiBreakdown={openAiBreakdown}
            />
          )}
          {activeTab === 'attention' && <AttentionPage />}
          {activeTab === 'timer' && <FocusTimerPage />}
          {activeTab === 'settings' && <SettingsPage />}
        </main>
      </div>

      <SubjectModal
        open={subjectModal.open}
        initialSubject={subjectModal.subject}
        onClose={() => setSubjectModal({ open: false, subject: null })}
        onSave={(data) => {
          if (subjectModal.subject) {
            updateSubject(subjectModal.subject.id, data);
          } else {
            addSubject(data);
          }
        }}
      />

      <TopicModal
        open={topicModal.open}
        subjects={state.subjects}
        defaultSubjectId={topicModal.defaultSubjectId}
        initialTopic={topicModal.topic}
        onClose={() => setTopicModal({ open: false, topic: null, defaultSubjectId: null })}
        onSave={(data) => {
          if (topicModal.topic) {
            updateTopic(topicModal.topic.id, data, true);
          } else {
            addTopic(data, true);
          }
        }}
      />

      <AiBreakdownModal
        open={aiModal.open}
        subject={aiModal.subject}
        onClose={() => setAiModal({ open: false, subject: null })}
        onAddTopics={(subjectId, items) => addTopicsBulk(subjectId, items)}
      />

      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <StudyProvider>
      <FocusFlowShell />
    </StudyProvider>
  );
}
