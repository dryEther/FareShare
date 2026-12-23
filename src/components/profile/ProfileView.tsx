import React, { useState } from 'react';
import {
  User as UserIcon,
  Mail,
  DollarSign,
  Shield,
  CreditCard,
  Download,
  Trash2,
  Check,
  Edit2,
  Users,
  Moon,
  Sun,
  Smartphone,
  ExternalLink,
  ChevronRight,
  Plus,
  CheckCircle2,
  UserPlus,
  AlertCircle,
  ShieldCheck,
  LogOut,
  Repeat,
  Archive,
  Camera,
  RotateCcw,
  Upload,
  Lock,
  Eye,
  EyeOff,
  FolderSync,
  GitBranch,
  RefreshCw,
  X,
  Save,
  FolderOpen,
} from 'lucide-react';
import { User, Group, Expense, Settlement, Member } from '../../types';
import { StorageService } from '../../utils/storage';
import { SUPPORTED_CURRENCIES, formatCurrency } from '../../utils/currency';
import { ThemeToggle } from '../common/ThemeToggle';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { UserAvatar } from '../common/UserAvatar';
import { VerificationModal } from '../auth/VerificationModal';
import {
  FareShareBackupPayload,
  buildBackupPayload,
  downloadEncryptedVault,
  loadEncryptedVaultFromPickedFile,
  parseBackupContent,
  pullEncryptedVaultFromGitHub,
  pushEncryptedVaultToGitHub,
  saveEncryptedVaultToPickedFile,
  supportsLocalFileSystemAccess,
} from '../../utils/vaultBackup';

