"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Smartphone,
  MessageSquare,
  Phone,
  Users,
  Image as ImageIcon,
  Edit3,
  Sliders,
  Globe,
  Landmark,
} from "lucide-react";
import type {
  DbCase,
  CaseCharacterDevice,
  DbCasePhoneApp,
  DbPhoneContact,
  DbPhoneCall,
  DbPhoneMessage,
  DbPhonePhoto,
  DbPhoneNote,
  DbPhoneBankTx,
  DbPhoneBrowserHistory,
  DbCaseCharacter,
} from "@/lib/types/database";

import { DeviceForm } from "./device-form";
import { AppLauncherEditor } from "./app-launcher-editor";
import { MessagesEditor, type MessageThreadDraft } from "./messages-editor";
import { CallsEditor } from "./calls-editor";
import { ContactsEditor } from "./contacts-editor";
import { PhotosEditor } from "./photos-editor";
import { MiscEditors } from "./misc-editors";
import { PhoneSimulator } from "@/components/phone-engine/phone-simulator";
import {
  invalidatePhoneDataCache,
  PhoneDataOverrideContext,
} from "@/lib/hooks/use-phone-data";

type StudioTab =
  | "device"
  | "messages"
  | "calls"
  | "contacts"
  | "photos"
  | "notes"
  | "bank"
  | "safari";

const APP_TABS: {
  id: StudioTab;
  icon: typeof MessageSquare;
  label: string;
  phoneApp: string;
}[] = [
  {
    id: "messages",
    icon: MessageSquare,
    label: "Messages",
    phoneApp: "messages",
  },
  { id: "calls", icon: Phone, label: "Calls", phoneApp: "phone" },
  { id: "contacts", icon: Users, label: "Contacts", phoneApp: "contacts" },
  { id: "photos", icon: ImageIcon, label: "Photos", phoneApp: "photos" },
  { id: "notes", icon: Edit3, label: "Notes", phoneApp: "notes" },
  { id: "bank", icon: Landmark, label: "LRPBANK", phoneApp: "banking" },
  { id: "safari", icon: Globe, label: "Safari", phoneApp: "safari" },
];

interface PhoneStudioClientProps {
  initialCaseId: string;
  initialCases: DbCase[];
  initialDevice: CaseCharacterDevice;
  initialApps: DbCasePhoneApp[];
  initialContacts: DbPhoneContact[];
  initialCalls: DbPhoneCall[];
  initialMessages: DbPhoneMessage[];
  initialPhotos: DbPhonePhoto[];
  initialNotes: DbPhoneNote[];
  initialBankTxs: DbPhoneBankTx[];
  initialHistory: DbPhoneBrowserHistory[];
  initialCharacters: DbCaseCharacter[];
}

