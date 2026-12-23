import React, { useEffect, useState } from 'react';
import { Users, Users2, Activity, User as UserIcon, Plus } from 'lucide-react';

export type MainTabType = 'groups' | 'friends' | 'activity' | 'profile';

interface BottomTabBarProps {
  activeTab: MainTabType;
  onSelectTab: (tab: MainTabType) => void;
  onOpenAddExpense: () => void;
  unreadNotificationsCount?: number;
  userAvatar?: string;
  userName?: string;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenAddExpense,
  unreadNotificationsCount = 0,
  userAvatar,
  userName,
}) => {
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userAvatar]);

  const showProfilePhoto = Boolean(userAvatar && !avatarFailed);

  return (
    <nav
      id="bottom-tab-bar"
      aria-label="Bottom Navigation Bar"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-white/88 dark:bg-[#0c0f16]/90 border-t border-slate-900/[0.06] dark:border-white/[0.07] backdrop-blur-2xl px-2 transition-colors duration-200"
    >
      <div className="max-w-md mx-auto grid grid-cols-5 items-center h-16">
        {/* Tab 1: Groups */}
        <button
          id="tab-groups"
          type="button"
          onClick={() => onSelectTab('groups')}
          aria-label="Groups"
          title="Groups"
          className="min-h-[48px] flex items-center justify-center rounded-xl tactile-press cursor-pointer"
        >
          <div
            className={`w-11 h-9 rounded-2xl flex items-center justify-center transition-colors ${
              activeTab === 'groups'
                ? 'bg-[#0d7a72]/12 text-[#0d7a72] dark:bg-[#2dd4bf]/16 dark:text-[#5eead4]'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Users className="w-5 h-5" strokeWidth={activeTab === 'groups' ? 2.25 : 1.8} />
          </div>
        </button>

        {/* Tab 2: Friends */}
        <button
          id="tab-friends"
          type="button"
          onClick={() => onSelectTab('friends')}
          aria-label="Friends"
          title="Friends"
          className="min-h-[48px] flex items-center justify-center rounded-xl tactile-press cursor-pointer"
        >
          <div
            className={`w-11 h-9 rounded-2xl flex items-center justify-center transition-colors ${
              activeTab === 'friends'
                ? 'bg-[#0d7a72]/12 text-[#0d7a72] dark:bg-[#2dd4bf]/16 dark:text-[#5eead4]'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Users2 className="w-5 h-5" strokeWidth={activeTab === 'friends' ? 2.25 : 1.8} />
          </div>
        </button>

        {/* Center Primary Action: Sculpted Jewel-Teal Add Button */}
        <div className="flex items-center justify-center">
          <button
            id="center-add-expense-btn"
            type="button"
            onClick={onOpenAddExpense}
            aria-label="Add Expense"
            title="Add Expense"
            className="w-12 h-12 rounded-2xl accent-bg flex items-center justify-center tactile-press cursor-pointer"
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Tab 3: Activity */}
        <button
          id="tab-activity"
          type="button"
          onClick={() => onSelectTab('activity')}
          aria-label="Activity"
          title="Activity"
          className="min-h-[48px] flex items-center justify-center rounded-xl tactile-press cursor-pointer relative"
        >
          <div
            className={`w-11 h-9 rounded-2xl flex items-center justify-center transition-colors relative ${
              activeTab === 'activity'
                ? 'bg-[#0d7a72]/12 text-[#0d7a72] dark:bg-[#2dd4bf]/16 dark:text-[#5eead4]'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            <Activity className="w-5 h-5" strokeWidth={activeTab === 'activity' ? 2.25 : 1.8} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#be123c] text-white text-[9px] font-bold flex items-center justify-center">
                {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
              </span>
            )}
          </div>
        </button>

        {/* Tab 4: Account with Profile Photo */}
        <button
          id="tab-profile"
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-label="Account"
          title="Account"
          className="min-h-[48px] flex items-center justify-center rounded-xl tactile-press cursor-pointer"
        >
          <div
            className={`w-11 h-9 rounded-2xl flex items-center justify-center transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#0d7a72]/12 text-[#0d7a72] dark:bg-[#2dd4bf]/16 dark:text-[#5eead4]'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {showProfilePhoto ? (
              <img
                src={userAvatar}
                alt={userName ? `${userName} account` : 'Account profile photo'}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className={`w-6 h-6 rounded-full object-cover transition-all ${
                  activeTab === 'profile'
                    ? 'ring-2 ring-[#0d7a72] dark:ring-[#2dd4bf]'
                    : 'ring-1 ring-slate-900/15 dark:ring-white/20'
                }`}
              />
            ) : (
              <UserIcon className="w-5 h-5" strokeWidth={activeTab === 'profile' ? 2.25 : 1.8} />
            )}
          </div>
        </button>
      </div>
    </nav>
  );
};
