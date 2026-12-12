export type PhoneAppId =
  | "messages"
  | "phone"
  | "photos"
  | "notes"
  | "safari"
  | "maps"
  | "banking"
  | "voicemail"
  | "contacts"
  | "settings"
  | "snake"
  | "game2048"
  | "minesweeper"
  | "flappybird"
  | "tetris";

export type PhoneDeviceModel =
  | "iphone_classic" // Viền dày, nút Home vật lý (ví dụ: iPhone 6s/7/8 - hợp các case bối cảnh quá khứ như 2016)
  | "iphone_modern" // Viền mỏng, tai thỏ hoặc Dynamic Island
  | "android_vintage"; // Máy Android phổ thông

/** Base interface cho bất kỳ mục nào có thể đóng vai trò là Manh mối phá án */
export interface DigitalClueLink {
  isClue?: boolean;
  clueId?: string; // ID manh mối trên Bảng điều tra / Mindmap
  clueTitle?: string; // Tên vắn tắt của chứng cứ
  clueAnalysis?: string; // Nhận định nghiệp vụ điều tra
  leadsToCardId?: string; // Node tương ứng trên Mindmap canvas
}

/** Message content in a thread */
export interface Message extends DigitalClueLink {
  id: string;
  sender: string;
  role: "sent" | "received" | "corrupted";
  text: string;
  timestamp: string;
  status?: string; // e.g. 'Đã xem 17:56', 'Chưa đọc', 'Đã gửi'
  attachment?: {
    type: "image" | "audio" | "video" | "location";
    title?: string;
    thumbnail?: string;
    url?: string;
    duration?: string;
    audioClue?: string;
  };
}

/** Conversation thread containing messages */
export interface Conversation extends DigitalClueLink {
  id: string;
  name: string;
  phoneNumber?: string;
  avatarColor?: string;
  avatarUrl?: string;
  timestamp: string;
  previewText: string;
  recoveryProgress: number;
  unread: boolean;
  isMuted?: boolean;
  messages: Message[];
}

/** Email model */
export interface Email extends DigitalClueLink {
  id: string;
  sender: string;
  subject: string;
  body: string;
  timestamp: string;
  classification: "RESTRICTED" | "CONFIDENTIAL" | "UNCLASSIFIED";
  integrity: "SECURED" | "CORRUPTED" | "ANALYZING";
}

/** Photo details with EXIF metadata */
export interface Photo extends DigitalClueLink {
  id: string;
  filename: string;
  url?: string;
  size: string;
  location: string;
  status: "recovered" | "corrupted" | "encrypted";
  caption?: string;
  timestamp?: string;
  deviceModel?: string; // EXIF: camera info
  exifCoords?: string; // EXIF: GPS vĩ độ, kinh độ
}

/** Browser/Timeline History URL details */
export interface BrowserHistory extends DigitalClueLink {
  id: string;
  time: string;
  label: string;
  status: string;
  url?: string;
  redacted?: boolean;
}