export function PhoneStudioClient({
  initialCaseId,
  initialCases,
  initialDevice,
  initialApps,
  initialContacts,
  initialCalls,
  initialMessages,
  initialPhotos,
  initialNotes,
  initialBankTxs,
  initialHistory,
}: PhoneStudioClientProps) {
  const caseId = initialCaseId;
  const [activeTab, setActiveTab] = useState<StudioTab>("device");

  const [device, setDevice] = useState<CaseCharacterDevice>(initialDevice);
  const [apps, setApps] = useState<DbCasePhoneApp[]>(initialApps);
  const [messages, setMessages] = useState<DbPhoneMessage[]>(initialMessages);
  const [calls, setCalls] = useState<DbPhoneCall[]>(initialCalls);
  const [contacts, setContacts] = useState<DbPhoneContact[]>(initialContacts);
  const [photos, setPhotos] = useState<DbPhonePhoto[]>(initialPhotos);
  const [notes, setNotes] = useState<DbPhoneNote[]>(initialNotes);
  const [bankTxs, setBankTxs] = useState<DbPhoneBankTx[]>(initialBankTxs);
  const [history, setHistory] =
    useState<DbPhoneBrowserHistory[]>(initialHistory);

  const [previewKey, setPreviewKey] = useState(0);
  const [initialApp, setInitialApp] = useState<string | undefined>(undefined);
  const [initialThreadKey, setInitialThreadKey] = useState<string | undefined>(
    undefined,
  );
  const [initialPhoneTab, setInitialPhoneTab] = useState<
    "recents" | "keypad" | "contacts" | undefined
  >(undefined);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("case") !== caseId) {
      url.searchParams.set("case", caseId);
      window.history.replaceState({}, "", url.toString());
    }
  }, [caseId]);

  const activeCase = initialCases.find((c) => c.slug === caseId);

  const handleDataChanged = useCallback(() => {
    invalidatePhoneDataCache();
    setPreviewKey((k) => k + 1);
  }, []);

  const handleTabClick = useCallback((tab: StudioTab) => {
    setActiveTab(tab);
    if (tab === "device") {
      setInitialApp(undefined);
      setInitialPhoneTab(undefined);
      setInitialThreadKey(undefined);
      setPreviewKey((k) => k + 1);
      return;
    }
    const appTab = APP_TABS.find((t) => t.id === tab);
    if (appTab) {
      setInitialApp(appTab.phoneApp);
      setInitialPhoneTab(
        tab === "calls" ? "recents" : tab === "contacts" ? "contacts" : undefined,
      );
      setInitialThreadKey(undefined);
      setPreviewKey((k) => k + 1);
    }
  }, []);

  const handleThreadSelect = useCallback((threadKey: string) => {
    setInitialApp("messages");
    setInitialThreadKey(threadKey);
    setPreviewKey((k) => k + 1);
  }, []);

  const previewDevice = useMemo(
    () => ({
      id: "preview-phone",
      caseId,
      evidenceId: "DEV-VICTIM",
      label: device.label || "iPhone Nạn Nhân",
      kind: "phone" as const,
      owner: activeCase?.title || "Nạn nhân",
      locked: false,
      status: "unlocked" as const,
      recoveryLevel: 100,
      lastUpdated: new Date().toISOString(),
      model_id: device.model_id,
      chassis: device.chassis,
      wallpaper_url: device.wallpaper_url,
      status_bar: device.status_bar,
      lock_screen: device.lock_screen,
      settings_info: device.settings_info,
    }),
    [device, caseId, activeCase],
  );

  const [isBusy, setIsBusy] = useState(false);

  const [messageDraft, setMessageDraft] = useState<MessageThreadDraft | null>(
    null,
  );

  // Saved messages with the open thread swapped for its unsaved draft.
  const phoneDataOverride = useMemo(() => {
    if (activeTab !== "messages" || !messageDraft) return null;
    const { threadKey, threadName, threadPhone } = messageDraft;
    const draftRows = messageDraft.messages
      .filter((m) => m.body?.trim() || m.attachment_url)
      .map((m, i) => ({
        ...m,
        id: m.id || m.clientKey,
        case_slug: caseId,
        thread_key: threadKey,
        thread_name: threadName,
        thread_phone: threadPhone,
        slot_index: i,
      }));
    return {
      messages: [
        ...messages.filter((m) => m.thread_key !== threadKey),
        ...draftRows,
      ],
    };
  }, [activeTab, messageDraft, messages, caseId]);

  return (
    <>
      <div
        data-studio-ready={isBusy ? "false" : "true"}
        className="flex flex-col h-full overflow-hidden bg-zinc-950 text-zinc-100 font-sans"
      >
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Sidebar */}
          <div className="w-48 border-r border-zinc-800 bg-zinc-900/60 p-3 shrink-0 hidden md:flex flex-col space-y-3 overflow-y-auto">
            <div className="space-y-0.5 flex-1">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 pb-1 block">
                Config
              </span>
              <SidebarTab
                active={activeTab === "device"}
                icon={Sliders}
                label="Device"
                onClick={() => handleTabClick("device")}
              />

              <div className="h-px bg-zinc-800 my-2" />
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 pb-1 block">
                Content
              </span>
              {APP_TABS.map((tab) => (
                <SidebarTab
                  key={tab.id}
                  active={activeTab === tab.id}
                  icon={tab.icon}
                  label={tab.label}
                  onClick={() => handleTabClick(tab.id)}
                />
              ))}
            </div>
          </div>

          {/* Content Area: Editor + Phone Preview */}
          <div className="flex-1 min-w-0 flex overflow-hidden">
            {/* Editor Panel */}
            <div className="flex-1 min-w-0 border-r border-zinc-800 overflow-y-auto p-4 bg-zinc-950/60 flex flex-col">
              {activeTab === "device" && (
                <DeviceForm
                  caseId={caseId}
                  initialDevice={device}
                  onDeviceChange={(d) => setDevice(d)}
                  onBusyChange={setIsBusy}
                />
              )}
              {activeTab === "device" && (
                <div className="mt-6">
                  <AppLauncherEditor
                    caseId={caseId}
                    initialApps={apps}
                    onAppsChange={(a) => setApps(a)}
                    onBusyChange={setIsBusy}
                  />
                </div>
              )}
              {activeTab === "messages" && (
                <MessagesEditor
                  caseId={caseId}
                  initialMessages={messages}
                  onMessagesChange={(v) => {
                    setMessages(v);
                    handleDataChanged();
                  }}
                  onBusyChange={setIsBusy}
                  onThreadSelect={handleThreadSelect}
                  onDraftChange={setMessageDraft}
                />
              )}
              {activeTab === "calls" && (
                <CallsEditor
                  caseId={caseId}
                  initialCalls={calls}
                  onCallsChange={(v) => {
                    setCalls(v);
                    handleDataChanged();
                  }}
                  onBusyChange={setIsBusy}
                />
              )}
              {activeTab === "contacts" && (
                <ContactsEditor
                  caseId={caseId}
                  initialContacts={contacts}
                  onContactsChange={(v) => {
                    setContacts(v);
                    handleDataChanged();
                  }}
                  onBusyChange={setIsBusy}
                />
              )}
              {activeTab === "photos" && (
                <PhotosEditor
                  caseId={caseId}
                  initialPhotos={photos}
                  onPhotosChange={(v) => {
                    setPhotos(v);
                    handleDataChanged();
                  }}
                  onBusyChange={setIsBusy}
                />
              )}
              {(activeTab === "notes" ||
                activeTab === "bank" ||
                activeTab === "safari") && (
                <MiscEditors
                  key={activeTab}
                  section={activeTab}
                  caseId={caseId}
                  initialNotes={notes}
                  initialBankTxs={bankTxs}
                  initialHistory={history}
                  onNotesChange={(v) => {
                    setNotes(v);
                    handleDataChanged();
                  }}
                  onBankChange={(v) => {
                    setBankTxs(v);
                    handleDataChanged();
                  }}
                  onHistoryChange={(v) => {
                    setHistory(v);
                    handleDataChanged();
                  }}
                  onBusyChange={setIsBusy}
                />
              )}
            </div>

            {/* Phone Preview */}
            <div className="w-[340px] shrink-0 hidden lg:flex flex-col bg-zinc-950/80 p-2 items-center justify-center overflow-hidden">
              <div
                key={previewKey}
                className="w-full h-full flex items-center justify-center overflow-hidden"
              >
                <PhoneDataOverrideContext value={phoneDataOverride}>
                  <PhoneSimulator
                    device={previewDevice}
                    apps={apps}
                    frameless={false}
                    initialApp={initialApp}
                    initialThreadKey={initialThreadKey}
                    initialPhoneTab={initialPhoneTab}
                  />
                </PhoneDataOverrideContext>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function SidebarTab({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: typeof MessageSquare;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
        active
          ? "bg-sky-600 text-white font-semibold"
          : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
      }`}
    >
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function MobileTab({
  active,
  icon: Icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: typeof MessageSquare;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex items-center justify-center size-11 rounded-lg shrink-0 cursor-pointer transition-colors ${
        active
          ? "bg-sky-600 text-white"
          : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
      }`}
    >
      <Icon className="size-4" />
    </button>
  );
}