interface ProfileViewProps {
  currentUser: User;
  onUpdateUser: (updatedUser: User) => void;
  groups: Group[];
  friends?: Member[];
  expenses: Expense[];
  settlements: Settlement[];
  onCreateGroup: () => void;
  onClearAllData: () => void;
  onOpenAuthModal?: (tab?: 'create' | 'signin' | 'profile') => void;
  onLogout?: () => void;
  onOpenRecurringModal?: () => void;
  onOpenTrashModal?: () => void;
  onRestoreBackup?: (payload: FareShareBackupPayload) => Promise<void>;
  onManualSync?: () => Promise<boolean>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  onUpdateUser,
  groups,
  friends = [],
  expenses,
  settlements,
  onCreateGroup,
  onClearAllData,
  onOpenAuthModal,
  onLogout,
  onOpenRecurringModal,
  onOpenTrashModal,
  onRestoreBackup,
  onManualSync,
}) => {
  // Editing state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phoneCountryCode, setPhoneCountryCode] = useState(currentUser.phoneCountryCode || '');
  const [phone, setPhone] = useState(() => {
    const raw = currentUser.phone || '';
    const code = currentUser.phoneCountryCode || '';
    return code && raw.startsWith(code) ? raw.slice(code.length).trim() : raw;
  });
  const [currency, setCurrency] = useState(currentUser.preferredCurrency || '$');

  React.useEffect(() => {
    const raw = currentUser.phone || '';
    const code = currentUser.phoneCountryCode || '';
    setPhoneCountryCode(code);
    setPhone(code && raw.startsWith(code) ? raw.slice(code.length).trim() : raw);
  }, [currentUser.phone, currentUser.phoneCountryCode]);

  // Payment handles
  const [venmo, setVenmo] = useState(currentUser.paymentHandles?.venmo || '');
  const [paypal, setPaypal] = useState(currentUser.paymentHandles?.paypal || '');
  const [zelle, setZelle] = useState(currentUser.paymentHandles?.zelle || '');
  const [cashapp, setCashapp] = useState(currentUser.paymentHandles?.cashapp || '');
  const [upi, setUpi] = useState(currentUser.paymentHandles?.upi || '');
  const [isSavedNotice, setIsSavedNotice] = useState(false);

  // Clear data confirmation
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // In-app Verification Modal state
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [verificationModalTab, setVerificationModalTab] = useState<'phone' | 'email'>('phone');

  // Lifetime Stats
  const totalPaidByMe = expenses
    .filter((e) => e.payerId === currentUser.id)
    .reduce((sum, e) => sum + e.amount, 0);

  const totalSettlementsCount = settlements.length;

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const backupFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState('');

  // Encrypted Vault & Backup state (passphrase & GitHub PAT stay strictly in React memory)
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [showVaultPassphrase, setShowVaultPassphrase] = useState(false);
  const [vaultMessage, setVaultMessage] = useState('');
  const [vaultError, setVaultError] = useState('');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [syncingNow, setSyncingNow] = useState(false);
  const [linkedFileHandle, setLinkedFileHandle] = useState<any>(null);
  const [linkedFileName, setLinkedFileName] = useState('');

  // Optional direct browser-to-GitHub encrypted repo backup
  const [showGitHubBackup, setShowGitHubBackup] = useState(false);
  const [ghOwner, setGhOwner] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghFilePath, setGhFilePath] = useState('backups/fareshare-vault.enc.json');
  const [ghToken, setGhToken] = useState('');
  const [showGhToken, setShowGhToken] = useState(false);

  const canUseFolderSync = supportsLocalFileSystemAccess();

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setPhotoError('Please choose an image file.');
      return;
    }
    setPhotoError('');

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Center-crop square thumbnail
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.86);

        const updated: User = {
          ...currentUser,
          avatar: dataUrl,
          hasCustomAvatar: true,
        };
        onUpdateUser(updated);
        setIsSavedNotice(true);
        setTimeout(() => setIsSavedNotice(false), 2500);
      };
      img.onerror = () => setPhotoError('Could not read that image. Try another photo.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleResetPhoto = () => {
    const updated: User = {
      ...currentUser,
      avatar: currentUser.ssoAvatar || undefined,
      hasCustomAvatar: false,
    };
    onUpdateUser(updated);
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2500);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedCode = phoneCountryCode.trim();
    const normalizedCode = trimmedCode
      ? trimmedCode.startsWith('+')
        ? trimmedCode
        : `+${trimmedCode.replace(/\D/g, '')}`
      : '';
    const trimmedPhone = phone.trim();
    const formattedPhone = trimmedPhone
      ? normalizedCode && !trimmedPhone.startsWith('+')
        ? `${normalizedCode} ${trimmedPhone}`
        : trimmedPhone
      : undefined;

    const updated: User = {
      ...currentUser,
      name: name.trim() || 'User',
      email: email.trim(),
      phone: formattedPhone,
      phoneCountryCode: normalizedCode || undefined,
      preferredCurrency: currency,
      paymentHandles: {
        venmo: venmo.trim() || undefined,
        paypal: paypal.trim() || undefined,
        zelle: zelle.trim() || undefined,
        cashapp: cashapp.trim() || undefined,
        upi: upi.trim() || undefined,
      },
    };

    onUpdateUser(updated);
    StorageService.setCurrentUser(updated);
    setIsEditingProfile(false);
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2500);
  };

  const currentBackupPayload = () =>
    buildBackupPayload({
      user: currentUser,
      groups,
      friends,
      expenses,
      settlements,
    });

  const showVaultSuccess = (msg: string) => {
    setVaultError('');
    setVaultMessage(msg);
    setTimeout(() => setVaultMessage((prev) => (prev === msg ? '' : prev)), 4500);
  };

  const handleManualSyncClick = async () => {
    if (!onManualSync) return;
    setSyncingNow(true);
    setVaultError('');
    try {
      const ok = await onManualSync();
      if (ok) {
        showVaultSuccess('Synced latest shared data with server and updated local cache.');
      } else {
        setVaultError('Unable to sync right now. Your data remains safely saved on this device.');
      }
    } finally {
      setSyncingNow(false);
    }
  };

  const handleExportEncryptedVault = async () => {
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const filename = await downloadEncryptedVault(currentBackupPayload(), vaultPassphrase);
      showVaultSuccess(`Encrypted vault saved as ${filename}`);
    } catch (err: any) {
      setVaultError(err?.message || 'Could not create encrypted backup.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const text = await file.text();
      const restored = await parseBackupContent(text, vaultPassphrase);
      if (onRestoreBackup) {
        await onRestoreBackup(restored);
      }
      showVaultSuccess(
        `Restored ${restored.groups.length} group(s) and ${restored.expenses.length} expense(s) from ${file.name}.`
      );
    } catch (err: any) {
      setVaultError(err?.message || 'Failed to restore backup file.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handleSaveToLinkedFolder = async () => {
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const result = await saveEncryptedVaultToPickedFile(
        currentBackupPayload(),
        vaultPassphrase,
        linkedFileHandle
      );
      setLinkedFileHandle(result.handle);
      setLinkedFileName(result.fileName);
      showVaultSuccess(`Encrypted backup written to ${result.fileName}.`);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setVaultError(err?.message || 'Could not write to local or cloud-synced folder.');
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handleLoadFromLinkedFolder = async () => {
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const result = await loadEncryptedVaultFromPickedFile(vaultPassphrase);
      setLinkedFileHandle(result.handle);
      setLinkedFileName(result.fileName);
      if (onRestoreBackup) {
        await onRestoreBackup(result.payload);
      }
      showVaultSuccess(`Loaded and synced backup from ${result.fileName}.`);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setVaultError(err?.message || 'Could not load backup from folder.');
      }
    } finally {
      setVaultBusy(false);
    }
  };

  const handlePushToGitHub = async () => {
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const res = await pushEncryptedVaultToGitHub(
        { owner: ghOwner, repo: ghRepo, branch: ghBranch, filePath: ghFilePath, token: ghToken },
        currentBackupPayload(),
        vaultPassphrase
      );
      showVaultSuccess(`Encrypted vault committed to ${ghOwner}/${ghRepo}/${res.path}.`);
    } catch (err: any) {
      setVaultError(err?.message || 'GitHub push failed.');
    } finally {
      setVaultBusy(false);
    }
  };

  const handlePullFromGitHub = async () => {
    setVaultError('');
    setVaultMessage('');
    setVaultBusy(true);
    try {
      const restored = await pullEncryptedVaultFromGitHub(
        { owner: ghOwner, repo: ghRepo, branch: ghBranch, filePath: ghFilePath, token: ghToken },
        vaultPassphrase
      );
      if (onRestoreBackup) {
        await onRestoreBackup(restored);
      }
      showVaultSuccess(
        `Restored ${restored.groups.length} group(s) and ${restored.expenses.length} expense(s) from GitHub.`
      );
    } catch (err: any) {
      setVaultError(err?.message || 'GitHub pull failed.');
    } finally {
      setVaultBusy(false);
    }
  };

  return (
    <div id="profile-view" className="w-full space-y-6 animate-in fade-in duration-200">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          {/* 1. Profile Header Card */}
          <div className="p-6 sm:p-7 rounded-[26px] surface-hero">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 w-56 h-56 rounded-full bg-teal-400/18 blur-3xl opacity-50 dark:opacity-35"
            />

            <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 relative z-10">
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left min-w-0">
                <div className="relative group shrink-0">
                  <UserAvatar
                    name={currentUser.name}
                    avatar={currentUser.avatar}
                    sizeClass="w-16 h-16"
                    roundedClass="rounded-2xl"
                    textClass="text-2xl font-semibold"
                    className="shadow-md shadow-black/10 ring-2 ring-white dark:ring-white/10"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Update profile photo"
                    title="Update profile photo"
                    className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full accent-bg border-2 border-white dark:border-[#12151e] flex items-center justify-center shadow-sm cursor-pointer tactile-press"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight truncate">
                    {currentUser.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {currentUser.email || 'No email set'}{' '}
                    {currentUser.phone ? `· ${currentUser.phone}` : ''} · {groups.length}{' '}
                    {groups.length === 1 ? 'group' : 'groups'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2 justify-center sm:justify-start">
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {currentUser.emailVerified && currentUser.phoneVerified ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#047857] dark:text-[#34d399]" />
                          <span>Verified</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="w-3.5 h-3.5 text-[#b45309] dark:text-[#fbbf24]" />
                          <span>Verification pending</span>
                        </>
                      )}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                      Currency {currentUser.preferredCurrency || '$'}
                    </span>
                    {currentUser.hasCustomAvatar && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <button
                          type="button"
                          onClick={handleResetPhoto}
                          aria-label={currentUser.ssoAvatar ? 'Use Google photo' : 'Remove photo'}
                          title={currentUser.ssoAvatar ? 'Use Google photo' : 'Remove photo'}
                          className="w-8 h-8 rounded-full btn-secondary inline-flex items-center justify-center accent-text cursor-pointer tactile-press"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuthModal?.('create')}
                  aria-label="Switch or Create Account"
                  title="Switch Account"
                  className="min-h-[40px] min-w-[40px] rounded-full accent-bg transition cursor-pointer flex items-center justify-center tactile-press"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(!isEditingProfile)}
                  aria-label={isEditingProfile ? 'Cancel Editing Profile' : 'Edit Profile'}
                  title={isEditingProfile ? 'Cancel' : 'Edit Profile'}
                  className="min-h-[40px] min-w-[40px] rounded-full btn-secondary transition cursor-pointer flex items-center justify-center tactile-press"
                >
                  {isEditingProfile ? <X className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {photoError && (
              <div className="mt-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-[#be123c] dark:text-[#fb7185] text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{photoError}</span>
              </div>
            )}

            {isSavedNotice && (
              <div className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[#047857] dark:text-[#34d399] text-xs font-medium flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>Profile updated successfully.</span>
              </div>
            )}

            {/* Inline Edit Form */}
            {isEditingProfile && (
              <form
                onSubmit={handleSaveProfile}
                className="mt-6 pt-6 border-t border-slate-900/[0.06] dark:border-white/[0.07] space-y-4 relative z-10"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Display Name
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Mobile Phone
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="tel"
                        value={phoneCountryCode}
                        onChange={(e) => setPhoneCountryCode(e.target.value)}
                        placeholder="+1"
                        aria-label="Country code"
                        className="w-20 min-h-[42px] px-2.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm font-mono tabular-nums text-center text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 shrink-0"
                      />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(555) 019-2834"
                        className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Default Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20 cursor-pointer"
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c.code} value={c.symbol}>
                          {c.symbol} ({c.name} - {c.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    aria-label="Save Profile Changes"
                    title="Save Changes"
                    className="w-full min-h-[44px] rounded-full accent-bg flex items-center justify-center tactile-press cursor-pointer"
                  >
                    <Check className="w-5 h-5" />
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* 2. Unified Hairline-Divided Lifetime Statistics Bar */}
          <div className="rounded-[24px] surface-card grid grid-cols-3 divide-x divide-slate-900/[0.06] dark:divide-white/[0.07] overflow-hidden">
            <div className="p-4 sm:p-5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Lifetime Paid
              </span>
              <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5 block truncate">
                {formatCurrency(totalPaidByMe, currentUser.preferredCurrency || '$')}
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Active Groups
              </span>
              <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5 block">
                {groups.length}
              </span>
            </div>

            <div className="p-4 sm:p-5">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Settlements
              </span>
              <span className="text-base sm:text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5 block">
                {totalSettlementsCount}
              </span>
            </div>
          </div>

          {/* 2.5 Security & Contact Verification */}
          <div className="p-6 rounded-[24px] surface-card space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 accent-text" />
                  <span>Contact Verification</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Verified contacts automatically sync shared expenses and group invites.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuthModal?.('create')}
                aria-label="New Account"
                title="New Account"
                className="min-h-[38px] min-w-[38px] rounded-full btn-secondary accent-text cursor-pointer flex items-center justify-center shrink-0 tactile-press"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {/* Email verification row */}
              <div className="p-3.5 rounded-2xl bg-[#f8f9fb] dark:bg-white/[0.03] border border-slate-900/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl surface-recessed flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {currentUser.email || 'No email attached'}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">Email Address</p>
                  </div>
                </div>
                {currentUser.emailVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] dark:text-[#34d399] shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationModalTab('email');
                      setIsVerificationModalOpen(true);
                    }}
                    aria-label="Verify Email Address"
                    title="Verify Email"
                    className="min-h-[38px] min-w-[38px] rounded-full btn-secondary flex items-center justify-center accent-text shrink-0 cursor-pointer tactile-press"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Mobile phone verification row */}
              <div className="p-3.5 rounded-2xl bg-[#f8f9fb] dark:bg-white/[0.03] border border-slate-900/[0.05] dark:border-white/[0.06] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl surface-recessed flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {currentUser.phone || 'No mobile attached'}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      Mobile Phone (2FA)
                      {currentUser.phoneCountryCode ? ` · ${currentUser.phoneCountryCode}` : ''}
                    </p>
                  </div>
                </div>
                {currentUser.phoneVerified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#047857] dark:text-[#34d399] shrink-0">
                    <Check className="w-3.5 h-3.5" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVerificationModalTab('phone');
                      setIsVerificationModalOpen(true);
                    }}
                    aria-label="Verify Mobile Phone"
                    title="Verify Phone"
                    className="min-h-[38px] min-w-[38px] rounded-full btn-secondary flex items-center justify-center accent-text shrink-0 cursor-pointer tactile-press"
                  >
                    <ShieldCheck className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* 3. Payment Handles (Venmo, PayPal, Zelle, CashApp, UPI) */}
          <div className="p-6 rounded-[24px] surface-card space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                <CreditCard className="w-4 h-4 accent-text" />
                <span>Payment Handles & Settle-Up Info</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Friends will see these handles when settling up with you.
              </p>
            </div>

            <div className="space-y-3">
              {[
                { label: 'Venmo', placeholder: '@username', value: venmo, onChange: setVenmo },
                {
                  label: 'PayPal',
                  placeholder: 'paypal.me/username',
                  value: paypal,
                  onChange: setPaypal,
                },
                {
                  label: 'Zelle',
                  placeholder: 'Email or phone number',
                  value: zelle,
                  onChange: setZelle,
                },
                {
                  label: 'Cash App',
                  placeholder: '$cashtag',
                  value: cashapp,
                  onChange: setCashapp,
                },
                { label: 'UPI', placeholder: 'id@bank', value: upi, onChange: setUpi },
              ].map((field) => (
                <div key={field.label} className="flex items-center gap-3">
                  <span className="w-20 text-xs font-medium text-slate-600 dark:text-slate-300">
                    {field.label}
                  </span>
                  <input
                    type="text"
                    placeholder={field.placeholder}
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                    className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                  />
                </div>
              ))}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  aria-label="Save Payment Handles"
                  title="Save Payment Handles"
                  className="min-h-[42px] min-w-[42px] rounded-full accent-bg flex items-center justify-center tactile-press cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. Appearance */}
          <div className="p-6 rounded-[24px] surface-card space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
              Appearance
            </h3>
            <ThemeToggle variant="inline" />
          </div>

          {/* 4.5 Workspace Tools */}
          <div className="p-6 rounded-[24px] surface-card space-y-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight pb-2">
              Workspace Tools
            </h3>

            <div className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.06] text-xs">
              {/* PWA Install */}
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl surface-recessed flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      App Installation
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Install to your device for offline access
                    </span>
                  </div>
                </div>
                <PWAInstallButton />
              </div>

              {/* Recurring Bills */}
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-[#4338ca] dark:text-[#818cf8] ring-1 ring-inset ring-indigo-500/15 flex items-center justify-center shrink-0">
                    <Repeat className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      Recurring Bills & Subscriptions
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Automate scheduled splits for rent, utilities & services
                    </span>
                  </div>
                </div>
                {onOpenRecurringModal && (
                  <button
                    type="button"
                    onClick={onOpenRecurringModal}
                    aria-label="Manage Recurring Bills"
                    title="Manage Recurring Bills"
                    className="min-h-[40px] min-w-[40px] rounded-full btn-secondary flex items-center justify-center transition cursor-pointer shrink-0 tactile-press"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Audit Trail & Trash History */}
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-[#b45309] dark:text-[#fbbf24] ring-1 ring-inset ring-amber-500/15 flex items-center justify-center shrink-0">
                    <Archive className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      Expense Trash & Audit Trail
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Review deletion logs and restore removed expenses
                    </span>
                  </div>
                </div>
                {onOpenTrashModal && (
                  <button
                    type="button"
                    onClick={onOpenTrashModal}
                    aria-label="Open Expense Trash & Audit Trail"
                    title="Open Trash"
                    className="min-h-[40px] min-w-[40px] rounded-full btn-secondary flex items-center justify-center transition cursor-pointer shrink-0 tactile-press"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* End to End Encryption */}
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-[#047857] dark:text-[#34d399] ring-1 ring-inset ring-emerald-500/15 flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white block">
                      End-to-End Encryption
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      AES-GCM client-side encrypted group ledgers supported
                    </span>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#047857] dark:text-[#34d399] shrink-0">
                  Active
                </span>
              </div>
            </div>
          </div>

          {/* 5. Sync, Encrypted Backup Vault & Reset */}
          <div className="p-6 rounded-[24px] surface-card space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white tracking-tight">
                  Sync &amp; Encrypted Backup Vault
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Changes cache locally for offline speed, sync in real time with the server, and
                  can be backed up as AES-256 encrypted files to any drive or Git repo.
                </p>
              </div>
              {onManualSync && (
                <button
                  type="button"
                  onClick={handleManualSyncClick}
                  disabled={syncingNow}
                  aria-label={syncingNow ? 'Syncing with server' : 'Sync now'}
                  title={syncingNow ? 'Syncing...' : 'Sync Now'}
                  className="min-h-[40px] min-w-[40px] rounded-full btn-secondary inline-flex items-center justify-center shrink-0 cursor-pointer tactile-press disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingNow ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>

            {vaultMessage && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-[#047857] dark:text-[#34d399] text-xs font-medium flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{vaultMessage}</span>
              </div>
            )}

            {vaultError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-[#be123c] dark:text-[#fb7185] text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{vaultError}</span>
              </div>
            )}

            {/* Encryption Passphrase (Memory Only) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 accent-text" />
                <span>Vault Encryption Passphrase</span>
              </label>
              <div className="relative">
                <input
                  type={showVaultPassphrase ? 'text' : 'password'}
                  value={vaultPassphrase}
                  onChange={(e) => setVaultPassphrase(e.target.value)}
                  placeholder="Enter passphrase (6+ chars) to encrypt or decrypt backups"
                  autoComplete="off"
                  className="w-full min-h-[42px] pl-3.5 pr-10 py-2 rounded-xl bg-[#f8f9fb] dark:bg-white/[0.035] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowVaultPassphrase((v) => !v)}
                  aria-label={showVaultPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                  title={showVaultPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showVaultPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Your passphrase stays in memory only and never leaves this device.
              </p>
            </div>

            {/* Primary Encrypted File Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleExportEncryptedVault}
                disabled={vaultBusy}
                aria-label="Download Encrypted Vault"
                title="Download Encrypted Vault"
                className="min-h-[44px] rounded-full accent-bg transition cursor-pointer flex items-center justify-center tactile-press disabled:opacity-60"
              >
                <Download className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                disabled={vaultBusy}
                aria-label="Restore from Backup"
                title="Restore from Backup"
                className="min-h-[44px] rounded-full btn-secondary transition cursor-pointer flex items-center justify-center tactile-press disabled:opacity-60"
              >
                <Upload className="w-5 h-5" />
              </button>
              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportBackupFile}
                className="hidden"
              />
            </div>

            {/* Linked Cloud Drive / Local Folder Sync (File System Access API when supported) */}
            {canUseFolderSync && (
              <div className="p-3.5 rounded-2xl bg-[#f8f9fb] dark:bg-white/[0.03] border border-slate-900/[0.05] dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl surface-recessed flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <FolderSync className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {linkedFileName ? `Linked: ${linkedFileName}` : 'Cloud Drive or Local Folder'}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Save directly into iCloud, Google Drive, OneDrive, or a local Git folder
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveToLinkedFolder}
                    disabled={vaultBusy}
                    aria-label="Save Encrypted Backup to Folder"
                    title="Save to Folder"
                    className="min-h-[38px] min-w-[38px] rounded-full btn-secondary flex items-center justify-center cursor-pointer tactile-press disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadFromLinkedFolder}
                    disabled={vaultBusy}
                    aria-label="Load Encrypted Backup from Folder"
                    title="Load from Folder"
                    className="min-h-[38px] min-w-[38px] rounded-full btn-secondary flex items-center justify-center cursor-pointer tactile-press disabled:opacity-60"
                  >
                    <FolderOpen className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Direct Browser-to-GitHub Encrypted Repository Backup */}
            <div className="rounded-2xl bg-[#f8f9fb] dark:bg-white/[0.03] border border-slate-900/[0.05] dark:border-white/[0.06] overflow-hidden">
              <div className="w-full p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl surface-recessed flex items-center justify-center shrink-0 text-slate-600 dark:text-slate-300">
                    <GitBranch className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      GitHub Repository Backup
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Push or pull encrypted vault snapshots directly to your own Git repo
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGitHubBackup((v) => !v)}
                  aria-label={showGitHubBackup ? 'Collapse GitHub backup settings' : 'Expand GitHub backup settings'}
                  title={showGitHubBackup ? 'Collapse GitHub Backup' : 'Configure GitHub Backup'}
                  className="min-h-[38px] min-w-[38px] rounded-full btn-secondary flex items-center justify-center shrink-0 cursor-pointer tactile-press"
                >
                  <ChevronRight
                    className={`w-4 h-4 text-slate-500 transition-transform ${
                      showGitHubBackup ? 'rotate-90' : ''
                    }`}
                  />
                </button>
              </div>

              {showGitHubBackup && (
                <div className="px-3.5 pb-4 pt-1 space-y-3 border-t border-slate-900/[0.05] dark:border-white/[0.06]">
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <input
                      type="text"
                      value={ghOwner}
                      onChange={(e) => setGhOwner(e.target.value)}
                      placeholder="GitHub username / org"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                    <input
                      type="text"
                      value={ghRepo}
                      onChange={(e) => setGhRepo(e.target.value)}
                      placeholder="Repository name"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={ghBranch}
                      onChange={(e) => setGhBranch(e.target.value)}
                      placeholder="Branch"
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                    <input
                      type="text"
                      value={ghFilePath}
                      onChange={(e) => setGhFilePath(e.target.value)}
                      placeholder="backups/fareshare-vault.enc.json"
                      className="col-span-2 min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                  </div>
                  <div className="relative">
                    <input
                      type={showGhToken ? 'text' : 'password'}
                      value={ghToken}
                      onChange={(e) => setGhToken(e.target.value)}
                      placeholder="Fine-grained GitHub PAT (Contents: Read & Write, memory only)"
                      autoComplete="off"
                      className="w-full min-h-[38px] pl-3 pr-9 py-1.5 rounded-xl bg-white dark:bg-white/[0.04] border border-slate-900/[0.08] dark:border-white/[0.08] text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0d7a72]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGhToken((v) => !v)}
                      aria-label={showGhToken ? 'Hide token' : 'Show token'}
                      title={showGhToken ? 'Hide token' : 'Show token'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showGhToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePushToGitHub}
                      disabled={vaultBusy}
                      aria-label="Push Encrypted Backup to GitHub"
                      title="Push Encrypted Backup to GitHub"
                      className="flex-1 min-h-[42px] rounded-full accent-bg flex items-center justify-center cursor-pointer tactile-press disabled:opacity-60"
                    >
                      <Upload className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handlePullFromGitHub}
                      disabled={vaultBusy}
                      aria-label="Pull & Restore from GitHub"
                      title="Pull & Restore from GitHub"
                      className="flex-1 min-h-[42px] rounded-full btn-secondary flex items-center justify-center cursor-pointer tactile-press disabled:opacity-60"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Reset Local Cache */}
            <div className="pt-2 border-t border-slate-900/[0.06] dark:border-white/[0.07]">
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                aria-label="Reset Local Device Data"
                title="Reset Local Device Data"
                className="w-full min-h-[44px] rounded-full bg-rose-500/[0.08] hover:bg-rose-500/[0.14] border border-rose-500/20 text-[#be123c] dark:text-[#fb7185] transition cursor-pointer flex items-center justify-center tactile-press"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            {showClearConfirm && (
              <div className="p-4 rounded-2xl bg-rose-500/[0.06] border border-rose-500/20 space-y-3">
                <p className="text-xs text-[#be123c] dark:text-[#fb7185] font-medium leading-relaxed">
                  Are you sure? This will clear cached groups, expenses, and settlements on this
                  device.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setShowClearConfirm(false);
                    }}
                    aria-label="Confirm Clear Local Data"
                    title="Confirm Clear Local Data"
                    className="min-h-[40px] min-w-[40px] rounded-full bg-[#be123c] hover:bg-[#9f1239] text-white flex items-center justify-center cursor-pointer tactile-press"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    aria-label="Cancel"
                    title="Cancel"
                    className="min-h-[40px] min-w-[40px] rounded-full btn-secondary flex items-center justify-center cursor-pointer tactile-press"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 6. Account Sign Out */}
          {onLogout && (
            <div className="pt-1">
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign Out of FareShare"
                title="Sign Out"
                className="w-full min-h-[44px] rounded-full border border-rose-500/20 bg-rose-500/[0.06] hover:bg-rose-500/[0.12] text-[#be123c] dark:text-[#fb7185] transition cursor-pointer flex items-center justify-center tactile-press"
              >
                <LogOut className="w-4 h-4" />
              </button>
              <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 mt-2">
                Sign back in anytime to return to your workspace.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Verification Modal for Phone & Email */}
      <VerificationModal
        currentUser={currentUser}
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
        onUserUpdated={onUpdateUser}
        initialTab={verificationModalTab}
      />
    </div>
  );
};
