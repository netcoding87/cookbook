import { useState } from 'react'
import { Avatar } from '@chakra-ui/react'

type Props = {
  email: string
  customUrl: string | null
  providerUrl: string | null | undefined
  size?: 'xs' | '2xl'
}

export function UserAvatar({ email, customUrl, providerUrl, size }: Props) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [failedProvider, setFailedProvider] = useState<string | null>(null)
  const src =
    customUrl && customUrl !== failedUrl
      ? customUrl
      : providerUrl && providerUrl !== failedProvider
        ? providerUrl
        : undefined

  return (
    <Avatar.Root size={size}>
      <Avatar.Fallback name={email.charAt(0)} />
      {src && (
        <Avatar.Image
          alt=""
          onError={() => {
            if (src === customUrl) setFailedUrl(src)
            else setFailedProvider(src)
          }}
          src={src}
        />
      )}
    </Avatar.Root>
  )
}
