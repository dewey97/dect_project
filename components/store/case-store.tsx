"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  Monitor,
  Package,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Users,
  Clock,
  BarChart3,
  Smartphone,
  Laptop,
  KeyRound,
} from "lucide-react";
import { PlayButton, PlayError } from "@/components/play/play-ui";
import { formatVnd } from "@/lib/payments/format";
import { isUpgradeSku } from "@/lib/payments/offers";
import { SafeImg } from "@/components/ui/safe-img";
import { LandingFooter } from "@/components/public/landing-footer";
import { LandingNavbar } from "@/components/public/landing-navbar";

export interface CaseOffer {
  sku: string;
  kind: "online" | "box";
  title: string;
  description: string | null;
  priceVnd: number;
  groupCredits: number;
  externalUrl: string | null;
  imageUrl: string | null;
}

export interface CaseOwnership {
  online: boolean;
  box: boolean;
  groupCredits: number;
}

const CHECKOUT_ERRORS: Record<string, string> = {
  offer_not_found: "Gói phá án không còn khả dụng.",
  already_owned: "Bạn đã sở hữu vụ án này rồi.",
  login_required: "Vui lòng đăng nhập để tiếp tục.",
  payos_misconfigured: "Cổng thanh toán đang bảo trì. Vui lòng thử lại sau.",
  payments_disabled: "Cổng thanh toán đang bảo trì. Vui lòng thử lại sau.",
  upgrade_requires_license: "Gói nâng cấp chỉ dành cho người đã sở hữu vụ án.",
  rate_limited: "Bạn thao tác quá nhanh. Thử lại sau ít phút.",
};

interface RelatedProduct {
  id: string;
  code?: string;
  title: string;
  tag: string;
  synopsis: string;
  imageUrl: string;
  status: string;
  slug?: string;
  isMystery?: boolean;
}

const RELATED_PRODUCTS: RelatedProduct[] = [
  {
    id: "rel-1",
    code: "CASE #001",
    title: "Hồ Sơ Mật Phân Khu 2",
    tag: "Tài liệu chưa giải mật",
    synopsis:
      "Dữ liệu hiện trường và lời khai các bên liên quan đang trong quá trình niêm phong bảo mật của ban chuyên án.",
    imageUrl: "/images/landing/poster_classified.png",
    status: "Sắp ra mắt",
    isMystery: true,
  },
];

const EVIDENCE_PREVIEW = [
  {
    id: "ev-1",
    title: "Báo Công An",
    description: "Bài báo về vụ án trên trang Công An thành phố.",
    imageUrl: "/images/landing/newspaper_clipping.webp",
  },
  {
    id: "ev-2",
    title: "Hiện Trường Vụ Án",
    description: "Toàn cảnh hiện trường được phong tỏa và khám nghiệm.",
    imageUrl: "/images/cases/case_000/crime_scene.png",
  },
  {
    id: "ev-3",
    title: "Điện Thoại Tang Vật",
    description: "Điện thoại nạn nhân chứa tin nhắn và cuộc gọi quan trọng.",
    imageUrl: "/phone.png",
  },
  {
    id: "ev-4",
    title: "Hiện Trường 360°",
    description: "Khám xét lại hiện trường với ảnh toàn cảnh tương tác.",
    imageUrl: "/images/cases/case_000/11.webp",
  },
];

const FAQ_ITEMS = [
  {
    q: "Bản online và hộp game có giống nhau không?",
    a: "Cùng một vụ án, cùng nghi phạm, cùng lời giải. Bản online chơi trên trình duyệt, có thể xem trên điện thoại lẫn máy tính. Hộp game là bộ hồ sơ in sẵn trên giấy, kèm tờ hướng dẫn, gợi ý và cách tra cứu đáp án.",
  },
  {
    q: "Chơi thử miễn phí gồm những gì?",
    a: "Bạn được trải nghiệm trọng điểm đầu tiên: mở hồ sơ vụ án, khám nghiệm hiện trường, đọc tài liệu và trả lời câu hỏi đầu tiên. Nếu muốn tiếp tục phá án, mở khóa trọn bộ vụ án.",
  },
  {
    q: "Đã mở khóa, chơi trên thiết bị khác được không?",
    a: "Mã mở khóa dùng được trên 5 thiết bị. Tiến trình lưu trong trình duyệt nên mỗi thiết bị có tiến trình riêng.",
  },
  {
    q: "Thanh toán thế nào?",
    a: "Thanh toán online qua cổng PayOS (chuyển khoản ngân hàng, QR code). Mã mở khóa được kích hoạt ngay sau khi thanh toán thành công.",
  },
  {
    q: "Hộp game giao hàng thế nào?",
    a: "Hộp game được giao qua Shopee hoặc TikTok Shop, miễn phí vận chuyển. Thời gian giao hàng 2-5 ngày tùy khu vực.",
  },
  {
    q: "Bao nhiêu người chơi, mất bao lâu?",
    a: "1-6 người chơi. Thời gian trung bình 90-120 phút tùy kinh nghiệm. Có thể tạm dừng và chơi tiếp bất cứ lúc nào.",
  },
];

