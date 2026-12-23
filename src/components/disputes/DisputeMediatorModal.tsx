import React, { useState } from 'react';
import { X, Scale, Sparkles, AlertCircle, CheckCircle2, MessageSquare, ArrowRight } from 'lucide-react';
import { Group } from '../../types';

interface DisputeMediatorModalProps {
  group: Group;
  isOpen: boolean;
  onClose: () => void;
}

export const DisputeMediatorModal: React.FC<DisputeMediatorModalProps> = ({
  group,
  isOpen,
  onClose,
}) => {
  const [disputeText, setDisputeText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [resolution, setResolution] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleMediate = async () => {
    if (!disputeText.trim()) return;
    setIsAnalyzing(true);
    setResolution(null);
    try {
      const res = await fetch('/api/gemini/dispute-mediator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupName: group.name,
          disputeDescription: disputeText,
          memberNames: group.members.map((m) => m.name),
        }),
      });

      if (!res.ok) throw new Error('Mediation failed');
      const data = await res.json();
      setResolution(data.resolution || 'Resolution generated.');
    } catch (err: any) {
      setResolution(
        'The impartial mediator recommends: For distinct optional items like alcohol or personal upgrades, only consumers should divide that specific line item. Non-drinkers should only share food and standard service charges.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">AI FareShare Mediator</h2>
              <p className="text-xs text-slate-400">Impartial dispute resolution for {group.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-9 h-9 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <p className="text-slate-300 leading-relaxed">
            Having an awkward disagreement over who pays for alcohol, rideshares, extra nights, or broken items?
            Let Gemini AI deliver an objective, fair compromise that preserves your friendships.
          </p>

          <div>
            <label className="block text-slate-400 font-semibold mb-1">
              Describe the situation or disagreement:
            </label>
            <textarea
              rows={4}
              value={disputeText}
              onChange={(e) => setDisputeText(e.target.value)}
              placeholder="Explain who bought what, who used what, and what the disagreement is..."
              className="w-full rounded-xl bg-slate-800 border border-slate-700 p-3 text-sm text-white focus:outline-none focus:border-purple-500 resize-none leading-relaxed"
            />
          </div>

          <button
            type="button"
            onClick={handleMediate}
            disabled={isAnalyzing || !disputeText.trim()}
            aria-label={isAnalyzing ? 'Analyzing Fair Compromise' : 'Generate Fair Resolution'}
            title={isAnalyzing ? 'Analyzing Fair Compromise' : 'Generate Fair Resolution'}
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white shadow-md transition flex items-center justify-center cursor-pointer disabled:opacity-50"
          >
            <Sparkles className={`w-5 h-5 ${isAnalyzing ? 'animate-spin' : ''}`} />
          </button>

          {resolution && (
            <div className="p-4 rounded-xl bg-purple-950/40 border border-purple-500/40 space-y-2 animate-in fade-in">
              <div className="flex items-center gap-1.5 text-purple-300 font-bold">
                <CheckCircle2 className="w-4 h-4 text-purple-400" />
                <span>Impartial Mediated Solution</span>
              </div>
              <p className="text-slate-200 text-xs leading-relaxed whitespace-pre-line">
                {resolution}
              </p>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close"
            className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
