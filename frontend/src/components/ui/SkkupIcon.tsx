import Image from "next/image";
import type { CSSProperties, HTMLAttributes } from "react";

/**
 * Shared runtime register for compact functional pictograms and larger
 * semantic Skkup illustrations. Every entry resolves to a local image asset.
 */
export type SkkupIconName =
  | "analytics"
  | "draws"
  | "extension"
  | "rules"
  | "audit"
  | "arrow"
  | "users"
  | "gift"
  | "shop"
  | "megaphone"
  | "flag"
  | "trophy"
  | "shield"
  | "check"
  | "eye"
  | "free"
  | "points"
  | "chevronDown"
  | "timer"
  | "bell"
  | "scratchCard"
  | "ticket"
  | "close"
  | "statusPending"
  | "warning"
  | "arrowUpRight"
  | "calendar"
  | "cube"
  | "userGroup"
  | "statusCheck"
  | "play"
  | "clock"
  | "shoppingCart"
  | "storeBag"
  | "magnifier"
  | "lock"
  | "envelope"
  | "userAvatar"
  | "extensionDownload"
  | "inventoryStack"
  | "priceTag"
  | "archiveBox"
  | "checkeredFlag"
  | "userDisabled"
  | "giftVoucher"
  | "discountCoupon"
  | "home"
  | "notificationBell"
  | "userNew"
  | "activity"
  | "ban"
  | "cardStack"
  | "checkStatus"
  | "checkIcon"
  | "chevronLeft"
  | "chevronRight"
  | "chevronUp"
  | "cloudUpload"
  | "coinsStack"
  | "edit"
  | "externalLink"
  | "giftBox"
  | "giftVoucherIcon"
  | "idCard"
  | "info"
  | "key"
  | "pause"
  | "plus"
  | "power"
  | "settings"
  | "sliders"
  | "trendingUp"
  | "sparkle"
  | "flame";

export type SkkupIllustrationName =
  | "extensionIllustration"
  | "ticketIllustration";

export type SkkupVisualName = SkkupIconName | SkkupIllustrationName;

const compactBellSource = "/assets/dashboard/icons/rendered/notification-bell.png#v=a808f501";
const compactCardStackSource = "/assets/dashboard/icons/card-stack-128.webp#v=8eb7e741";