export function CaseStore({
  caseId,
  caseTitle,
  synopsis,
  coverImageUrl,
  offers,
  loggedIn,
  ownership,
  paymentsEnabled,
  gatingEnabled,
}: {
  caseId: string;
  caseTitle: string;
  synopsis: string | null;
  coverImageUrl: string | null;
  offers: CaseOffer[];
  loggedIn: boolean;
  ownership: CaseOwnership;
  paymentsEnabled: boolean;
  gatingEnabled: boolean;
  initialCode?: string;
}) {
  const router = useRouter();
  const owned = ownership.online || ownership.box;
  const canPlay = owned || !gatingEnabled;
  const selfPath = `/cases/${caseId}`;
  const loginHref = (next: string) =>
    `/login?redirect=${encodeURIComponent(next)}`;

  const onlineOffers = offers.filter((o) => o.kind === "online");
  const boxOffer = offers.find((o) => o.kind === "box") ?? null;

  const purchaseOffers = onlineOffers
    .filter((o) => !isUpgradeSku(o.sku))
    .sort((a, b) => a.priceVnd - b.priceVnd);
  const upgradeOffers = onlineOffers.filter((o) => isUpgradeSku(o.sku));
  const visibleOffers = owned ? upgradeOffers : purchaseOffers;
  const featuredSku =
    visibleOffers.length > 1
      ? visibleOffers.reduce((a, b) =>
          b.groupCredits > a.groupCredits ? b : a,
        ).sku
      : null;
  const startingPrice = purchaseOffers[0]?.priceVnd ?? 0;

  const effectiveCover =
    coverImageUrl &&
    !coverImageUrl.includes("crime_scene_360") &&
    coverImageUrl.trim() !== ""
      ? coverImageUrl
      : "/poster_c0.webp";

  const galleryImages: string[] = [
    effectiveCover,
    boxOffer?.imageUrl || "/images/cases/case_000/crime_scene.png",
    "/phone.png",
    "/images/cases/case_000/11.webp",
  ].filter(Boolean);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const [activeTab, setActiveTab] = useState<"case" | "howto">("case");
  const [playMode, setPlayMode] = useState<"online" | "box">("online");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isZoomOpen) return;
      if (e.key === "Escape") setIsZoomOpen(false);
      if (e.key === "ArrowLeft") {
        setActiveImageIndex((prev) =>
          prev > 0 ? prev - 1 : galleryImages.length - 1,
        );
      }
      if (e.key === "ArrowRight") {
        setActiveImageIndex((prev) =>
          prev < galleryImages.length - 1 ? prev + 1 : 0,
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isZoomOpen, galleryImages.length]);

  const [selectedSku, setSelectedSku] = useState<string | null>(null);
  const selectedOffer =
    visibleOffers.find((o) => o.sku === selectedSku) ??
    visibleOffers.find((o) => o.sku === featuredSku) ??
    visibleOffers[0] ??
    null;

  const [pendingSku, setPendingSku] = useState<string | null>(null);
  const [buyError, setBuyError] = useState<string | null>(null);

  const buy = async (sku: string) => {
    setBuyError(null);
    if (!loggedIn) return router.push(loginHref(`${selfPath}#pricing`));
    setPendingSku(sku);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId, sku }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && typeof body.checkoutUrl === "string") {
        window.location.href = body.checkoutUrl;
        return;
      }
      setBuyError(
        CHECKOUT_ERRORS[body.error] ?? "Không tạo được đơn hàng. Thử lại sau.",
      );
    } catch {
      setBuyError("Mất kết nối. Thử lại sau.");
    }
    setPendingSku(null);
  };

  const describe = (o: CaseOffer) =>
    o.description ||
    (o.groupCredits > 0
      ? `Chơi trọn vụ án + ${o.groupCredits} lượt mở phòng chơi nhóm cho bạn bè.`
      : "Chơi trọn vụ án một mình: hồ sơ, hiện trường 360 và điện thoại tang vật.");

  const caseNumber = caseId.replace("case_", "").replace(/^0+/, "") || "0";

  return (
    <div className="min-h-dvh w-full flex flex-col justify-between bg-background text-foreground font-sans antialiased selection:bg-amber-500 selection:text-zinc-950">
      <LandingNavbar active="cases" />

      <main className="flex-1">
        {/* ── Breadcrumb ── */}
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <nav className="flex items-center gap-2 text-xs text-zinc-500 font-mono uppercase tracking-wider">
            <Link href="/" className="hover:text-zinc-300 transition-colors">
              Trang chủ
            </Link>
            <span>/</span>
            <span className="font-bold text-zinc-200">
              Case {caseNumber.padStart(2, "0")}
            </span>
          </nav>
        </div>

        {/* ── Hero: Gallery + Info ── */}
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            {/* Left: Gallery */}
            <div className="lg:col-span-7">
              <div className="space-y-3">
                {/* Main image with overlay counter + nav */}
                <div
                  className="group relative aspect-[4/3] w-full overflow-hidden border border-zinc-800 bg-zinc-950 flex items-center justify-center cursor-zoom-in select-none"
                  onClick={() => {
                    setZoomScale(1);
                    setIsZoomOpen(true);
                  }}
                >
                  <SafeImg
                    key={galleryImages[activeImageIndex] || galleryImages[0]}
                    src={galleryImages[activeImageIndex] || galleryImages[0]}
                    fallbackSrc="/poster_c0.webp"
                    alt={`Ảnh hồ sơ ${caseTitle}`}
                    className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.02]"
                  />

                  {/* Nav arrows on main image */}
                  {galleryImages.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((prev) =>
                            prev > 0 ? prev - 1 : galleryImages.length - 1,
                          );
                        }}
                        className="absolute left-2 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center bg-black/60 text-white/80 hover:bg-black/80 hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveImageIndex((prev) =>
                            prev < galleryImages.length - 1 ? prev + 1 : 0,
                          );
                        }}
                        className="absolute right-2 top-1/2 -translate-y-1/2 flex size-8 items-center justify-center bg-black/60 text-white/80 hover:bg-black/80 hover:text-white transition-colors cursor-pointer"
                      >
                        <ChevronRight className="size-4" />
                      </button>
                    </>
                  )}

                  {/* Counter overlay */}
                  <div className="absolute bottom-3 right-3 bg-black/70 px-2.5 py-1 font-mono text-xs text-white/80">
                    {activeImageIndex + 1} / {galleryImages.length}
                  </div>
                </div>

                {/* Thumbnails */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {galleryImages.map((imgSrc, idx) => {
                    const isActive = idx === activeImageIndex;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative aspect-square w-16 sm:w-20 shrink-0 overflow-hidden border bg-zinc-950 p-1 flex items-center justify-center transition-all cursor-pointer ${
                          isActive
                            ? "border-amber-500 ring-1 ring-amber-500"
                            : "border-zinc-800 opacity-60 hover:border-zinc-600 hover:opacity-100"
                        }`}
                      >
                        <SafeImg
                          src={imgSrc}
                          fallbackSrc="/poster_c0.webp"
                          alt={`Thumbnail ${idx + 1}`}
                          className="h-full w-full object-contain pointer-events-none"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: Case Info */}
            <div className="flex flex-col justify-start space-y-5 lg:col-span-5">
              {/* Case label + title */}
              <div className="space-y-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-zinc-500">
                  XPLORE &mdash; Case {caseNumber.padStart(2, "0")}
                </span>
                <h1 className="text-4xl font-black uppercase tracking-tight text-zinc-50 sm:text-5xl leading-none">
                  {caseTitle}
                </h1>
              </div>

              {/* Synopsis */}
              {synopsis && (
                <p className="text-sm leading-relaxed text-zinc-300">
                  {synopsis}
                </p>
              )}

              {/* Quick stats cards */}
              <div className="grid grid-cols-3 gap-3">
                {[
                  { icon: BarChart3, label: "Mức độ", value: "Dễ" },
                  { icon: Users, label: "Số lượng", value: "2-6" },
                  { icon: Clock, label: "Thời gian", value: "90'-120'" },
                ].map(({ icon: Icon, label, value }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center gap-2 border border-zinc-800 bg-zinc-900/50 py-4"
                  >
                    <Icon className="size-6 text-amber-500" />
                    <span className="text-[10px] font-mono uppercase tracking-widest text-zinc-500">
                      {label}
                    </span>
                    <span className="text-lg font-black text-zinc-100">
                      {value}
                    </span>
                  </div>
                ))}
              </div>

              {/* ── Play mode selector: Online vs Box ── */}
              <div className="space-y-3" id="pricing">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-500">
                  Chọn cách chơi
                </span>

                <div className="grid grid-cols-2 gap-3">
                  {/* Online mode */}
                  <button
                    type="button"
                    onClick={() => setPlayMode("online")}
                    className={`relative flex flex-col items-start border px-4 py-3 text-left transition-colors cursor-pointer ${
                      playMode === "online"
                        ? "border-amber-500 bg-amber-500/5"
                        : "border-zinc-800 bg-zinc-900/40 hover:border-zinc-700"
                    }`}
                  >
                    {!owned && (
                      <span className="absolute -top-2.5 left-3 bg-amber-500 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-950">
                        Miễn phí trọng điểm 1
                      </span>
                    )}
                    <span className="text-lg font-black uppercase tracking-tight text-zinc-100">
                      Chơi online
                    </span>
                    <span className="text-xs text-zinc-400">
                      Điều tra trên trình duyệt
                    </span>
                  </button>

                  {/* Box mode */}
                  <button
                    type="button"
                    onClick={() => setPlayMode("box")}
                    className={`relative flex flex-col items-start border px-4 py-3 text-left transition-colors cursor-pointer ${
                      playMode === "box"
                        ? "border-amber-500 bg-amber-500/5"
                        : "border-zinc-800 bg-zinc-900/40 hover:border-zinc-700"
                    }`}
                  >
                    <span className="absolute -top-2.5 left-3 bg-zinc-700 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-200">
                      Bản vật lý
                    </span>
                    <span className="text-lg font-black uppercase tracking-tight text-zinc-100">
                      Hộp game
                    </span>
                    <span className="text-xs text-zinc-400">
                      {boxOffer ? formatVnd(boxOffer.priceVnd) : "Hồ sơ vật lý"}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Miễn phí vận chuyển
                    </span>
                  </button>
                </div>
              </div>

              {/* ── Price + features (online mode) ── */}
              {playMode === "online" && (
                <div className="space-y-4">
                  {/* Price display */}
                  <div>
                    {owned ? (
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono text-2xl font-black text-emerald-400 uppercase tracking-tight">
                          Đã sở hữu
                        </span>
                        {ownership.groupCredits > 0 && (
                          <span className="font-mono text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 px-2 py-0.5">
                            Còn {ownership.groupCredits} lượt tạo phòng nhóm
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-3xl font-black text-amber-400">
                            {startingPrice > 0
                              ? formatVnd(startingPrice)
                              : "Miễn phí"}
                          </span>
                          <span className="text-xs text-zinc-500 uppercase">
                            Trọn bộ vụ án
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Feature badges */}
                  <div className="flex flex-wrap gap-2">
                    {[
                      "Hồ sơ đầy đủ",
                      "5 trọng điểm",
                      "Điện thoại & máy tính",
                      "Một mình hoặc cùng bạn",
                    ].map((badge) => (
                      <span
                        key={badge}
                        className="border border-zinc-700 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>

                  {/* Offer variant selector (Solo / Party) */}
                  {visibleOffers.length > 1 && (
                    <div
                      role="radiogroup"
                      aria-label="Gói chơi online"
                      className="flex flex-wrap gap-2"
                    >
                      {visibleOffers.map((o) => {
                        const selected = o.sku === selectedOffer?.sku;
                        return (
                          <button
                            key={o.sku}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setSelectedSku(o.sku)}
                            className={`relative flex min-w-[7rem] flex-col items-start border px-3 py-2 text-left transition-colors cursor-pointer ${
                              selected
                                ? "border-amber-500 bg-amber-500/10"
                                : "border-zinc-800 bg-zinc-900/60 hover:border-zinc-600"
                            }`}
                          >
                            {o.sku === featuredSku && (
                              <span className="absolute -top-2 right-2 bg-amber-500 px-1.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-950">
                                Phổ biến
                              </span>
                            )}
                            <span
                              className={`text-sm font-bold ${selected ? "text-amber-200" : "text-zinc-200"}`}
                            >
                              {o.title}
                            </span>
                            <span className="font-mono text-sm font-extrabold text-amber-400">
                              {formatVnd(o.priceVnd)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedOffer && visibleOffers.length > 1 && (
                    <p className="text-xs leading-relaxed text-zinc-400">
                      {describe(selectedOffer)}
                    </p>
                  )}

                  {/* CTA buttons */}
                  <div className="space-y-2.5">
                    {canPlay && (
                      <Link
                        href={`/play/${caseId}`}
                        className="flex min-h-12 w-full items-center justify-center gap-2 bg-amber-500 text-sm font-bold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-400"
                      >
                        {owned ? "Vào chơi ngay" : "Chơi thử miễn phí"}
                      </Link>
                    )}

                    {!owned && selectedOffer && (
                      <PlayButton
                        className="w-full min-h-12 py-3 text-sm font-bold uppercase tracking-wider border border-zinc-600 bg-transparent text-zinc-100 hover:border-amber-500 hover:text-amber-400"
                        variant="secondary"
                        disabled={!paymentsEnabled || pendingSku !== null}
                        onClick={() => buy(selectedOffer.sku)}
                      >
                        {!paymentsEnabled
                          ? "Sắp mở bán"
                          : pendingSku === selectedOffer.sku
                            ? "Đang tạo đơn hàng…"
                            : !loggedIn
                              ? "Đăng nhập để mua"
                              : `Mở khóa trọn vụ án · ${formatVnd(selectedOffer.priceVnd)}`}
                      </PlayButton>
                    )}

                    {owned && upgradeOffers.length > 0 && selectedOffer && (
                      <PlayButton
                        className="w-full min-h-12 py-3 text-sm font-bold uppercase tracking-wider border border-zinc-600 bg-transparent text-zinc-100 hover:border-amber-500 hover:text-amber-400"
                        variant="secondary"
                        disabled={!paymentsEnabled || pendingSku !== null}
                        onClick={() => buy(selectedOffer.sku)}
                      >
                        {pendingSku === selectedOffer.sku
                          ? "Đang tạo đơn hàng…"
                          : `Nâng cấp · ${formatVnd(selectedOffer.priceVnd)}`}
                      </PlayButton>
                    )}

                    <PlayError>{buyError}</PlayError>
                  </div>

                  {/* Feature bullets */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                    {[
                      "Gợi ý cho từng trọng điểm",
                      "Lời giải và Easter Egg",
                      "Mã mở khóa dùng trên 5 thiết bị",
                      "Tiến trình lưu trong trình duyệt",
                    ].map((feat) => (
                      <div
                        key={feat}
                        className="flex items-start gap-1.5 text-xs text-zinc-400"
                      >
                        <span className="mt-0.5 size-1.5 shrink-0 bg-amber-500" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ── Box mode ── */}
              {playMode === "box" && (
                <div className="space-y-4">
                  <div>
                    <span className="font-mono text-3xl font-black text-amber-400">
                      {boxOffer ? formatVnd(boxOffer.priceVnd) : "280.000₫"}
                    </span>
                    <span className="ml-2 text-xs text-zinc-500">
                      Miễn phí vận chuyển
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[
                      "Hồ sơ in sẵn",
                      "Tờ hướng dẫn",
                      "Gợi ý & đáp án",
                      "90-120 phút",
                    ].map((badge) => (
                      <span
                        key={badge}
                        className="border border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-300"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    <a
                      href={boxOffer?.externalUrl || "https://shopee.vn"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-12 w-full items-center justify-center gap-2 bg-amber-500 text-sm font-bold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-400"
                    >
                      <span>Đặt hộp game vật lý</span>
                      <ExternalLink className="size-3.5" />
                    </a>

                    <div className="flex gap-2">
                      <a
                        href={boxOffer?.externalUrl || "https://shopee.vn"}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-1 min-h-10 items-center justify-center gap-1.5 border border-zinc-700 bg-zinc-900/60 text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-500/60 hover:text-amber-300"
                      >
                        Shopee
                        <ExternalLink className="size-3" />
                      </a>
                      <a
                        href="https://www.tiktok.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-1 min-h-10 items-center justify-center gap-1.5 border border-zinc-700 bg-zinc-900/60 text-xs font-semibold text-zinc-200 transition-colors hover:border-amber-500/60 hover:text-amber-300"
                      >
                        TikTok Shop
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  </div>

                  <Link
                    href={`/play/${caseId}?ui=2.2`}
                    className="flex min-h-10 w-full items-center justify-center gap-2 border border-zinc-700 bg-zinc-900/60 text-xs font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-amber-500 hover:text-amber-300"
                  >
                    <KeyRound className="size-3.5" />
                    Đã có mã? Vào chơi ngay
                  </Link>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1">
                    {[
                      "Trải hồ sơ ra bàn, tranh luận",
                      "Chơi nhóm 2-6 người",
                      "Kèm mã chơi online",
                      "Miễn phí vận chuyển",
                    ].map((feat) => (
                      <div
                        key={feat}
                        className="flex items-start gap-1.5 text-xs text-zinc-400"
                      >
                        <span className="mt-0.5 size-1.5 shrink-0 bg-amber-500" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Tabs: Hồ Sơ Vụ Án | Cách Chơi ── */}
        <div className="border-t border-zinc-900">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <div className="flex border-b border-zinc-900">
              {(
                [
                  { id: "case", label: "Hồ sơ vụ án" },
                  { id: "howto", label: "Cách chơi" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-4 text-sm font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? "border-b-2 border-amber-500 text-zinc-100 bg-zinc-900/30"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="py-8 max-w-3xl">
              {activeTab === "case" && (
                <div className="space-y-4 text-sm leading-relaxed text-zinc-300">
                  {synopsis && <p>{synopsis}</p>}
                  <p className="text-zinc-400">
                    Xin mời điều tra viên bắt đầu khám nghiệm hiện trường và
                    điều tra vụ án.
                  </p>
                </div>
              )}
              {activeTab === "howto" && (
                <div className="space-y-4 text-sm leading-relaxed text-zinc-300">
                  <p>
                    Đọc hồ sơ, khám nghiệm hiện trường 360°, kiểm tra điện thoại
                    tang vật, đối chiếu lời khai và trả lời các câu hỏi điều tra
                    tại mỗi trọng điểm. Có gợi ý khi bạn cần.
                  </p>
                  <p className="text-zinc-400">
                    Chơi theo nhịp của bạn. Tiến trình được lưu trong trình
                    duyệt, có thể tạm dừng và quay lại bất cứ lúc nào.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── How to Play Comparison ── */}
        <section className="border-t border-zinc-900 bg-zinc-950/50">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="mb-10">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-amber-500">
                Online hay hộp game vật lý?
              </span>
              <h2 className="mt-2 text-2xl font-black uppercase tracking-tight text-zinc-100 sm:text-3xl">
                Bạn sẽ phá án như thế nào?
              </h2>
              <p className="mt-3 max-w-xl text-sm text-zinc-400 leading-relaxed">
                Dù chọn chơi online hay hộp game, bạn vẫn sẽ điều tra cùng một
                vụ án với cùng lời giải duy nhất. Chỉ cần chọn cách chơi phù hợp
                với mình.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Online */}
              <div className="border border-zinc-800 p-6 sm:p-8 space-y-5">
                <div>
                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-amber-500">
                    Chơi online
                  </span>
                  <h3 className="mt-1 text-xl font-black uppercase text-zinc-100">
                    Điều tra trên trình duyệt
                  </h3>
                </div>
                <div className="space-y-4 text-sm text-zinc-400">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Cách chơi
                    </div>
                    <p className="text-zinc-300">
                      Kéo thả tài liệu, phóng to, đánh dấu bằng bút dạ, nối chỉ
                      đỏ, ghi chú ngay trên bàn điều tra ảo.
                    </p>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Thời gian
                    </div>
                    <p className="text-zinc-300">
                      Theo nhịp của bạn. Tiến trình được lưu trong trình duyệt.
                    </p>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Bạn nhận được
                    </div>
                    <p className="text-zinc-300">
                      Hồ sơ đầy đủ, 5 trọng điểm, gợi ý cho từng trọng điểm, lời
                      giải và Easter Egg.
                    </p>
                  </div>
                </div>
                <Link
                  href={canPlay ? `/play/${caseId}` : `${selfPath}#pricing`}
                  className="flex min-h-11 w-full items-center justify-center bg-amber-500 text-sm font-bold uppercase tracking-wider text-zinc-950 transition-colors hover:bg-amber-400"
                >
                  {owned ? "Vào chơi ngay" : "Chơi thử miễn phí"}
                </Link>
              </div>

              {/* Physical */}
              <div className="border border-zinc-800 p-6 sm:p-8 space-y-5">
                <div>
                  <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-500">
                    Hộp game
                  </span>
                  <h3 className="mt-1 text-xl font-black uppercase text-zinc-100">
                    Hồ sơ vật lý
                  </h3>
                </div>
                <div className="space-y-4 text-sm text-zinc-400">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Cách chơi
                    </div>
                    <p className="text-zinc-300">
                      Trải hồ sơ ra bàn, chia nhau đọc và cùng tranh luận.
                    </p>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Thời gian
                    </div>
                    <p className="text-zinc-300">90-120 phút. Mức độ Dễ.</p>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 mb-1">
                      Bạn nhận được
                    </div>
                    <p className="text-zinc-300">
                      Hộp hồ sơ vụ án in sẵn, tờ hướng dẫn, gợi ý và cách tra
                      cứu đáp án.
                    </p>
                  </div>
                </div>
                <a
                  href={boxOffer?.externalUrl || "https://shopee.vn"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 w-full items-center justify-center gap-2 border border-zinc-600 text-sm font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-amber-500 hover:text-amber-300"
                >
                  Đặt hộp game vật lý
                  <ExternalLink className="size-3.5" />
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── Evidence Preview: Bên Trong Vụ Án ── */}
        <section className="border-t border-zinc-900">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="mb-8">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-500">
                Tang vật &middot; Case {caseNumber.padStart(2, "0")}
              </span>
              <h2 className="mt-2 text-2xl font-black uppercase tracking-tight text-zinc-100 sm:text-3xl">
                Bên trong vụ án.
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {EVIDENCE_PREVIEW.map((ev) => (
                <div key={ev.id} className="group">
                  <div className="relative aspect-[4/3] w-full overflow-hidden border border-zinc-800 bg-zinc-950">
                    <SafeImg
                      src={ev.imageUrl}
                      fallbackSrc="/poster_c0.webp"
                      alt={ev.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="mt-2.5 space-y-0.5">
                    <h3 className="text-sm font-bold uppercase text-zinc-100">
                      {ev.title}
                    </h3>
                    <p className="text-xs text-zinc-500 leading-relaxed">
                      {ev.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Difficulty Scale ── */}
        <section className="border-t border-zinc-900 bg-zinc-950/50">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="grid grid-cols-1 gap-10 md:grid-cols-2 items-center">
              <div>
                <span className="text-xs font-mono font-bold uppercase tracking-widest text-zinc-500">
                  Có khó không?
                </span>
                <div className="mt-6 flex items-end gap-2">
                  {["Dễ", "Trung bình", "Khó", "Rất khó"].map((level, i) => (
                    <div
                      key={level}
                      className="flex flex-col items-center gap-2"
                    >
                      <div
                        className={`w-10 sm:w-14 transition-colors ${
                          i === 0 ? "bg-amber-500" : "bg-zinc-800"
                        }`}
                        style={{ height: `${(i + 1) * 20 + 20}px` }}
                      />
                      <span
                        className={`text-[10px] font-mono uppercase tracking-wider ${
                          i === 0 ? "text-zinc-200 font-bold" : "text-zinc-600"
                        }`}
                      >
                        {level}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="text-2xl font-black uppercase tracking-tight text-amber-400 sm:text-3xl">
                  Dễ &mdash; Vụ án mở màn cho người mới.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-400">
                  Năm trọng điểm dẫn bạn đi từng bước, mỗi trọng điểm có gợi ý
                  riêng. Hợp để làm quen với phá án, dù chơi online hay trải hồ
                  sơ ra bàn.
                </p>
                <div className="mt-5 flex flex-wrap gap-6 text-sm text-zinc-300">
                  <div>
                    <span className="font-mono text-lg font-black text-zinc-100">
                      90-120
                    </span>{" "}
                    <span className="text-xs text-zinc-500">phút</span>
                  </div>
                  <div>
                    <span className="font-mono text-lg font-black text-zinc-100">
                      1-6
                    </span>{" "}
                    <span className="text-xs text-zinc-500">người chơi</span>
                  </div>
                  <div>
                    <span className="font-mono text-lg font-black text-zinc-100">
                      16+
                    </span>{" "}
                    <span className="text-xs text-zinc-500">độ tuổi</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <section className="border-t border-zinc-900">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <h2 className="text-2xl font-black uppercase tracking-tight text-zinc-100 sm:text-3xl mb-8">
                  Câu hỏi thường gặp
                </h2>

                <div className="divide-y divide-zinc-900">
                  {FAQ_ITEMS.map((faq, idx) => (
                    <div key={idx}>
                      <button
                        type="button"
                        onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                        className="flex w-full items-center justify-between py-4 text-left cursor-pointer"
                      >
                        <span
                          className={`text-sm font-bold uppercase tracking-wide ${
                            openFaq === idx ? "text-amber-400" : "text-zinc-200"
                          }`}
                        >
                          {faq.q}
                        </span>
                        <ChevronDown
                          className={`size-4 shrink-0 text-zinc-500 transition-transform ${
                            openFaq === idx ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {openFaq === idx && (
                        <div className="pb-4 text-sm leading-relaxed text-zinc-400 animate-in fade-in slide-in-from-top-1 duration-200">
                          {faq.a}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="border border-zinc-800 p-6">
                  <h3 className="text-sm font-black uppercase tracking-wider text-zinc-200">
                    Bạn còn thắc mắc?
                  </h3>
                  <p className="mt-2 text-xs text-zinc-500 leading-relaxed">
                    Nhắn XPLORE qua Facebook để được tư vấn trước khi chọn.
                  </p>
                  <a
                    href="https://www.facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 flex min-h-10 items-center justify-center gap-2 border border-zinc-700 text-xs font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-amber-500 hover:text-amber-300"
                  >
                    Liên hệ tư vấn
                    <ArrowRight className="size-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Related Cases ── */}
        <section className="border-t border-zinc-900">
          <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
            <div className="mb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-widest text-amber-500">
                Chưa muốn dừng lại ở đây?
              </span>
            </div>
            <div className="mb-8 flex items-end justify-between">
              <h2 className="text-2xl font-black uppercase tracking-tight text-zinc-100 sm:text-3xl">
                Thử sức với vụ án khác
              </h2>
              <Link
                href="/cases"
                className="text-xs uppercase tracking-wider text-zinc-400 transition-colors hover:text-amber-400"
              >
                Xem tất cả &rarr;
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              {RELATED_PRODUCTS.map((prod) => {
                const inner = (
                  <article className="group flex flex-col justify-between">
                    <div>
                      <div className="relative aspect-[1/1.414] w-full overflow-hidden bg-zinc-950">
                        <SafeImg
                          src={prod.imageUrl}
                          fallbackSrc="/poster_c0.webp"
                          alt={prod.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute left-2 top-2 z-10">
                          <span className="bg-black/80 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-300">
                            {prod.status}
                          </span>
                        </div>
                      </div>
                      <div className="mt-3 space-y-1">
                        <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          {prod.code || prod.tag}
                        </div>
                        <h3 className="text-sm font-bold uppercase text-zinc-100 group-hover:text-amber-400 transition-colors">
                          {prod.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-zinc-400">
                          {prod.synopsis}
                        </p>
                      </div>
                    </div>
                  </article>
                );

                return prod.slug ? (
                  <Link
                    key={prod.id}
                    href={`/cases/${prod.slug}`}
                    className="block"
                  >
                    {inner}
                  </Link>
                ) : (
                  <div key={prod.id}>{inner}</div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Lightbox */}
      {isZoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4 backdrop-blur-md select-none animate-in fade-in duration-200"
          onClick={() => setIsZoomOpen(false)}
        >
          <div
            className="absolute top-4 right-4 flex items-center gap-3 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomScale((prev) => (prev === 1 ? 1.6 : 1))}
              className="flex size-9 items-center justify-center border border-zinc-700 bg-zinc-900/80 text-zinc-300 transition-colors hover:border-amber-500 hover:text-amber-400 cursor-pointer"
            >
              {zoomScale === 1 ? (
                <ZoomIn className="size-4" />
              ) : (
                <ZoomOut className="size-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsZoomOpen(false)}
              className="flex size-9 items-center justify-center border border-zinc-700 bg-zinc-900/80 text-zinc-300 transition-colors hover:border-red-500 hover:text-red-400 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>

          {galleryImages.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveImageIndex((prev) =>
                  prev > 0 ? prev - 1 : galleryImages.length - 1,
                );
              }}
              className="absolute left-4 top-1/2 -translate-y-1/2 flex size-10 items-center justify-center border border-zinc-800 bg-zinc-900/80 text-zinc-300 transition-colors hover:border-amber-500 hover:text-amber-400 z-10 cursor-pointer"
            >
              <ChevronLeft className="size-5" />
            </button>
          )}

          <div
            className="max-h-[90vh] max-w-[90vw] overflow-auto flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <SafeImg
              src={galleryImages[activeImageIndex] || galleryImages[0]}
              fallbackSrc="/poster_c0.webp"
              alt={`Phóng to ảnh ${activeImageIndex + 1}`}
              style={{
                transform: `scale(${zoomScale})`,
                transition: "transform 0.25s ease-out",
              }}
              className={`max-h-[85vh] max-w-[85vw] object-contain shadow-2xl ${
                zoomScale > 1 ? "cursor-zoom-out" : "cursor-zoom-in"
              }`}
              onClick={() => setZoomScale((prev) => (prev === 1 ? 1.6 : 1))}
            />
          </div>

          {galleryImages.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveImageIndex((prev) =>
                  prev < galleryImages.length - 1 ? prev + 1 : 0,
                );
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 flex size-10 items-center justify-center border border-zinc-800 bg-zinc-900/80 text-zinc-300 transition-colors hover:border-amber-500 hover:text-amber-400 z-10 cursor-pointer"
            >
              <ChevronRight className="size-5" />
            </button>
          )}

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 font-mono text-xs text-zinc-400 bg-zinc-900/80 px-3 py-1 border border-zinc-800">
            {activeImageIndex + 1} / {galleryImages.length}
          </div>
        </div>
      )}

      <LandingFooter />
    </div>
  );
}
