import React, { useEffect, useState } from 'react';
import { getAvatarGradient } from '../../utils/colors';

interface UserAvatarProps {
  name: string;
  avatar?: string;
  sizeClass?: string;
  textClass?: string;
  roundedClass?: string;
  className?: string;
}

/**
 * Resilient profile photo avatar. Renders the user's uploaded or SSO profile
 * picture with no-referrer policy and gracefully falls back to a crisp
 * monogram tile if no image is set or loading fails.
 */
export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatar,
  sizeClass = 'w-10 h-10',
  textClass = 'text-sm font-bold',
  roundedClass = 'rounded-full',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  const initial = (name?.trim() || 'U').charAt(0).toUpperCase();

  if (avatar && !imgFailed) {
    return (
      <img
        src={avatar}
        alt={`${name || 'User'} profile photo`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} ${roundedClass} object-cover shrink-0 bg-slate-200 dark:bg-slate-800 ${className}`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} ${roundedClass} bg-gradient-to-tr ${getAvatarGradient(
        name || 'User'
      )} text-white ${textClass} inline-flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
};
