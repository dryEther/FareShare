import React, { useState } from 'react';
import { Lock, Shield, Key, Check, Copy, AlertCircle, X } from 'lucide-react';
import { StorageService } from '../../utils/storage';
import { generateGroupKey } from '../../utils/crypto';

interface E2EEBadgeProps {
  groupId: string;
  groupName: string;
}

export const E2EEBadge: React.FC<E2EEBadgeProps> = ({ groupId, groupName }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [passphrase, setPassphrase] = useState(() => StorageService.getGroupPassphrase(groupId));
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSave = () => {
    StorageService.setGroupPassphrase(groupId, passphrase.trim());
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleGenerateNew = () => {
    const key = generateGroupKey();
    setPassphrase(key);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(passphrase);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        id="e2ee-status-badge"
        onClick={() => setIsOpen(true)}
        aria-label="Client-Side End-to-End Encryption (AES-GCM 256)"
        title="Client-Side End-to-End Encryption (AES-GCM 256)"
        className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-emerald-950/60 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-900/60 transition cursor-pointer"
      >
        <Lock className="w-4 h-4 text-emerald-400" />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">End-to-End Encryption (E2EE)</h3>
                  <p className="text-xs text-slate-400">Zero-knowledge privacy for {groupName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close"
                title="Close"
                className="w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs text-slate-300">
              <p className="leading-relaxed">
                Sensitive expense notes, item breakdown receipts, and payment account details are encrypted
                directly on your browser using <strong>AES-GCM 256-bit</strong> with PBKDF2 key derivation. The server never sees unencrypted private details.
              </p>

              <div>
                <label className="block text-slate-400 font-medium mb-1.5 flex items-center justify-between">
                  <span>Group Encryption Key / Passphrase</span>
                  <button
                    type="button"
                    onClick={handleGenerateNew}
                    aria-label="Generate New Encryption Key"
                    title="Generate New Encryption Key"
                    className="w-8 h-8 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 flex items-center justify-center transition cursor-pointer"
                  >
                    <Key className="w-4 h-4" />
                  </button>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    className="flex-1 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                    placeholder="Enter passphrase"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    aria-label={copied ? 'Copied' : 'Copy Key'}
                    title={copied ? 'Copied' : 'Copy Key'}
                    className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-start gap-2.5 text-[11px] text-slate-400">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  Share this encryption key securely with your group members (e.g. via Signal, WhatsApp, or in person). Only members with this key can decrypt locked fields.
                </p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-emerald-400 text-xs flex items-center gap-1">
                  {savedSuccess && (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Key updated successfully!</span>
                    </>
                  )}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close"
                    title="Close"
                    className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    aria-label="Save Encryption Key"
                    title="Save Encryption Key"
                    className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center transition cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
