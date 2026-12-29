import type { ReactNode } from 'react'
import type { IconName } from '../app/navigation'

const paths: Record<IconName, ReactNode> = {
  paperclip: <path d="m8 12 6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l9-9m-6 10 7-7" />,
  car: (
    <>
      <path d="m5 7 2-3h10l2 3 2 5v6H3v-6zM3 12h18M7 18v3m10-3v3M7 14h1m8 0h1" />
    </>
  ),
  home: (
    <>
      <path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7" />
    </>
  ),
  inbox: (
    <>
      <path d="M4 4h16v16H4zM4 14h4l2 2h4l2-2h4" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c.5-3.4 2.4-5 6-5s5.5 1.6 6 5m1-14a3 3 0 0 1 0 6m1 3c2.2.5 3.4 2 3.8 5" />
    </>
  ),
  pipeline: (
    <>
      <rect x="3" y="4" width="6" height="6" rx="1" />
      <rect x="15" y="14" width="6" height="6" rx="1" />
      <path d="M9 7h3a3 3 0 0 1 3 3v4m-2-2 2 2 2-2" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <path d="m12 12 8-8m-4 0h4v4" />
    </>
  ),
  workflow: (
    <>
      <circle cx="5" cy="5" r="2" />
      <circle cx="5" cy="19" r="2" />
      <circle cx="19" cy="12" r="2" />
      <path d="M7 5h2a4 4 0 0 1 4 4v.5a4 4 0 0 0 4 2.5M7 19h2a4 4 0 0 0 4-4v-.5a4 4 0 0 1 4-2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4m0 16h16M7 15l4-4 3 2 5-6" />
    </>
  ),
  'heart-pulse': (
    <>
      <path d="M20.8 8.5c0 4.2-4.2 7.8-8.8 11.5C7.4 16.3 3.2 12.7 3.2 8.5a5 5 0 0 1 8.8-3.2 5 5 0 0 1 8.8 3.2Z" />
      <path d="M5.5 11h3l1.5-2.5 2.2 5 1.6-2.5h4.7" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="m19 13 2 1-2 4-2-1-2 1v2H9v-2l-2-1-2 1-2-4 2-1v-2l-2-1 2-4 2 1 2-1V4h6v2l2 1 2-1 2 4-2 1z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  'arrow-left': <path d="M19 12H5m6 6-6-6 6-6" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M10 6h4m-3 12h2" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  dots: (
    <>
      <circle cx="5" cy="12" r="1" fill="currentColor" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="19" cy="12" r="1" fill="currentColor" />
    </>
  ),
  spark: (
    <>
      <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6z" />
      <path d="m19 16 .6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6z" />
    </>
  ),
  checklist: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="m3 6 1.2 1.2L6.5 5m-3.5 7 1.2 1.2L6.5 11m-3.5 7 1.2 1.2L6.5 17" />
    </>
  ),
  zap: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7z" />,
  'git-branch': (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="18" cy="6" r="2" />
      <circle cx="6" cy="19" r="2" />
      <path d="M6 7v10m12-9v1a4 4 0 0 1-4 4H9a3 3 0 0 0-3 3" />
    </>
  ),
  route: (
    <>
      <rect x="9" y="9" width="6" height="6" rx="1" />
      <circle cx="5" cy="5" r="2" />
      <circle cx="19" cy="5" r="2" />
      <circle cx="5" cy="19" r="2" />
      <circle cx="19" cy="19" r="2" />
      <path d="M7 5h2a3 3 0 0 1 3 3v1m5-4h-2a3 3 0 0 0-3 3m-7 9h2a3 3 0 0 0 3-3v-1m7 4h-2a3 3 0 0 1-3-3" />
    </>
  ),
  'message-search': (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8 8 0 0 1-3.5-.8L4 20l1.5-3.8A7.2 7.2 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4a7.5 7.5 0 0 1 8 7.5Z" />
      <circle cx="11" cy="11" r="2.5" />
      <path d="m13 13 2 2" />
    </>
  ),
  brain: (
    <>
      <path d="M12 5a3 3 0 0 0-5.8-1A3.5 3.5 0 0 0 4 10a3.5 3.5 0 0 0 1 6.8A3 3 0 0 0 12 18V5Zm0 0a3 3 0 0 1 5.8-1A3.5 3.5 0 0 1 20 10a3.5 3.5 0 0 1-1 6.8A3 3 0 0 1 12 18" />
      <path d="M8 8a2 2 0 0 0 2 2m-4 4a2 2 0 0 1 2-2m8-4a2 2 0 0 1-2 2m4 4a2 2 0 0 0-2-2m-4-1v7" />
    </>
  ),
  'trending-up': (
    <>
      <path d="M3 17 9 11l4 4 8-9" />
      <path d="M15 6h6v6" />
    </>
  ),
  'user-round': (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M5 21a7 7 0 0 1 14 0" />
      <path d="m17 11 2 2 3-3" />
    </>
  ),
  'calendar-check': (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4m10-4v4M3 10h18M14 16l2 2 4-4" />
    </>
  ),
  tags: (
    <>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 8.6a.6.6 0 0 1 0 .8Z" />
      <circle cx="7.5" cy="8.5" r="1.5" />
      <path d="M15 4h5v5" />
    </>
  ),
  'contact-edit': (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20c.5-3.2 2.4-5 6-5 1.5 0 2.8.3 3.8 1" />
      <path d="m15 18 4-4 2 2-4 4-3 1z" />
    </>
  ),
  'list-check': (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="m7 9 1.5 1.5L11 8m2 1h4m-10 5 1.5 1.5L11 13m2 1h4" />
    </>
  ),
  'message-user': (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8 8 0 0 1-3.5-.8L4 20l1.5-3.8A7.2 7.2 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4" />
      <circle cx="17" cy="8" r="2.5" />
      <path d="M13.5 15a3.5 3.5 0 0 1 7 0" />
    </>
  ),
  'message-rotate': (
    <>
      <path d="M19 7a8 8 0 0 0-13.5 2M5 5v4h4M5 17a8 8 0 0 0 13.5-2M19 19v-4h-4" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  'mail-check': (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6m-13 7 2 2 4-4" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4" />
    </>
  ),
  'message-send': (
    <>
      <path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8 8 0 0 1-3.5-.8L4 20l1.5-3.8A7.2 7.2 0 0 1 4 11.5 7.5 7.5 0 0 1 12 4" />
      <path d="m13 8 7-3-3 7m-4-4 4-3" />
    </>
  ),
  'stop-circle': (
    <>
      <circle cx="12" cy="12" r="9" />
      <rect x="8.5" y="8.5" width="7" height="7" rx="1" />
    </>
  ),
  folder: (
    <>
      <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 9h18" />
    </>
  ),
  chevron: <path d="m8 10 4 4 4-4" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
}

export default function Icon({
  name,
  size = 18,
  className,
}: {
  name: IconName
  size?: number
  className?: string
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}
