import React from 'react'

type IconProps = React.SVGProps<SVGSVGElement> & { size?: number }

function Icon({ size = 16, children, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox='0 0 16 16'
      fill='none'
      stroke='currentColor'
      strokeWidth={1.5}
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
      {...props}
    >
      {children}
    </svg>
  )
}

export const LogoIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox='0 0 76 65' aria-hidden='true'>
    <path d='M37.59.25l36.95 64H.64l36.95-64z' fill='currentColor' />
  </svg>
)

export const SearchIcon = (props: IconProps) => (
  <Icon {...props}>
    <circle cx='7' cy='7' r='4.75' />
    <path d='M10.5 10.5l3.25 3.25' />
  </Icon>
)

export const ResetIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M2.25 8a5.75 5.75 0 1 0 5.75-5.75 6.2 6.2 0 0 0-4.3 1.75L2.25 5.5' />
    <path d='M2.25 2.25V5.5H5.5' />
  </Icon>
)

export const ShareIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M6.5 9.5l3-3' />
    <path d='M8.75 4.25l.88-.88a2.65 2.65 0 0 1 3.75 3.75l-.88.88' />
    <path d='M7.25 11.75l-.88.88a2.65 2.65 0 0 1-3.75-3.75l.88-.88' />
  </Icon>
)

export const ExternalIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M6.25 3.75h-2.5v8.5h8.5v-2.5' />
    <path d='M9 2.75h4.25V7' />
    <path d='M13 3L7.5 8.5' />
  </Icon>
)

export const DownloadIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M8 2.75v7.5' />
    <path d='M4.75 7.25L8 10.5l3.25-3.25' />
    <path d='M2.75 11.5v1.75h10.5V11.5' />
  </Icon>
)

export const CodeIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M4 5 1 8l3 3m8-6 3 3-3 3M9.5 2.5l-3 11' />
  </Icon>
)

export const SettingsIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M1.5 5h2m4 0h7m-13 6h7m4 0h2' />
    <circle cx='5.5' cy='5' r='2' />
    <circle cx='10.5' cy='11' r='2' />
  </Icon>
)

export const MenuIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M2.75 4.75h10.5M2.75 8h10.5M2.75 11.25h10.5' />
  </Icon>
)

export const CloseIcon = (props: IconProps) => (
  <Icon {...props}>
    <path d='M4 4l8 8M12 4l-8 8' />
  </Icon>
)

export const GitHubIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox='0 0 16 16' aria-hidden='true'>
    <path
      fill='currentColor'
      d='M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z'
    />
  </svg>
)
