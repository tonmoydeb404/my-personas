import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="block"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const ChatFilledIcon = ({ size = 22 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M4.2 3.4h15.6a2.4 2.4 0 0 1 2.4 2.4v9.4a2.4 2.4 0 0 1-2.4 2.4H10L5.5 21a.9.9 0 0 1-1.45-.72V17.6a2.4 2.4 0 0 1-2.25-2.4V5.8a2.4 2.4 0 0 1 2.4-2.4z" />
  </svg>
)

export const PersonasIcon = (p: IconProps) => (
  <Base size={22} {...p}>
    <circle cx="9" cy="8.6" r="3.1" />
    <path d="M3.6 18.4c0-2.7 2.4-4.4 5.4-4.4s5.4 1.7 5.4 4.4" />
    <path d="M16.4 6.2a3 3 0 0 1 0 5.6M17.6 14.4c2 .5 3.3 1.9 3.3 4" />
  </Base>
)

export const KeyIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="15" r="4" />
    <path d="M11 12l8-8M16 7l3 3M14 9l2 2" />
  </Base>
)

export const SettingsIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18" />
  </Base>
)

export const PlusSquareIcon = (p: IconProps) => (
  <Base size={21} {...p}>
    <rect x="3.6" y="3.6" width="16.8" height="16.8" rx="3" />
    <path d="M12 8.4v7.2M8.4 12h7.2" />
  </Base>
)

export const MoreIcon = ({ size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5.2" r="1.85" />
    <circle cx="12" cy="12" r="1.85" />
    <circle cx="12" cy="18.8" r="1.85" />
  </svg>
)

export const SearchIcon = ({ size = 17, ...p }: IconProps) => (
  <Base size={size} strokeWidth={2} {...p}>
    <circle cx="10.6" cy="10.6" r="6.6" />
    <path d="M15.4 15.4L20 20" />
  </Base>
)

export const ChevronDownIcon = (p: IconProps) => (
  <Base size={12} strokeWidth={2.2} {...p}>
    <path d="M5.5 9l6.5 6.5L18.5 9" />
  </Base>
)

export const ChevronLeftIcon = (p: IconProps) => (
  <Base size={22} {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Base>
)

export const ArchiveIcon = (p: IconProps) => (
  <Base size={19} {...p}>
    <rect x="3.6" y="4" width="16.8" height="16" rx="2.6" />
    <path d="M8.4 11.2L12 14.6l3.6-3.4M12 14.4V7.8" />
  </Base>
)

export const CheckIcon = ({ size = 15 }: IconProps) => (
  <Base size={size} strokeWidth={2.1}>
    <path d="M5 12.6l4.4 4.4L19 7.4" />
  </Base>
)

export const DoubleCheckIcon = ({ size = 16 }: IconProps) => (
  <Base size={size} strokeWidth={2.1}>
    <path d="M2.5 12.6l4.4 4.4L16 8M10 15.4l1.6 1.6L21.5 7.4" />
  </Base>
)

export const InfoIcon = (p: IconProps) => (
  <Base size={20} {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M12 11v5M12 8v.2" />
  </Base>
)

export const CloseIcon = (p: IconProps) => (
  <Base size={18} strokeWidth={2} {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Base>
)

export const SmileIcon = (p: IconProps) => (
  <Base size={24} {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M8.6 14.2c.8 1.2 1.9 1.8 3.4 1.8s2.6-.6 3.4-1.8M9.2 9.6v.2M14.8 9.6v.2" />
  </Base>
)

export const AttachIcon = (p: IconProps) => (
  <Base size={24} {...p}>
    <path d="M19 11.5l-6.6 6.6a4.2 4.2 0 0 1-6-6l7-7a2.8 2.8 0 0 1 4 4l-7 7a1.4 1.4 0 0 1-2-2l6.2-6.2" />
  </Base>
)

export const MicIcon = (p: IconProps) => (
  <Base size={24} {...p}>
    <rect x="9" y="3.4" width="6" height="11" rx="3" />
    <path d="M5.6 11.4a6.4 6.4 0 0 0 12.8 0M12 17.8v2.8" />
  </Base>
)

export const SendIcon = ({ size = 22 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M3.4 4.6a.8.8 0 0 1 1.1-.9l16 7.4a.8.8 0 0 1 0 1.4l-16 7.4a.8.8 0 0 1-1.1-.9l1.5-6.2 8.1-.8-8.1-.8z" />
  </svg>
)

export const SessionsIcon = (p: IconProps) => (
  <Base size={21} {...p}>
    <path d="M4 6.5h16M4 12h16M4 17.5h10" />
  </Base>
)

export const SparkMark = ({ size = 26 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="5.4" r="2.5" fill="#8fe6da" />
    <circle cx="17" cy="9.4" r="2.5" fill="#d9f6f1" />
    <circle cx="15" cy="15.6" r="2.5" fill="#a5dff3" />
    <circle cx="9" cy="15.6" r="2.5" fill="#bfe9ff" />
    <circle cx="7" cy="9.4" r="2.5" fill="#6fd9c9" />
  </svg>
)

export const GoogleIcon = ({ size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="block">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
    <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
  </svg>
)

export const SignOutIcon = (p: IconProps) => (
  <Base size={21} {...p}>
    <path d="M14 4.5H6.5a1.5 1.5 0 0 0-1.5 1.5v12a1.5 1.5 0 0 0 1.5 1.5H14M10 12h10M17 8.5l3.5 3.5-3.5 3.5" />
  </Base>
)

export const EditIcon = (p: IconProps) => (
  <Base size={20} {...p}>
    <path d="M4.5 19.5l1-4L16.8 4.2a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L8.5 18.5z" />
    <path d="M14.5 6.5l3 3" />
  </Base>
)