const iconSources: Record<SkkupIconName, string> = {
  analytics: "/assets/dashboard/icons/activity.png#v=3de7aa17",
  draws: "/assets/dashboard/icons/raffle-ticket.png#v=5d2f9ea9",
  extension: "/assets/dashboard/icons/extension.png#v=9ccc64d7",
  rules: "/assets/dashboard/icons/document.png#v=58308661",
  audit: "/assets/dashboard/icons/document.png#v=58308661",
  arrow: "/assets/dashboard/icons/external-link.png#v=56060672",
  users: "/assets/dashboard/icons/user-group.png#v=17f387ac",
  gift: "/assets/dashboard/icons/gift-box.png#v=ea4e91e4",
  shop: "/assets/dashboard/icons/store-bag.png#v=6d86c9f1",
  megaphone: "/assets/dashboard/icons/megaphone.png#v=17dea66d",
  flag: "/assets/dashboard/icons/flag.png#v=4c8127fc",
  trophy: "/assets/dashboard/icons/prize-cube.png#v=960e5952",
  shield: "/assets/dashboard/icons/lock.png#v=93453c38",
  check: "/assets/dashboard/icons/check-status.png#v=68a29392",
  eye: "/assets/dashboard/icons/eye.png#v=3f24eab9",
  free: "/assets/dashboard/icons/discount-coupon.png#v=d7b5298f",
  points: "/assets/icons/ui/points-128.webp#v=b998798f",
  chevronDown: "/assets/dashboard/icons/rendered/chevron-down.png#v=5232f67f",
  timer: "/assets/dashboard/icons/clock.png#v=3d445f80",
  bell: compactBellSource,
  scratchCard: compactCardStackSource,
  ticket: "/assets/dashboard/icons/raffle-ticket.png#v=5d2f9ea9",
  close: "/assets/dashboard/icons/close.png#v=2e212c96",
  statusPending: "/assets/dashboard/icons/clock.png#v=3d445f80",
  warning: "/assets/dashboard/icons/warning.png#v=94ac3b8c",
  arrowUpRight: "/assets/dashboard/icons/external-link.png#v=56060672",
  calendar: "/assets/dashboard/icons/calendar-128.webp#v=9427bb23",
  cube: "/assets/dashboard/icons/prize-cube.png#v=960e5952",
  userGroup: "/assets/dashboard/icons/user-group.png#v=17f387ac",
  statusCheck: "/assets/dashboard/icons/check-status.png#v=68a29392",
  play: "/assets/dashboard/icons/play-button.png#v=5e95d875",
  clock: "/assets/dashboard/icons/clock.png#v=3d445f80",
  shoppingCart: "/assets/dashboard/icons/shopping-cart.png#v=e1f5d23f",
  storeBag: "/assets/dashboard/icons/store-bag.png#v=6d86c9f1",
  magnifier: "/assets/dashboard/icons/magnifier.png#v=14bd4af7",
  lock: "/assets/dashboard/icons/lock.png#v=93453c38",
  envelope: "/assets/dashboard/icons/envelope.png#v=4299c419",
  userAvatar: "/assets/dashboard/icons/user-avatar.png#v=e5b9cf5f",
  extensionDownload: "/assets/dashboard/icons/extension-download.png#v=f0c1a78a",
  inventoryStack: "/assets/dashboard/icons/inventory-stack.png#v=0e07f70a",
  priceTag: "/assets/dashboard/icons/discount-coupon.png#v=d7b5298f",
  archiveBox: "/assets/dashboard/icons/archive-box.png#v=6f43fe1e",
  checkeredFlag: "/assets/dashboard/icons/checkered-flag.png#v=8122b983",
  userDisabled: "/assets/dashboard/icons/user-disabled.png#v=abb75773",
  giftVoucher: "/assets/dashboard/icons/gift-voucher.png#v=b6d33f30",
  discountCoupon: "/assets/dashboard/icons/discount-coupon.png#v=d7b5298f",
  home: "/assets/dashboard/icons/home.png#v=835f328e",
  notificationBell: compactBellSource,
  userNew: "/assets/dashboard/icons/user-new.png#v=35f2045c",
  activity: "/assets/dashboard/icons/activity.png#v=3de7aa17",
  ban: "/assets/dashboard/icons/ban.png#v=2818baea",
  cardStack: compactCardStackSource,
  checkStatus: "/assets/dashboard/icons/check-status.png#v=68a29392",
  checkIcon: "/assets/dashboard/icons/check.png#v=1b812eed",
  chevronLeft: "/assets/dashboard/icons/chevron-left.png#v=16a89312",
  chevronRight: "/assets/dashboard/icons/chevron-right.png#v=963c748e",
  chevronUp: "/assets/dashboard/icons/chevron-up.png#v=fb56807d",
  cloudUpload: "/assets/dashboard/icons/cloud-upload.png#v=c833d272",
  coinsStack: "/assets/dashboard/icons/coins-stack.png#v=91386c86",
  edit: "/assets/dashboard/icons/edit.png#v=7206f270",
  externalLink: "/assets/dashboard/icons/external-link.png#v=56060672",
  giftBox: "/assets/dashboard/icons/gift-box.png#v=ea4e91e4",
  giftVoucherIcon: "/assets/dashboard/icons/gift-voucher.png#v=b6d33f30",
  idCard: "/assets/dashboard/icons/id-card.png#v=9079d649",
  info: "/assets/dashboard/icons/info.png#v=0eb59a14",
  key: "/assets/dashboard/icons/key.png#v=ec58b661",
  pause: "/assets/dashboard/icons/pause.png#v=e77cb8e2",
  plus: "/assets/dashboard/icons/plus.png#v=da5a0cb4",
  power: "/assets/dashboard/icons/power.png#v=078a4726",
  settings: "/assets/dashboard/icons/settings.png#v=76a8b607",
  sliders: "/assets/dashboard/icons/sliders.png#v=eb4603ea",
  trendingUp: "/assets/dashboard/icons/trending-up.png#v=0bdfe9ff",
  sparkle: "/assets/dashboard/icons/plus.png#v=da5a0cb4",
  flame: "/assets/dashboard/icons/activity.png#v=3de7aa17",
};

const illustrationSources: Record<SkkupIllustrationName, string> = {
  extensionIllustration: "/assets/dashboard/illustrations/extension-install-tile.png#v=70cac049",
  ticketIllustration: "/assets/dashboard/icons/raffle-ticket.png#v=5d2f9ea9",
};

const visualSources: Record<SkkupVisualName, string> = {
  ...iconSources,
  ...illustrationSources,
};

export function SkkupIcon({
  name,
  size = 24,
  sizes,
  loading = "lazy",
  className = "",
  srcOverride,
  unoptimized,
  ...props
}: {
  name: SkkupVisualName;
  size?: number;
  sizes?: string;
  loading?: "eager" | "lazy";
  className?: string;
  srcOverride?: string;
  unoptimized?: boolean;
} & Omit<HTMLAttributes<HTMLSpanElement>, "width" | "height">) {
  const source = srcOverride ?? visualSources[name].replace("#v=", "?v=");
  const skipOptimization = unoptimized ?? (name === "bell" || name === "notificationBell" || name === "chevronDown" || name === "points" || name === "calendar" || name === "scratchCard" || name === "cardStack");

  if (name === "gift") {
    return (
      <span
        {...props}
        className={`skuup-gift-icon-frame ${className}`.trim()}
        style={{ "--skuup-icon-size": `${size}px`, ...props.style } as CSSProperties}
        aria-hidden="true"
      >
        <Image
          src={source}
          alt=""
          width={size}
          height={size}
          sizes={sizes ?? `${size}px`}
          loading={loading}
          unoptimized={skipOptimization}
          className="skuup-generated-icon"
          aria-hidden="true"
        />
      </span>
    );
  }

  return (
    <Image
      {...props}
      src={source}
      alt=""
      width={size}
      height={size}
      sizes={sizes ?? `${size}px`}
      loading={loading}
      unoptimized={skipOptimization}
      className={`skuup-generated-icon ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
