import type { SVGProps } from "react";
import type { TravelMode } from "@/planner/lib/travel";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 24, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export const ShareIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3.5v11M8 7.5l4-4 4 4M5.5 12v6.5a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V12" />
  </Icon>
);

export const PrintIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 9V3.5h10V9M7 17.5H5a1.5 1.5 0 0 1-1.5-1.5v-5.5A1.5 1.5 0 0 1 5 9h14a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5h-2" />
    <rect x="7" y="14" width="10" height="6.5" rx="1" />
  </Icon>
);

export const CarIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 16.5h14M6.5 16.5V19M17.5 16.5V19M4 13.5l1.6-4.6A2 2 0 0 1 7.5 7.5h9a2 2 0 0 1 1.9 1.4l1.6 4.6v3H4z" />
    <circle cx="7.5" cy="13.5" r="0.6" fill="currentColor" />
    <circle cx="16.5" cy="13.5" r="0.6" fill="currentColor" />
  </Icon>
);

export const BusIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="3.5" width="14" height="14" rx="2.5" />
    <path d="M5 11h14M8 17.5V20M16 17.5V20M9 3.5v7.5M15 3.5v7.5" />
    <circle cx="8.5" cy="14.5" r="0.6" fill="currentColor" />
    <circle cx="15.5" cy="14.5" r="0.6" fill="currentColor" />
  </Icon>
);

export const TrainIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="6" y="3" width="12" height="13.5" rx="3" />
    <path d="M6 10h12M9 20.5l1.5-4M15 20.5l-1.5-4M8 20.5h8" />
    <circle cx="9.5" cy="13.3" r="0.6" fill="currentColor" />
    <circle cx="14.5" cy="13.3" r="0.6" fill="currentColor" />
  </Icon>
);

export const PlaneIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10.5 13.5 4 11.2l1.2-1.6 7.3.7 4-4.1c.9-.9 2.4-1 3.1-.3s.6 2.2-.3 3.1l-4.1 4 .7 7.3-1.6 1.2-2.3-6.5-3.1 3 .2 2.5-1.3 1-1.6-3.2-3.2-1.6 1-1.3 2.5.2z" />
  </Icon>
);

export const MixedIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="5.5" cy="18.5" r="2" />
    <circle cx="18.5" cy="5.5" r="2" />
    <path d="M7.5 18.5H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7.5" strokeDasharray="0.1 3.2" />
  </Icon>
);

export const MODE_ICON: Record<TravelMode | "mixed", (p: IconProps) => React.JSX.Element> = {
  car: CarIcon,
  bus: BusIcon,
  train: TrainIcon,
  flight: PlaneIcon,
  mixed: MixedIcon,
};

export const SearchIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 5 5" />
  </Icon>
);

export const LocateIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="6.5" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
  </Icon>
);

export const PlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 5v14M5 12h14" />
  </Icon>
);

export const CheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);

export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
);

export const BackIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M15 5.5 8.5 12l6.5 6.5" />
  </Icon>
);

export const UpIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 14.5 12 8.5l6 6" />
  </Icon>
);

export const DownIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 9.5 12 15.5l6-6" />
  </Icon>
);

export const LayersIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m12 3.5 9 4.75-9 4.75-9-4.75z" />
    <path d="m3 12.5 9 4.75 9-4.75" />
  </Icon>
);

export const TrashIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />
  </Icon>
);

export const ExternalIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14 4.5h5.5V10M19.5 4.5 11 13M17 14v4.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1H10" />
  </Icon>
);

export const MapIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="m3.5 6.5 5-2 7 2.5 5-2v13l-5 2-7-2.5-5 2z" />
    <path d="M8.5 4.5v13M15.5 7v13" />
  </Icon>
);

export const ListIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 6.5h11M9 12h11M9 17.5h11" />
    <circle cx="4.75" cy="6.5" r="0.9" fill="currentColor" />
    <circle cx="4.75" cy="12" r="0.9" fill="currentColor" />
    <circle cx="4.75" cy="17.5" r="0.9" fill="currentColor" />
  </Icon>
);

export const PencilIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.5 5.5 18.5 9.5M4.5 19.5l1-4.5L15.8 4.7a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L9 18.5z" />
  </Icon>
);

export const InfoIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.75v.01" />
  </Icon>
);
