"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Smartphone,
  Grid,
  MessageSquare,
  Phone,
  Users,
  Image as ImageIcon,
  Edit3,
  Sliders,
  Pencil,
  Eye,
  Globe,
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
import { PhoneSimulator } from "@/components/phone-engine/phone-simulator";
import {
  StudioEditProvider,
  useStudioEdit,
} from "@/components/phone-engine/studio/studio-edit-context";
import { StudioEditSheet } from "@/components/phone-engine/studio/studio-edit-sheet";
import { invalidatePhoneDataCache } from "@/lib/hooks/use-phone-data";

type StudioTab =
  | "device"
  | "apps"
  | "messages"
  | "calls"
  | "contacts"
  | "photos"
  | "notes"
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
  checkpoints?: Array<{ checkpoint_id: string; title: string }>;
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
  initialCharacters,
  checkpoints = [],
}: PhoneStudioClientProps) {
  const caseId = initialCaseId;
  const [activeTab, setActiveTab] = useState<StudioTab>("device");

  const [device, setDevice] = useState<CaseCharacterDevice>(initialDevice);
  const [apps, setApps] = useState<DbCasePhoneApp[]>(initialApps);
  const [messages] = useState<DbPhoneMessage[]>(initialMessages);
  const [calls] = useState<DbPhoneCall[]>(initialCalls);
  const [contacts] = useState<DbPhoneContact[]>(initialContacts);
  const [photos] = useState<DbPhonePhoto[]>(initialPhotos);

  const [previewKey, setPreviewKey] = useState(0);
  const [initialApp, setInitialApp] = useState<string | undefined>(undefined);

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
    const appTab = APP_TABS.find((t) => t.id === tab);
    if (appTab) {
      setInitialApp(appTab.phoneApp);
      setPreviewKey((k) => k + 1);
    }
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
  const showDevicePanel = activeTab === "device";
  const showAppsPanel = activeTab === "apps";

  return (
    <StudioEditProvider caseId={caseId} onDataChanged={handleDataChanged}>
      <div
        data-studio-ready={isBusy ? "false" : "true"}
        className="flex flex-col h-full overflow-hidden bg-zinc-950 text-zinc-100 font-sans"
      >
        {/* Main Layout: Sidebar + Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Sidebar */}
          <div className="w-56 border-r border-zinc-800 bg-zinc-900/60 p-3 shrink-0 hidden md:flex flex-col space-y-4 overflow-y-auto">
            <EditModeToggle />

            {/* Stats */}
            <div className="bg-zinc-950/70 p-2.5 rounded-xl border border-zinc-800 space-y-1.5">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider">
                Overview
              </span>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <span className="text-zinc-500">Apps</span>
                <span className="text-zinc-300 font-mono text-right">
                  {apps.length}
                </span>
                <span className="text-zinc-500">Messages</span>
                <span className="text-zinc-300 font-mono text-right">
                  {messages.length}
                </span>
                <span className="text-zinc-500">Calls</span>
                <span className="text-zinc-300 font-mono text-right">
                  {calls.length}
                </span>
                <span className="text-zinc-500">Contacts</span>
                <span className="text-zinc-300 font-mono text-right">
                  {contacts.length}
                </span>
                <span className="text-zinc-500">Photos</span>
                <span className="text-zinc-300 font-mono text-right">
                  {photos.length}
                </span>
              </div>
            </div>

            {/* Nav */}
            <div className="space-y-0.5 flex-1">
              <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 pb-1 block">
                Config
              </span>

              <SidebarTab
                active={activeTab === "device"}
                icon={Sliders}
                label="Device & Chassis"
                onClick={() => setActiveTab("device")}
              />
              <SidebarTab
                active={activeTab === "apps"}
                icon={Grid}
                label={`App Launcher (${apps.length})`}
                onClick={() => setActiveTab("apps")}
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

          {/* Content Area */}
          <div className="flex-1 min-w-0 flex overflow-hidden">
            {/* Device/Apps editor panel (shown when device or apps tab) */}
            {(showDevicePanel || showAppsPanel) && (
              <div className="w-full md:w-[480px] shrink-0 border-r border-zinc-800 overflow-y-auto p-4">
                {showDevicePanel && (
                  <DeviceForm
                    caseId={caseId}
                    initialDevice={device}
                    onDeviceChange={(d) => setDevice(d)}
                    onBusyChange={setIsBusy}
                  />
                )}
                {showAppsPanel && (
                  <AppLauncherEditor
                    caseId={caseId}
                    initialApps={apps}
                    checkpoints={checkpoints}
                    onAppsChange={(newApps) => setApps(newApps)}
                    onBusyChange={setIsBusy}
                  />
                )}
              </div>
            )}

            {/* Phone Preview / Side Editor Panel */}
            <div className="flex-1 min-w-0 flex overflow-hidden bg-zinc-950/80 p-2 gap-2">
              <div
                key={previewKey}
                className="flex-1 h-full flex items-center justify-center overflow-hidden"
              >
                <PhoneSimulator
                  device={previewDevice}
                  apps={apps}
                  frameless={false}
                  initialApp={initialApp}
                />
              </div>
              <div className="w-[380px] shrink-0 h-full flex flex-col overflow-hidden bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl">
                <StudioEditSheet />
              </div>
            </div>
          </div>
        </div>
      </div>
      <StudioEditSheet />
    </StudioEditProvider>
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

function EditModeToggle() {
  const ctx = useStudioEdit();
  if (!ctx) return null;
  const { isEditMode, setEditMode } = ctx;

  return (
    <button
      type="button"
      onClick={() => setEditMode(!isEditMode)}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-all ${
        isEditMode
          ? "bg-sky-500 text-white shadow-lg shadow-sky-500/25"
          : "bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700"
      }`}
    >
      {isEditMode ? (
        <>
          <Pencil className="size-3" /> Edit Mode
        </>
      ) : (
        <>
          <Eye className="size-3" /> View Mode
        </>
      )}
    </button>
  );
}
