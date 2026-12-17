"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Save, Upload, Plus, X, Check } from "lucide-react";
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
          message: "Đã lưu",
        });
        setTimeout(() => setSaveStatus({ type: "idle" }), 2500);
      } else {
        setSaveStatus({
          type: "error",
          message: res.error || "Không lưu được.",
        });
      }
    });
  };

  const settingsInfo = device.settings_info || {};
  const preset = getDevicePreset(device.model_id, device.chassis);

  return (
    <div className="text-xs text-zinc-300">
      {/* Thiết bị, hình nền, trạng thái & màn khóa */}
      <SectionTitle first>Thiết bị & hiển thị</SectionTitle>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Mẫu máy">
          <select
            id="device-preset-select"
            data-testid="device-preset-select"
            aria-label="Mẫu máy"
            value={device.model_id || preset.id}
            onChange={(e) => {
              const chosen = getDevicePreset(e.target.value as PhonePresetId);
              const updated: CaseCharacterDevice = {
                ...device,
                model_id: chosen.id,
                chassis: chosen.chassis,
              };
              setDevice(updated);
              onDeviceChange(updated);
            }}
            className={`${baseFieldClass} w-40 pr-6`}
          >
            {DEVICE_PRESET_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name.replace(/\s*\(.*\)\s*$/, "")}
              </option>
            ))}
          </select>
        </Field>

        <div className="inline-flex items-center rounded-lg bg-zinc-900">
          <label className="inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-zinc-300 hover:text-white">
            <Upload className="size-3.5" />
            {uploadingField === "wallpaper_url"
              ? "Đang tải..."
              : device.wallpaper_url
                ? "Đổi hình nền"
                : "Tải hình nền"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileUpload(e, "wallpaper_url")}
            />
          </label>
          {device.wallpaper_url && (
            <button
              type="button"
              onClick={() => handleChange("wallpaper_url", "")}
              aria-label="Bỏ hình nền"
              title="Bỏ hình nền"
              className="border-l border-zinc-800 px-1.5 py-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <Field label="Giờ">
          <input
            type="text"
            value={device.status_bar?.time || "21:30"}
            onChange={(e) => handleStatusBarChange("time", e.target.value)}
            placeholder="21:30"
            className={`${baseFieldClass} w-16 text-center font-mono`}
          />
        </Field>
        <Field label="Pin %">
          <input
            type="number"
            min={1}
            max={100}
            value={device.status_bar?.battery ?? 15}
            onChange={(e) =>
              handleStatusBarChange("battery", Number(e.target.value))
            }
            className={`${baseFieldClass} w-14 text-center font-mono`}
          />
        </Field>
        <Field label="Nhà mạng" className="min-w-[110px] flex-1">
          <input
            type="text"
            value={device.status_bar?.service_text || "Không có Dịch vụ"}
            onChange={(e) =>
              handleStatusBarChange("service_text", e.target.value)
            }
            placeholder="Viettel"
            className={fieldClass}
          />
        </Field>
        <Field label="Ngày màn khóa" className="min-w-[140px] flex-[1.3]">
          <input
            type="text"
            value={device.lock_screen?.date || "Thứ Bảy, 23 tháng 7"}
            onChange={(e) => handleLockScreenChange("date", e.target.value)}
            placeholder="Thứ Bảy, 23 tháng 7"
            className={fieldClass}
          />
        </Field>

        <div className="ml-auto flex items-center gap-2">
          {saveStatus.type === "success" && (
            <span className="flex items-center gap-1 text-emerald-400">
              <Check className="size-3.5" /> {saveStatus.message}
            </span>
          )}
          {saveStatus.type === "error" && (
            <span className="text-red-400">{saveStatus.message}</span>
          )}
          <button
            onClick={handleSave}
            disabled={isPending}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 font-medium text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer"
          >
            <Save className="size-3.5" />
            {isPending ? "Đang lưu..." : "Lưu"}
          </button>
        </div>
      </div>

      {/* Thông tin trong Cài đặt */}
      <div>
        <SectionTitle>Thông tin trong Cài đặt</SectionTitle>
        <div className="divide-y divide-zinc-800/70">
          {Object.entries(settingsInfo).map(([key, val]) => (
            <div key={key} className="group flex items-center gap-2 py-1">
              <span className="w-28 shrink-0 truncate capitalize text-zinc-500">
                {key.replace(/_/g, " ")}
              </span>
              <input
                type="text"
                value={String(val)}
                onChange={(e) => handleSettingsChange(key, e.target.value)}
                className={`${ghostClass} flex-1`}
              />
              <button
                type="button"
                onClick={() => handleRemoveSetting(key)}
                aria-label={`Xóa ${key}`}
                className="p-1 text-zinc-600 opacity-0 hover:text-red-400 group-hover:opacity-100 focus:opacity-100 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          <div className="flex items-center gap-2 py-1">
            <input
              type="text"
              placeholder="Tên trường (imei, sim...)"
              value={customKey}
              onChange={(e) => setCustomKey(e.target.value)}
              className={`${ghostClass} w-28 shrink-0`}
            />
            <input
              type="text"
              placeholder="Giá trị"
              value={customVal}
              onChange={(e) => setCustomVal(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddCustomSetting()}
              className={`${ghostClass} flex-1`}
            />
            <button
              type="button"
              onClick={handleAddCustomSetting}
              disabled={!customKey.trim()}
              aria-label="Thêm trường"
              className="p-1 text-zinc-400 hover:text-white disabled:opacity-30 cursor-pointer"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

const baseFieldClass =
  "rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:ring-1 focus:ring-sky-500";
const fieldClass = `${baseFieldClass} w-full`;
const ghostClass =
  "rounded px-1.5 py-1 bg-transparent text-xs text-zinc-200 outline-none hover:bg-zinc-900 focus:bg-zinc-900 placeholder:text-zinc-600";

export function SectionTitle({
  children,
  first,
}: {
  children: React.ReactNode;
  first?: boolean;
}) {
  return (
    <h3
      className={`mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 ${
        first ? "" : "mt-6 border-t border-zinc-800 pt-4"
      }`}
    >
      {children}
    </h3>
  );
}

function Field({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[11px] text-zinc-500">{label}</span>
      {children}
    </label>
  );
}
