"use client";

import React, { useState, useEffect, useTransition } from "react";
import {
  Smartphone,
  Save,
  Upload,
  Clock,
  Battery,
  Wifi,
  Shield,
  Plus,
  Trash2,
  CheckCircle,
  AlertCircle,
  Image as ImageIcon,
} from "lucide-react";
import type { CaseCharacterDevice } from "@/lib/types/database";
import {
  DEVICE_PRESET_LIST,
  getDevicePreset,
  type PhonePresetId,
} from "@/lib/phone/devices";
import {
  updateDeviceProfile,
  uploadPhoneAsset,
} from "@/lib/actions/phone-actions";

interface DeviceFormProps {
  caseId: string;
  initialDevice: CaseCharacterDevice;
  onDeviceChange: (updated: CaseCharacterDevice) => void;
  onBusyChange?: (busy: boolean) => void;
}

export function DeviceForm({
  caseId,
  initialDevice,
  onDeviceChange,
  onBusyChange,
}: DeviceFormProps) {
  const [device, setDevice] = useState<CaseCharacterDevice>(initialDevice);
  const [isPending, startTransition] = useTransition();
  const [saveStatus, setSaveStatus] = useState<{
    type: "idle" | "success" | "error";
    message?: string;
  }>({ type: "idle" });
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange?.(isPending || Boolean(uploadingField));
  }, [isPending, uploadingField, onBusyChange]);

  const [customKey, setCustomKey] = useState("");
  const [customVal, setCustomVal] = useState("");

  const handleChange = (field: keyof CaseCharacterDevice, value: unknown) => {
    const updated = { ...device, [field]: value };
    setDevice(updated);
    onDeviceChange(updated);
  };

  const handleStatusBarChange = (
    subField: "time" | "battery" | "service_text",
    value: unknown,
  ) => {
    const updated = {
      ...device,
      status_bar: {
        ...(device.status_bar || {}),
        [subField]: value,
      },
    };
    setDevice(updated);
    onDeviceChange(updated);
  };

  const handleLockScreenChange = (subField: "time" | "date", value: string) => {
    const updated = {
      ...device,
      lock_screen: {
        ...(device.lock_screen || {}),
        [subField]: value,
      },
    };
    setDevice(updated);
    onDeviceChange(updated);
  };

  const handleSettingsChange = (key: string, value: string) => {
    const updated = {
      ...device,
      settings_info: {
        ...(device.settings_info || {}),
        [key]: value,
      },
    };
    setDevice(updated);
    onDeviceChange(updated);
  };

  const handleRemoveSetting = (key: string) => {
    const current = { ...(device.settings_info || {}) };
    delete current[key];
    const updated = { ...device, settings_info: current };
    setDevice(updated);
    onDeviceChange(updated);
  };

  const handleAddCustomSetting = () => {
    if (!customKey.trim()) return;
    const key = customKey.trim().toLowerCase().replace(/\s+/g, "_");
    handleSettingsChange(key, customVal);
    setCustomKey("");
    setCustomVal("");
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "wallpaper_url",
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(field);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append(
        "folder",
        field === "wallpaper_url" ? "wallpapers" : "photos",
      );
      formData.append("caseSlug", caseId);

      const res = await uploadPhoneAsset(formData);
      if (res.success && res.data?.url) {
        handleChange(field, res.data.url);
      } else {
        alert(res.error || "Không thể tải lên ảnh.");
      }
    } catch (err: unknown) {
      alert(
        "Lỗi upload: " + (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      setUploadingField(null);
    }
  };

  const handleSave = () => {
    startTransition(async () => {
      setSaveStatus({ type: "idle" });
      const res = await updateDeviceProfile(caseId, device);
      if (res.success) {
        setSaveStatus({
          type: "success",
          message: "Device saved.",
        });
        setTimeout(() => setSaveStatus({ type: "idle" }), 4000);
      } else {
        setSaveStatus({
          type: "error",
          message: res.error || "Failed to save device.",
        });
      }
    });
  };

  const settingsInfo = device.settings_info || {};

  return (
    <div className="space-y-6 text-sm">
      {/* Save Action */}
      <div className="flex justify-end">
        <button
          onClick={handleSave}
          disabled={isPending}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 active:scale-95 text-white font-medium text-xs transition-all disabled:opacity-50 cursor-pointer shadow-sm"
        >
          <Save className="size-3.5" />
          {isPending ? "Saving..." : "Save"}
        </button>
      </div>

      {saveStatus.type === "success" && (
        <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle className="size-4 shrink-0" />
          <span>{saveStatus.message}</span>
        </div>
      )}
      {saveStatus.type === "error" && (
        <div className="p-3 rounded-lg bg-red-950/60 border border-red-700/60 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{saveStatus.message}</span>
        </div>
      )}

      {/* Section 1: Chassis & Model */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Smartphone className="size-3.5 text-zinc-400" />
          Chassis & Identity
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Device Preset
            </label>
            <select
              id="device-preset-select"
              data-testid="device-preset-select"
              value={
                device.model_id ||
                getDevicePreset(device.model_id, device.chassis).id
              }
              onChange={(e) => {
                const presetId = e.target.value as PhonePresetId;
                const chosen = getDevicePreset(presetId);
                const updated: CaseCharacterDevice = {
                  ...device,
                  model_id: chosen.id,
                  chassis: chosen.chassis,
                };
                setDevice(updated);
                onDeviceChange(updated);
              }}
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
            >
              {DEVICE_PRESET_LIST.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name} ({preset.description})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-zinc-400 mt-1">
              Frame: {getDevicePreset(device.model_id, device.chassis).frameW}×
              {getDevicePreset(device.model_id, device.chassis).frameH}px
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Label
            </label>
            <input
              type="text"
              value={device.label || ""}
              onChange={(e) => handleChange("label", e.target.value)}
              placeholder="VD: iPhone 6s Plus (64GB, Space Gray)"
              className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={device.description || ""}
            onChange={(e) => handleChange("description", e.target.value)}
            placeholder="VD: Thu giữ trong túi áo nạn nhân tại hiện trường, màn hình rạn nhẹ góc trên..."
            className="w-full px-3 py-2 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500 resize-none"
          />
        </div>
      </div>

      {/* Section 2: Wallpaper & Media */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <ImageIcon className="size-3.5 text-zinc-400" />
          Wallpaper
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1">
              Home Wallpaper
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer text-xs">
              <Upload className="size-3.5" />
              {uploadingField === "wallpaper_url" ? "Uploading..." : "Upload"}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e, "wallpaper_url")}
              />
            </label>
            {device.wallpaper_url && (
              <p className="mt-1 text-[11px] text-zinc-500 font-mono truncate max-w-[260px]">
                {device.wallpaper_url}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Status Bar & Lock Screen (compact) */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Clock className="size-3.5 text-zinc-400" />
          Status Bar & Lock Screen
        </h3>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Frozen Time
            </label>
            <input
              type="text"
              value={device.status_bar?.time || "21:30"}
              onChange={(e) => handleStatusBarChange("time", e.target.value)}
              placeholder="21:30"
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 font-mono focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Pin (%)
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={device.status_bar?.battery ?? 15}
              onChange={(e) =>
                handleStatusBarChange("battery", Number(e.target.value))
              }
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 font-mono focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Carrier
            </label>
            <input
              type="text"
              value={device.status_bar?.service_text || "Không có Dịch vụ"}
              onChange={(e) =>
                handleStatusBarChange("service_text", e.target.value)
              }
              placeholder="Viettel..."
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">
              Lock Screen Date
            </label>
            <input
              type="text"
              value={device.lock_screen?.date || "Thứ Bảy, 23 tháng 7"}
              onChange={(e) => handleLockScreenChange("date", e.target.value)}
              placeholder="Thứ Bảy, 23 tháng 7"
              className="w-full px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Section 4: Settings Info Key-Values */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Shield className="size-3.5 text-zinc-400" />
          Settings Info
        </h3>

        <div className="space-y-2">
          {Object.entries(settingsInfo).map(([key, val]) => (
            <div
              key={key}
              className="flex items-center gap-2 bg-zinc-950/70 p-2 rounded-lg border border-zinc-800/80"
            >
              <span className="w-32 text-xs font-mono text-zinc-400 truncate capitalize">
                {key.replace(/_/g, " ")}:
              </span>
              <input
                type="text"
                value={String(val)}
                onChange={(e) => handleSettingsChange(key, e.target.value)}
                className="flex-1 px-2.5 py-1 bg-zinc-900 border border-zinc-700 rounded text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
              />
              <button
                type="button"
                onClick={() => handleRemoveSetting(key)}
                className="p-1 text-zinc-500 hover:text-red-400 cursor-pointer"
                title="Xóa trường này"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Add custom setting field */}
        <div className="flex gap-2 pt-2 border-t border-zinc-800/80">
          <input
            type="text"
            placeholder="Key (e.g. imei, sim_operator)"
            value={customKey}
            onChange={(e) => setCustomKey(e.target.value)}
            className="w-44 px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
          />
          <input
            type="text"
            placeholder="Value"
            value={customVal}
            onChange={(e) => setCustomVal(e.target.value)}
            className="flex-1 px-2.5 py-1.5 bg-zinc-950 border border-zinc-700 rounded-lg text-xs text-zinc-200 focus:outline-none focus:border-sky-500"
          />
          <button
            type="button"
            onClick={handleAddCustomSetting}
            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <Plus className="size-3.5" /> Add
          </button>
        </div>
      </div>
    </div>
  );
}
