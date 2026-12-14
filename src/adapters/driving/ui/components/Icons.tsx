import type { ReactNode } from 'react';

function icon(children: ReactNode) {
  return function Icon({ size = 22 }: { readonly size?: number }) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {children}
      </svg>
    );
  };
}

export const HomeIcon = icon(<path d="M4 11.5 12 4l8 7.5M6 10v10h12V10" />);
export const MailIcon = icon(
  <>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m4 7 8 6 8-6" />
  </>,
);
export const KeyIcon = icon(
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 8-8M16 7l2 2" />
  </>,
);
export const PeopleIcon = icon(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .9 3 3 3 5.5" />
  </>,
);
export const PersonIcon = icon(
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M5 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500" />
  </>,
);
export const BackIcon = icon(<path d="m15 5-7 7 7 7" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6 6 18" />);
export const NextIcon = icon(<path d="m9 6 6 6-6 6" />);
export const DownloadIcon = icon(<path d="M12 4v11m-5-4 5 5 5-5M5 20h14" />);
export const BellIcon = icon(<path d="M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15L6 17ZM10 21h4" />);
export const WarningIcon = icon(<path d="M12 4 2.500 20h19L12 4Zm0 6v4.500m0 2.500v.1" />);
export const ShieldIcon = icon(
  <path d="M12 3 5 6v6c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6l-7-3Z" />,
);
export const PhoneIcon = icon(
  <path d="M6 3.500 9 4l1.500 4-2 1.500a11 11 0 0 0 6 6l1.500-2 4 1.500.5 3c0 1.500-1 2.500-2.500 2.500C10.500 20.500 3.500 13.500 3.500 6 3.500 4.500 4.500 3.500 6 3.500Z" />,
);
export const CameraIcon = icon(
  <>
    <path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4V8Z" />
    <circle cx="12" cy="13" r="3.500" />
  </>,
);
export const SunIcon = icon(
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400" />
  </>,
);
export const MobileIcon = icon(
  <>
    <rect x="7" y="2.500" width="10" height="19" rx="2" />
    <path d="M11 18.500h2" />
  </>,
);
export const CheckIcon = icon(<path d="m5 13 4.500 4.500L19 7" />);
export const ClockIcon = icon(<path d="M12 7v5l3 2" />);
export const SpeakerIcon = icon(
  <path d="M4 10v4h3l5 4V6l-5 4H4Zm12-1c1.500 1.500 1.500 4.500 0 6m2.500-8.500c3 3 3 8 0 11" />,
);
export const MuteIcon = icon(<path d="M4 10v4h3l5 4V6l-5 4H4Zm12 0 5 5m0-5-5 5" />);
export const ArrowIcon = icon(<path d="M4 12h16m-6-6 6 6-6 6" />);
export const EyeIcon = icon(
  <>
    <path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </>,
);
export const EyeOffIcon = icon(
  <>
    <path d="M10.700 5.100A9.800 9.800 0 0 1 12 5c6.500 0 10 7 10 7a17.600 17.600 0 0 1-2.200 3.100M6.600 6.600C3.700 8.500 2 12 2 12s3.500 7 10 7a9.700 9.700 0 0 0 5.400-1.600" />
    <path d="M9.900 9.900a3 3 0 0 0 4.200 4.200M2 2l20 20" />
  </>,
);
